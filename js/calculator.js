/* ==========================================================================
   RESISTOR CALCULATOR — LOGIC
   Pure functions, no DOM. Depends on resistor-data.js.

   Exactness note: resistance values are handled as decimal strings
   (digits × 10^exp) wherever possible, so 1.1 kΩ never turns into
   1100.0000000000002 Ω on the way to the color bands.
   ========================================================================== */

const ResistorCalc = (() => {
  'use strict';

  const C = resistorColors;
  const ERR_COMBO = 'This combination cannot represent a valid resistor configuration.';
  const UNIT_EXP = { 'Ω': 0, 'kΩ': 3, 'MΩ': 6, 'GΩ': 9 };

  const sigDigitCount = mode => (mode === 4 ? 2 : 3);
  const dec = (digits, exp) => Number(digits + 'e' + exp);

  const digitColors = Object.keys(C)
    .filter(k => typeof C[k].digit === 'number')
    .sort((a, b) => C[a].digit - C[b].digit);

  const colorForExp = {};
  Object.keys(C).forEach(k => { colorForExp[C[k].exp] = k; });

  /* ---------- Formatting ---------- */

  function trimNumber(v) {
    if (v === 0) return '0';
    return String(parseFloat(v.toPrecision(6)));
  }

  /** 4700 -> {num:'4.7', unit:'kΩ', text:'4.7 kΩ'} */
  function formatResistance(ohms) {
    const units = [[1e9, 'GΩ'], [1e6, 'MΩ'], [1e3, 'kΩ'], [1, 'Ω']];
    const rounded = parseFloat(ohms.toPrecision(6));
    let div = 1, unit = 'Ω';
    for (const [d, u] of units) {
      if (rounded >= d) { div = d; unit = u; break; }
    }
    const num = trimNumber(ohms / div);
    return { num, unit, text: num + ' ' + unit };
  }

  function formatRaw(ohms) {
    return parseFloat(ohms.toPrecision(12)).toLocaleString('en-US', {
      useGrouping: false,
      maximumFractionDigits: 9
    }) + ' Ω';
  }

  const formatTolerance = t => '±' + t + '%';
  const formatTempCoeff = t => t + ' ppm/°C';

  /* ---------- Color bands -> resistance ---------- */

  function bandKeys(mode, s) {
    const k = [s.d1, s.d2];
    if (mode >= 5) k.push(s.d3);
    k.push(s.mult, s.tol);
    if (mode === 6) k.push(s.tc);
    return k;
  }

  function decode(mode, s) {
    if (mode !== 4 && mode !== 5 && mode !== 6) return { valid: false, error: ERR_COMBO };
    const n = sigDigitCount(mode);
    const dKeys = [s.d1, s.d2, s.d3].slice(0, n);
    const ok =
      BAND_OPTIONS.digit1.includes(dKeys[0]) &&
      dKeys.slice(1).every(k => BAND_OPTIONS.digit.includes(k)) &&
      BAND_OPTIONS.multiplier.includes(s.mult) &&
      BAND_OPTIONS[mode === 4 ? 'tolerance4' : 'tolerance'].includes(s.tol) &&
      (mode !== 6 || BAND_OPTIONS.tempCoeff.includes(s.tc));
    if (!ok) return { valid: false, error: ERR_COMBO };

    const sig = dKeys.map(k => C[k].digit).join('');
    const exp = C[s.mult].exp;
    const ohms = dec(sig, exp);
    const tolerance = C[s.tol].tolerance;
    const tempCoeff = mode === 6 ? C[s.tc].tempCoeff : null;
    const min = ohms * (1 - tolerance / 100);
    const max = ohms * (1 + tolerance / 100);
    const f = formatResistance(ohms);

    return {
      valid: true, mode, ohms, sig, exp, tolerance, tempCoeff, min, max,
      value: f,
      text: f.text + ' ' + formatTolerance(tolerance),
      rangeText: formatResistance(min).text + ' – ' + formatResistance(max).text,
      keys: bandKeys(mode, s)
    };
  }

  function copyText(res) {
    if (!res.valid) return '';
    const lines = [res.text, 'Range: ' + res.rangeText];
    if (res.tempCoeff !== null) lines.push('Temperature Coefficient: ' + formatTempCoeff(res.tempCoeff));
    lines.push('Bands: ' + res.keys.map(k => C[k].name).join(' - '));
    return lines.join('\n');
  }

  /* ---------- Resistance -> color bands ---------- */

  /** Parse user text into an exact decimal {D, E}: ohms = D × 10^E. */
  function parseResistance(input, unit) {
    let s = String(input == null ? '' : input).trim().replace(/\s+/g, '');
    if (!s) return { ok: false, error: 'Please enter a resistance value.' };
    if (!Object.prototype.hasOwnProperty.call(UNIT_EXP, unit)) return { ok: false, error: 'Please enter a valid resistance.' };

    const m = /^([+-]?)(\d+(?:[.,]\d*)?|[.,]\d+)(?:e([+-]?\d{1,4}))?$/i.exec(s);
    if (!m) return { ok: false, error: 'Please enter a valid resistance.' };

    const mant = m[2].replace(',', '.');
    const [intPart, fracPart = ''] = mant.split('.');
    let digits = (intPart + fracPart).replace(/^0+/, '');
    if (!digits) return { ok: false, error: 'Resistance must be greater than 0.' };
    if (m[1] === '-') return { ok: false, error: 'Resistance must be greater than 0.' };

    let E = (m[3] ? parseInt(m[3], 10) : 0) - fracPart.length + UNIT_EXP[unit];
    const trimmed = digits.replace(/0+$/, '');
    E += digits.length - trimmed.length;
    return { ok: true, D: trimmed, E };
  }

  function incrementDigits(str) {
    const a = str.split('');
    for (let i = a.length - 1; i >= 0; i--) {
      if (a[i] === '9') a[i] = '0';
      else { a[i] = String(+a[i] + 1); return a.join(''); }
    }
    return '1' + a.join('');
  }

  /** Find the band colors for a parsed resistance. */
  function encodeResistance(parsed, mode) {
    const n = sigDigitCount(mode);
    const D = parsed.D;
    const exact = D.length <= n;
    let head, exp;

    if (exact) {
      head = D.padEnd(n, '0');
      exp = parsed.E - (n - D.length);
    } else {
      head = D.slice(0, n);
      exp = parsed.E + (D.length - n);
      if (D.charCodeAt(n) >= 53) {            // next digit >= 5 -> round up
        head = incrementDigits(head);
        if (head.length > n) { head = head.slice(0, n); exp += 1; }
      }
    }

    const minOhms = dec(Math.pow(10, n - 1), -2);
    const maxOhms = dec(Math.pow(10, n) - 1, 9);
    if (exp < -2) {
      return { ok: false, error: 'Resistance is too small for a ' + mode + '-band resistor (minimum ' + formatResistance(minOhms).text + ').' };
    }
    if (exp > 9) {
      return { ok: false, error: 'Resistance is too large for a ' + mode + '-band resistor (maximum ' + formatResistance(maxOhms).text + ').' };
    }

    const colors = { d1: digitColors[+head[0]], d2: digitColors[+head[1]], mult: colorForExp[exp] };
    if (n === 3) colors.d3 = digitColors[+head[2]];
    return { ok: true, exact, mode, sig: head, exp, ohms: dec(head, exp), colors };
  }

  /* ---------- E-series ---------- */

  function seriesCheck(parsed, seriesName) {
    const list = E_SERIES[seriesName].values;
    const D = parsed.D;
    const lead = parsed.E + D.length - 1;              // exponent of the leading digit
    const target = Math.log10(dec(D, parsed.E));
    const inSeries = D.length <= 3 && list.includes(parseInt(D.padEnd(3, '0'), 10));

    let best = null, bestDist = Infinity;
    for (let dd = -1; dd <= 1; dd++) {
      for (const m of list) {
        const e = lead + dd - 2;
        const dist = Math.abs(Math.log10(m) + e - target);
        if (dist < bestDist) { bestDist = dist; best = { m, e }; }
      }
    }
    let s = String(best.m), e = best.e;
    while (s.length > 1 && s.endsWith('0')) { s = s.slice(0, -1); e++; }

    return {
      series: seriesName,
      inSeries,
      nearest: { D: s, E: e, ohms: dec(s, e), digits: s.length }
    };
  }

  /** Split an ohm value into an input amount + unit (for the "use nearest" button). */
  function toInputParts(ohms) {
    const f = formatResistance(ohms);
    return { amount: f.num, unit: f.unit };
  }

  /* ---------- Shareable state (URL hash) ---------- */

  function encodeState(s) {
    return '#' + s.mode + 'band-' + bandKeys(s.mode, s).join('-');
  }

  function decodeState(hash, base) {
    const m = /^#?([456])band((?:-[a-z]+)+)$/i.exec(String(hash || '').trim());
    if (!m) return null;
    const mode = +m[1];
    const keys = m[2].slice(1).toLowerCase().split('-');
    if (keys.length !== mode) return null;
    const s = Object.assign({}, base, { mode });
    let i = 0;
    s.d1 = keys[i++]; s.d2 = keys[i++];
    if (mode >= 5) s.d3 = keys[i++];
    s.mult = keys[i++]; s.tol = keys[i++];
    if (mode === 6) s.tc = keys[i++];
    return decode(mode, s).valid ? s : null;
  }

  return {
    sigDigitCount, bandKeys, decode, copyText,
    formatResistance, formatRaw, formatTolerance, formatTempCoeff,
    parseResistance, encodeResistance, seriesCheck, toInputParts,
    encodeState, decodeState
  };
})();

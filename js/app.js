/* ==========================================================================
   RESISTOR CALCULATOR — APP
   DOM, UI state, events, rendering. Depends on resistor-data.js + calculator.js.
   ========================================================================== */

(() => {
  'use strict';

  const C = resistorColors;
  const Calc = ResistorCalc;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const DEFAULT_STATE = { mode: 4, d1: 'brown', d2: 'black', d3: 'black', mult: 'red', tol: 'gold', tc: 'brown' };
  let state = Object.assign({}, DEFAULT_STATE);
  let series = 'any';

  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };

  /* ---------- Band definitions per resistor type ---------- */

  function bandDefs(mode) {
    const defs = [
      { f: 'd1', sub: '1st digit', opts: 'digit1', kind: 'digit' },
      { f: 'd2', sub: '2nd digit', opts: 'digit', kind: 'digit' }
    ];
    if (mode >= 5) defs.push({ f: 'd3', sub: '3rd digit', opts: 'digit', kind: 'digit' });
    defs.push({ f: 'mult', sub: 'multiplier', opts: 'multiplier', kind: 'mult' });
    defs.push({ f: 'tol', sub: 'tolerance', opts: mode === 4 ? 'tolerance4' : 'tolerance', kind: 'tol' });
    if (mode === 6) defs.push({ f: 'tc', sub: 'temp. coeff.', opts: 'tempCoeff', kind: 'tc' });
    defs.forEach((d, i) => { d.label = 'BAND ' + (i + 1); });
    return defs;
  }

  function metaFor(kind, key) {
    const c = C[key];
    switch (kind) {
      case 'digit': return String(c.digit);
      case 'mult': return '×' + c.multiplier.toLocaleString('en-US');
      case 'tol': return '±' + c.tolerance + '%';
      case 'tc': return c.tempCoeff + ' ppm/°C';
      default: return '';
    }
  }

  const paint = (node, key) => { node.style.backgroundColor = C[key].hex; };

  /* ---------- Custom color select (accessible listbox) ---------- */

  const openSelects = new Set();

  function createSelect(def, onChange) {
    const keys = BAND_OPTIONS[def.opts];
    const wrap = el('div', 'field');

    const lab = el('span', 'field-label');
    lab.id = 'lbl-' + def.f;
    const b = el('b', null, def.label);
    const i = el('i', null, def.sub);
    lab.append(b, i);

    const box = el('div', 'cselect');
    const btn = el('button', 'cselect-btn');
    btn.type = 'button';
    btn.id = 'btn-' + def.f;
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-labelledby', lab.id + ' ' + btn.id);
    const bSw = el('span', 'sw'), bName = el('span', 'cname'), bMeta = el('span', 'cmeta'), caret = el('span', 'caret', '▾');
    caret.setAttribute('aria-hidden', 'true');
    btn.append(bSw, bName, bMeta, caret);

    const list = el('ul', 'clist');
    list.id = 'list-' + def.f;
    list.tabIndex = -1;
    list.hidden = true;
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-labelledby', lab.id);

    const items = keys.map(key => {
      const li = el('li');
      li.id = 'opt-' + def.f + '-' + key;
      li.setAttribute('role', 'option');
      const sw = el('span', 'sw'); paint(sw, key);
      li.append(sw, el('span', 'nm', C[key].name), el('span', 'mt', metaFor(def.kind, key)));
      list.appendChild(li);
      return li;
    });

    let active = 0;
    let wasOpen = false;

    function highlight(idx) {
      active = Math.max(0, Math.min(keys.length - 1, idx));
      items.forEach((li, n) => li.classList.toggle('active', n === active));
      list.setAttribute('aria-activedescendant', items[active].id);
      items[active].scrollIntoView({ block: 'nearest' });
    }
    function open() {
      openSelects.forEach(s => s.close(false));
      list.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      openSelects.add(api);
      highlight(Math.max(0, keys.indexOf(state[def.f])));
      list.focus({ preventScroll: true });
    }
    function close(refocus) {
      if (list.hidden) return;
      list.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      openSelects.delete(api);
      if (refocus) btn.focus();
    }
    function choose(idx) {
      const key = keys[idx];
      close(true);
      set(key);
      onChange(def.f, key);
    }
    function set(key) {
      paint(bSw, key);
      bName.textContent = C[key].name;
      bMeta.textContent = metaFor(def.kind, key);
      items.forEach((li, n) => li.setAttribute('aria-selected', String(keys[n] === key)));
    }

    btn.addEventListener('mousedown', () => { wasOpen = !list.hidden; });
    btn.addEventListener('click', () => {
      if (wasOpen) { wasOpen = false; close(false); return; }
      list.hidden ? open() : close(false);
    });
    btn.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (list.hidden) open(); }
    });
    list.addEventListener('keydown', e => {
      switch (e.key) {
        case 'ArrowDown': e.preventDefault(); highlight(active + 1); break;
        case 'ArrowUp': e.preventDefault(); highlight(active - 1); break;
        case 'Home': e.preventDefault(); highlight(0); break;
        case 'End': e.preventDefault(); highlight(keys.length - 1); break;
        case 'Enter': case ' ': e.preventDefault(); choose(active); break;
        case 'Escape': e.preventDefault(); close(true); break;
        case 'Tab': close(false); break;
        default: {
          const ch = e.key.length === 1 ? e.key.toLowerCase() : '';
          if (ch) {
            const start = (active + 1) % keys.length;
            for (let n = 0; n < keys.length; n++) {
              const idx = (start + n) % keys.length;
              if (C[keys[idx]].name.toLowerCase().startsWith(ch)) { highlight(idx); break; }
            }
          }
        }
      }
    });
    list.addEventListener('click', e => {
      const li = e.target.closest('li');
      if (li) choose(items.indexOf(li));
    });
    list.addEventListener('mousemove', e => {
      const li = e.target.closest('li');
      if (li) { const n = items.indexOf(li); if (n !== active) highlight(n); }
    });
    list.addEventListener('blur', () => {
      setTimeout(() => { if (document.activeElement !== btn && document.activeElement !== list) close(false); }, 0);
    });

    box.append(btn, list);
    wrap.append(lab, box);
    const api = { el: wrap, set, close };
    set(state[def.f]);
    return api;
  }

  /* ---------- Main controls ---------- */

  const controlsEl = $('band-controls');
  let selects = {};

  function renderControls() {
    openSelects.clear();
    controlsEl.textContent = '';
    selects = {};
    bandDefs(state.mode).forEach(def => {
      const s = createSelect(def, (f, key) => { state[f] = key; renderMain(true); });
      selects[def.f] = s;
      controlsEl.appendChild(s.el);
    });
  }

  document.addEventListener('click', e => {
    if (!e.target.closest('.cselect')) openSelects.forEach(s => s.close(false));
  });

  function normalizeState() {
    const tolList = BAND_OPTIONS[state.mode === 4 ? 'tolerance4' : 'tolerance'];
    if (!tolList.includes(state.tol)) state.tol = 'gold';
    if (!BAND_OPTIONS.tempCoeff.includes(state.tc)) state.tc = 'brown';
  }

  document.querySelectorAll('.mode').forEach(btn => {
    btn.addEventListener('click', () => {
      const mode = +btn.dataset.mode;
      if (mode === state.mode) return;
      state.mode = mode;
      normalizeState();
      renderControls();
      renderMain(true);
    });
  });

  /* ---------- Visualizer ---------- */

  const BAND_X = {
    4: [168, 208, 248, 384],
    5: [160, 196, 232, 268, 388],
    6: [152, 184, 216, 248, 346, 396]
  };
  const bandsG = $('bands'), labelsG = $('band-labels');

  function svgEl(tag, attrs) {
    const n = document.createElementNS(SVG_NS, tag);
    Object.keys(attrs).forEach(k => n.setAttribute(k, attrs[k]));
    return n;
  }

  function renderViz(res) {
    const keys = res.keys;
    const xs = BAND_X[state.mode];
    const w = state.mode === 6 ? 20 : 24;

    if (bandsG.childNodes.length !== keys.length) {
      bandsG.textContent = '';
      keys.forEach(() => {
        const g = svgEl('rect', { class: 'band', y: 66, height: 86, width: w });
        bandsG.appendChild(g);
      });
    }
    keys.forEach((key, n) => {
      const r = bandsG.childNodes[n];
      r.setAttribute('fill', C[key].hex);
      r.setAttribute('x', xs[n] - w / 2);
      r.setAttribute('width', w);
      r.setAttribute('stroke', '#2A1330');
      r.setAttribute('stroke-opacity', '0.55');
    });

    labelsG.textContent = '';
    keys.forEach((key, n) => {
      labelsG.appendChild(svgEl('line', { class: 'lab-line', x1: xs[n], y1: 42, x2: xs[n], y2: 62 }));
      labelsG.appendChild(svgEl('path', { class: 'lab-dot', d: 'M' + (xs[n] - 5) + ' 58 L' + (xs[n] + 5) + ' 58 L' + xs[n] + ' 65 Z' }));
      labelsG.appendChild(svgEl('circle', { class: 'lab-dot', cx: xs[n], cy: 30, r: 12 }));
      const t = svgEl('text', { class: 'lab-num', x: xs[n], y: 30 });
      t.textContent = String(n + 1);
      labelsG.appendChild(t);
    });

    $('viz-desc').textContent = state.mode + '-band resistor: ' + keys.map(k => C[k].name).join(', ');
    $('viz-meta').textContent = state.mode + '-BAND';

    const defs = bandDefs(state.mode);
    const legend = $('legend');
    legend.textContent = '';
    keys.forEach((key, n) => {
      const li = el('li');
      const sw = el('span', 'sw'); paint(sw, key);
      li.append(el('span', 'num', String(n + 1)), sw, el('span', 'nm', C[key].name), el('span', 'role', defs[n].sub));
      legend.appendChild(li);
    });
  }

  /* ---------- Result ---------- */

  function renderResult(res) {
    const box = $('result');
    if (!res.valid) {
      box.textContent = '';
      box.appendChild(el('p', 'error-msg', res.error));
      return;
    }
    $('r-num').textContent = res.value.num;
    $('r-unit').textContent = res.value.unit;
    $('r-tol').textContent = Calc.formatTolerance(res.tolerance);
    $('r-range').textContent = res.rangeText;
    $('r-min').textContent = Calc.formatResistance(res.min).text;
    $('r-max').textContent = Calc.formatResistance(res.max).text;
    $('r-raw').textContent = Calc.formatRaw(res.ohms);
    $('r-bands').textContent = res.keys.map(k => C[k].name).join(' - ');
    const tcRow = $('r-tc-row');
    tcRow.hidden = res.tempCoeff === null;
    if (res.tempCoeff !== null) $('r-tc').textContent = Calc.formatTempCoeff(res.tempCoeff);
    box.classList.remove('flash');
    void box.offsetWidth;
    box.classList.add('flash');
  }

  const RESULT_HTML = $('result').innerHTML;

  function updateHash() {
    try { history.replaceState(null, '', Calc.encodeState(state)); } catch (e) { /* file:// or sandboxed */ }
  }

  function renderMain(syncReverse) {
    normalizeState();
    const res = Calc.decode(state.mode, state);
    if (!$('r-num')) $('result').innerHTML = RESULT_HTML;
    renderResult(res);
    if (!res.valid) return;
    renderViz(res);
    Object.keys(selects).forEach(f => selects[f].set(state[f]));
    document.querySelectorAll('.mode').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.mode === state.mode)));
    $('mode-hint').textContent = state.mode === 4
      ? 'Tolerance bands for 4-band resistors: gold, silver, brown, red.'
      : state.mode === 5
        ? 'Three digits give finer values (E48/E96 precision parts).'
        : 'The sixth band is the temperature coefficient in ppm/°C.';
    updateHash();
    if (syncReverse) syncReverseFromMain();
  }

  /* ---------- Copy ---------- */

  const copyBtn = $('btn-copy');
  let copyTimer;
  function fallbackCopy(text) {
    const ta = el('textarea');
    ta.value = text; ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;left:-9999px;top:0;';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }
  copyBtn.addEventListener('click', async () => {
    const text = Calc.copyText(Calc.decode(state.mode, state));
    if (!text) return;
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); ok = true; }
    } catch (e) { ok = false; }
    if (!ok) ok = fallbackCopy(text);
    copyBtn.textContent = ok ? 'COPIED' : 'COPY FAILED';
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => { copyBtn.textContent = 'COPY RESULT'; }, 1600);
  });

  /* ---------- Reverse calculator ---------- */

  const rv = {
    form: $('rv-form'), amount: $('rv-amount'), unit: $('rv-unit'), type: $('rv-type'),
    tol: $('rv-tol'), tc: $('rv-tc'), tcField: $('rv-tc-field'), out: $('rv-out')
  };

  function fillTolOptions(mode, keep) {
    const keys = BAND_OPTIONS[mode === 4 ? 'tolerance4' : 'tolerance'];
    rv.tol.textContent = '';
    keys.forEach(k => {
      const o = el('option', null, '±' + C[k].tolerance + '% (' + C[k].name + ')');
      o.value = k;
      rv.tol.appendChild(o);
    });
    rv.tol.value = keys.includes(keep) ? keep : 'gold';
    rv.tcField.hidden = mode !== 6;
  }
  BAND_OPTIONS.tempCoeff.forEach(k => {
    const o = el('option', null, C[k].name + ' · ' + C[k].tempCoeff + ' ppm/°C');
    o.value = k;
    rv.tc.appendChild(o);
  });
  rv.tc.value = 'brown';
  fillTolOptions(4, 'gold');

  function chipList(keys) {
    const ul = el('ul', 'chips');
    ul.setAttribute('aria-label', 'Color bands');
    keys.forEach((k, n) => {
      const li = el('li');
      const sw = el('span', 'sw'); paint(sw, k);
      li.append(el('span', 'n', String(n + 1)), sw, el('span', null, C[k].name));
      ul.appendChild(li);
    });
    return ul;
  }

  function note(kind, text, action) {
    const p = el('p', 'note ' + kind, text);
    if (action) {
      const b = el('button', 'btn', action.label);
      b.type = 'button';
      b.addEventListener('click', action.run);
      p.appendChild(b);
    }
    return p;
  }

  function showRvError(msg) {
    rv.out.textContent = '';
    rv.out.appendChild(note('err', msg));
    rv.amount.classList.add('invalid');
  }

  function runReverse() {
    rv.amount.classList.remove('invalid');
    const parsed = Calc.parseResistance(rv.amount.value, rv.unit.value);
    if (!parsed.ok) return showRvError(parsed.error);

    const mode = +rv.type.value;
    const enc = Calc.encodeResistance(parsed, mode);
    if (!enc.ok) return showRvError(enc.error);

    const target = Number(parsed.D + 'e' + parsed.E);
    const tolKey = rv.tol.value;

    // push to the main calculator + visualizer
    state.mode = mode;
    Object.assign(state, enc.colors);
    state.tol = tolKey;
    if (mode === 6) state.tc = rv.tc.value;
    if (!selects.d1 || document.querySelectorAll('.cselect').length !== bandDefs(mode).length) renderControls();
    renderMain(false);

    const res = Calc.decode(mode, state);
    rv.out.textContent = '';

    const head = el('p', 'rv-value');
    head.appendChild(el('small', null, enc.exact ? 'COLOR CODE FOR' : 'CLOSEST MATCH'));
    head.appendChild(document.createTextNode(res.text));
    rv.out.appendChild(head);
    rv.out.appendChild(chipList(res.keys));

    if (!enc.exact) {
      const off = Math.abs(enc.ohms - target) / target * 100;
      let msg = 'No exact standard color combination found.\nClosest available value: ' +
        Calc.formatResistance(enc.ohms).text + ' (' + parseFloat(off.toPrecision(2)) + '% off from ' + Calc.formatResistance(target).text + ')';
      if (mode === 4) msg += '\nTip: 5 or 6-band resistors carry a third digit.';
      rv.out.appendChild(note('warn', msg));
    }

    if (series !== 'any') {
      const sc = Calc.seriesCheck(parsed, series);
      if (!sc.inSeries) {
        const near = Calc.toInputParts(sc.nearest.ohms);
        rv.out.appendChild(note('info',
          Calc.formatResistance(target).text + ' is not a standard ' + series + ' value. Nearest ' + series + ' value: ' + Calc.formatResistance(sc.nearest.ohms).text + '.',
          { label: 'USE ' + Calc.formatResistance(sc.nearest.ohms).text, run: () => {
              rv.amount.value = near.amount; rv.unit.value = near.unit; runReverse();
          } }));
      }
    }
  }

  function syncReverseFromMain() {
    const res = Calc.decode(state.mode, state);
    if (!res.valid) return;
    const parts = Calc.toInputParts(res.ohms);
    rv.amount.value = parts.amount;
    rv.unit.value = parts.unit;
    rv.type.value = String(state.mode);
    fillTolOptions(state.mode, state.tol);
    rv.tc.value = state.tc;
    rv.amount.classList.remove('invalid');
    rv.out.textContent = '';
    rv.out.appendChild(chipList(res.keys));
    const head = el('p', 'rv-value');
    head.appendChild(el('small', null, 'CURRENT RESISTOR'));
    head.appendChild(document.createTextNode(res.text));
    rv.out.insertBefore(head, rv.out.firstChild);
  }

  rv.form.addEventListener('submit', e => { e.preventDefault(); runReverse(); });
  rv.amount.addEventListener('input', runReverse);
  rv.unit.addEventListener('change', runReverse);
  rv.tol.addEventListener('change', runReverse);
  rv.tc.addEventListener('change', runReverse);
  rv.type.addEventListener('change', () => {
    fillTolOptions(+rv.type.value, rv.tol.value);
    runReverse();
  });

  document.querySelectorAll('.seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      series = btn.dataset.series;
      document.querySelectorAll('.seg-btn').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      runReverse();
    });
  });

  /* ---------- Reset ---------- */

  $('btn-reset').addEventListener('click', () => {
    state = Object.assign({}, DEFAULT_STATE);
    series = 'any';
    document.querySelectorAll('.seg-btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.series === 'any')));
    renderControls();
    renderMain(true);
  });

  /* ---------- Reference table ---------- */

  function renderReference() {
    const body = $('ref-body');
    ['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'gray', 'white', 'gold', 'silver'].forEach(key => {
      const c = C[key];
      const tr = el('tr');
      const cells = [
        ['Color', null],
        ['Digit', typeof c.digit === 'number' ? String(c.digit) : null],
        ['Multiplier', '×' + c.multiplier.toLocaleString('en-US')],
        ['Tolerance', c.tolerance !== undefined ? '±' + c.tolerance + '%' : null],
        ['Temp Coefficient', c.tempCoeff !== undefined ? c.tempCoeff + ' ppm/°C' : null]
      ];
      cells.forEach(([label, val], n) => {
        const td = el('td');
        td.dataset.label = label;
        if (n === 0) {
          const sw = el('span', 'sw'); paint(sw, key);
          td.append(sw, el('span', 'nm', c.name));
        } else if (val === null) {
          td.appendChild(el('span', 'na', '—'));
        } else {
          td.textContent = val;
        }
        tr.appendChild(td);
      });
      body.appendChild(tr);
    });
  }

  /* ---------- Init ---------- */

  function restoreFromHash() {
    const s = Calc.decodeState(location.hash, DEFAULT_STATE);
    if (!s) return false;
    state = s;
    return true;
  }

  window.addEventListener('hashchange', () => {
    if (location.hash === Calc.encodeState(state)) return;
    if (restoreFromHash()) { renderControls(); renderMain(true); }
  });

  restoreFromHash();
  renderReference();
  renderControls();
  renderMain(true);
})();

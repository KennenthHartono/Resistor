/* ==========================================================================
   RESISTOR CALCULATOR — DATA
   Pure data, no logic. Values follow the EN/IEC 60062 resistor color code.

   Per color:
     hex        – display color (illustration only)
     digit      – significant digit (0–9), absent for gold/silver
     exp        – multiplier as a power of ten (exact integer; avoids 0.1 float errors)
     multiplier – 10^exp as a plain number (for display)
     tolerance  – ± percent
     tempCoeff  – ppm/°C (black, green and gray are the extended EN 60062 values)
   ========================================================================== */

const resistorColors = {
  black:  { name: 'Black',  hex: '#141414', digit: 0, exp: 0,  multiplier: 1,             tempCoeff: 250 },
  brown:  { name: 'Brown',  hex: '#7B3F14', digit: 1, exp: 1,  multiplier: 10,            tolerance: 1,    tempCoeff: 100 },
  red:    { name: 'Red',    hex: '#D32F2F', digit: 2, exp: 2,  multiplier: 100,           tolerance: 2,    tempCoeff: 50 },
  orange: { name: 'Orange', hex: '#F57C00', digit: 3, exp: 3,  multiplier: 1000,          tempCoeff: 15 },
  yellow: { name: 'Yellow', hex: '#F9D423', digit: 4, exp: 4,  multiplier: 10000,         tempCoeff: 25 },
  green:  { name: 'Green',  hex: '#2E8B57', digit: 5, exp: 5,  multiplier: 100000,        tolerance: 0.5,  tempCoeff: 20 },
  blue:   { name: 'Blue',   hex: '#1E5BB8', digit: 6, exp: 6,  multiplier: 1000000,       tolerance: 0.25, tempCoeff: 10 },
  violet: { name: 'Violet', hex: '#8E44AD', digit: 7, exp: 7,  multiplier: 10000000,      tolerance: 0.1,  tempCoeff: 5 },
  gray:   { name: 'Gray',   hex: '#808080', digit: 8, exp: 8,  multiplier: 100000000,     tolerance: 0.05, tempCoeff: 1 },
  white:  { name: 'White',  hex: '#F2F2F2', digit: 9, exp: 9,  multiplier: 1000000000 },
  gold:   { name: 'Gold',   hex: '#C9A227', exp: -1, multiplier: 0.1,  tolerance: 5 },
  silver: { name: 'Silver', hex: '#BFC3C9', exp: -2, multiplier: 0.01, tolerance: 10 }
};

/* Which colors may appear in which band role (order = order in the dropdown). */
const BAND_OPTIONS = {
  // The first digit of a resistor is never 0.
  digit1:     ['brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'gray', 'white'],
  digit:      ['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'gray', 'white'],
  multiplier: ['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'gray', 'white', 'gold', 'silver'],
  // 4-band resistors in practice use gold/silver/brown/red.
  tolerance4: ['gold', 'silver', 'brown', 'red'],
  tolerance:  ['brown', 'red', 'green', 'blue', 'violet', 'gray', 'gold', 'silver'],
  tempCoeff:  ['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'gray']
};

/* Preferred-number series, normalised to 3-digit mantissas (100–999). */
const E_SERIES = {
  E12: {
    name: 'E12',
    values: [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82].map(v => v * 10)
  },
  E24: {
    name: 'E24',
    values: [10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30, 33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91].map(v => v * 10)
  },
  E96: {
    name: 'E96',
    values: [
      100, 102, 105, 107, 110, 113, 115, 118, 121, 124, 127, 130, 133, 137, 140, 143,
      147, 150, 154, 158, 162, 165, 169, 174, 178, 182, 187, 191, 196, 200, 205, 210,
      215, 221, 226, 232, 237, 243, 249, 255, 261, 267, 274, 280, 287, 294, 301, 309,
      316, 324, 332, 340, 348, 357, 365, 374, 383, 392, 402, 412, 422, 432, 442, 453,
      464, 475, 487, 499, 511, 523, 536, 549, 562, 576, 590, 604, 619, 634, 649, 665,
      681, 698, 715, 732, 750, 768, 787, 806, 825, 845, 866, 887, 909, 931, 953, 976
    ]
  }
};

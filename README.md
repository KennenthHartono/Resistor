# RESISTOR CALCULATOR — RC-01

Decode resistor colors. Calculate resistance.

A standalone, fully client-side tool: 100% vanilla HTML/CSS/JS, no build step, no dependencies.

## Features
- 4, 5 and 6-band resistors (digits, multiplier, tolerance, temperature coefficient)
- Tolerance range (min / max), auto-scaled units (Ω, kΩ, MΩ, GΩ)
- Live SVG resistor visualizer
- Reverse calculator: resistance → color bands, with E12 / E24 / E96 checking
- Shareable state in the URL hash, e.g. `#4band-brown-black-red-gold`
- Copy result, reset, reference table, keyboard-accessible color selectors

## Accuracy notes
- Values are handled as exact decimals (digits × 10^exp) so `1.1 kΩ` never becomes `1100.0000000000002 Ω`.
- If a value can't be shown exactly with the chosen number of bands, the closest value is shown and clearly flagged.
- Temperature coefficients follow EN/IEC 60062: black 250, brown 100, red 50, orange 15, yellow 25, green 20, blue 10, violet 5, gray 1 ppm/°C.
- The first digit can't be black (a leading zero), and 4-band tolerance is limited to gold, silver, brown, red.

## Deploy (GitHub Pages)
Push to a repo named `resistor-calculator`, then Settings → Pages → deploy from `main` / root.
All asset paths are relative.

## Structure
```
index.html
css/style.css
js/resistor-data.js   color data, E-series tables
js/calculator.js      pure logic (no DOM)
js/app.js             UI, rendering, events
assets/icons/
```

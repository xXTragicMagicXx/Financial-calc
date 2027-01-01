# Financial-calc

Financial calculators in one place.

- **Investment growth**: the monthly deposit can change over time, for example
  $4,000 a month for a year, then $400, then nothing. Compare up to three plans
  side by side.
- **Loan or cash**: take a loan and invest the money, or pay up front.

Open `index.html` in a browser. There is nothing to install or build.

- `calc.js`: the math, with no page code. Tests are in `calc.test.js`; run them
  with `node --test`
- `shared.js`: formatting, tables and charts
- `growth.js`, `loan.js`: one file per calculator
- `index.html`: the page and its styles

// Run with: node --test
const test = require('node:test');
const assert = require('node:assert');
const Calc = require('./calc.js');

const end = p => Calc.project({ initial: 0, rate: 0, perYear: 12, months: 12, timing: 'end', steps: [], ...p }).at(-1);
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} is not ${b}`);

test('lump sum follows P(1 + r/n)^(nt) at every compounding frequency', () => {
  for (const n of [1, 2, 4, 12, 365]) {
    near(end({ initial: 10000, rate: 6, perYear: n, months: 120 }).balance, 10000 * (1 + 0.06 / n) ** (n * 10));
  }
});

test('level deposits follow the annuity formula, at month end and month start', () => {
  const steps = [{ amount: 100, months: 120 }], i = 0.005;
  const fv = 100 * ((1 + i) ** 120 - 1) / i;
  near(end({ rate: 6, months: 120, steps }).balance, fv);
  near(end({ rate: 6, months: 120, steps, timing: 'start' }).balance, fv * (1 + i));
});

test('4,000 then 400 then nothing equals each step grown separately', () => {
  const steps = [{ amount: 4000, months: 12 }, { amount: 400, months: 12 }, { amount: 0, months: 12 }];
  const i = Calc.monthlyRate(7, 4), year = (1 + i) ** 12, annuity = (year - 1) / i;
  const got = end({ rate: 7, perYear: 4, months: 120, steps });
  near(got.balance, 4000 * annuity * year ** 9 + 400 * annuity * year ** 8);
  assert.equal(got.paidIn, 52800);
});

test('zero rate earns nothing, and steps past the end are cut off', () => {
  const got = end({ initial: 500, months: 6, steps: [{ amount: 100, months: 24 }] });
  assert.equal(got.balance, 1100);
  assert.equal(got.interest, 0);
});

const deal = { price: 35000, discount: 0, down: 5000, apr: 6, term: 60, rate: 8, perYear: 12, months: 60 };

test('loan payment matches the known figure for 30,000 at 6% over 60 months', () => {
  near(Calc.payment(30000, 6, 60), 579.98);
  near(Calc.payment(30000, 0, 60), 500);
});

test('loan and cash tie when the return equals the loan rate, at any date', () => {
  for (const months of [24, 60, 120]) near(Calc.loanOrCash({ ...deal, rate: 6, months }).points.at(-1).gap, 0);
  near(Calc.breakEven(deal), 6);
});

test('the gap is the same if the payments come out of the investment instead', () => {
  const i = 0.08 / 12, pay = Calc.payment(30000, 6, 60);
  let pot = 30000;
  for (let m = 0; m < 60; m++) pot = pot * (1 + i) - pay;
  near(Calc.loanOrCash(deal).points.at(-1).gap, pot);
});

test('a cash discount raises the return needed, and 0% APR beats cash without one', () => {
  assert.ok(Calc.breakEven({ ...deal, discount: 1500 }) > 6);
  assert.equal(Calc.breakEven({ ...deal, apr: 0 }), 0);
  assert.equal(Calc.breakEven({ ...deal, discount: 35000 }), null);
});

test('tax comes off the gains only, and raises the return the loan needs', () => {
  const end = Calc.loanOrCash({ ...deal, tax: 15 }).points.at(-1), i = 0.08 / 12, pay = Calc.payment(30000, 6, 60);
  const loan = 30000 * (1 + i) ** 60, cash = pay * ((1 + i) ** 60 - 1) / i;
  near(end.loanNet, loan - 0.15 * (loan - 30000));
  near(end.cashNet, cash - 0.15 * (cash - pay * 60));
  const taxed = Calc.breakEven({ ...deal, tax: 15 });
  assert.ok(taxed > 6);
  near(Calc.loanOrCash({ ...deal, tax: 15, rate: taxed }).points.at(-1).gap, 0);
});

test('tax on a growing plan comes off the interest, never the deposits', () => {
  const plan = { initial: 1000, rate: 7, perYear: 4, months: 36, steps: [{ amount: 200, months: 12 }] };
  const before = end(plan), got = end({ ...plan, tax: 20 });
  near(got.balance, before.balance);
  near(got.net, before.balance - 0.2 * (before.balance - 3400));
  near(got.paidIn + got.kept, got.net);
  near(before.net, before.balance);
});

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

// Growth of an investment whose monthly deposit changes over time. No DOM code here.
//
// plan = {
//   initial,            starting amount
//   rate,               nominal annual rate, in percent
//   perYear,            compounding periods per year (1, 2, 4, 12, 365)
//   months,             how long to run
//   timing,             'end' or 'start': when in the month a deposit lands
//   steps: [{ amount, months }]   monthly deposits, in order; 0 after the last step
// }
const Calc = {
  // The monthly rate that matches the chosen compounding, so deposits made
  // between compounding dates earn their share: (1 + r/n)^(n/12) - 1
  monthlyRate(rate, perYear) {
    return (1 + rate / 100 / perYear) ** (perYear / 12) - 1;
  },

  // One deposit amount per month, cut off or padded with zeros to fit.
  schedule(steps, months) {
    const out = [];
    for (const s of steps) {
      for (let i = 0; i < s.months && out.length < months; i++) out.push(s.amount);
    }
    while (out.length < months) out.push(0);
    return out;
  },

  // Returns one point per month, starting at month 0.
  project(plan) {
    const r = Calc.monthlyRate(plan.rate, plan.perYear);
    let balance = plan.initial, paidIn = plan.initial;
    const points = [{ month: 0, balance, paidIn, interest: 0 }];
    Calc.schedule(plan.steps, plan.months).forEach((deposit, i) => {
      balance = plan.timing === 'start'
        ? (balance + deposit) * (1 + r)
        : balance * (1 + r) + deposit;
      paidIn += deposit;
      points.push({ month: i + 1, balance, paidIn, interest: balance - paidIn });
    });
    return points;
  },
};
if (typeof module !== 'undefined') module.exports = Calc;

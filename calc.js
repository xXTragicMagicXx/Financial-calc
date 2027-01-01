// The math behind the calculators. No page code here.
//
// Calc.project(plan) grows an investment whose monthly deposit changes over time.
//
// plan = {
//   initial,            starting amount
//   rate,               nominal annual rate, in percent
//   perYear,            compounding periods per year (1, 2, 4, 12, 365)
//   months,             how long to run
//   tax,                percent of the gains, paid when you sell (optional)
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

  // Returns one point per month, starting at month 0. kept and net are the
  // interest and balance left if everything were sold and taxed that month.
  project(plan) {
    const r = Calc.monthlyRate(plan.rate, plan.perYear);
    let balance = plan.initial, paidIn = plan.initial;
    const point = month => {
      const interest = balance - paidIn, tax = interest * (plan.tax || 0) / 100;
      return { month, balance, paidIn, interest, tax, kept: interest - tax, net: balance - tax };
    };
    const points = [point(0)];
    Calc.schedule(plan.steps, plan.months).forEach((deposit, i) => {
      balance = plan.timing === 'start'
        ? (balance + deposit) * (1 + r)
        : balance * (1 + r) + deposit;
      paidIn += deposit;
      points.push(point(i + 1));
    });
    return points;
  },

  // Level monthly payment that clears a loan. apr is in percent.
  payment(principal, apr, months) {
    const i = apr / 1200;
    return i ? principal * i / (1 - (1 + i) ** -months) : principal / months;
  },

  // Borrow and invest the cash, or pay cash and invest what the payments would
  // have been. Both sides start with the full price in cash and have the same
  // money leaving their paycheck every month, so the gap is a fair comparison.
  //
  // deal = { price, discount (for paying cash), down, apr, term (months),
  //          rate, perYear (investment), months (when to compare),
  //          tax (percent of investment gains, paid when you sell) }
  loanOrCash(deal) {
    const borrowed = deal.price - deal.down;
    const payment = Calc.payment(borrowed, deal.apr, deal.term);
    const grow = (initial, steps) => Calc.project({ initial, steps, tax: deal.tax, rate: deal.rate, perYear: deal.perYear, months: deal.months, timing: 'end' });
    const invested = grow(borrowed, []);
    const cash = grow(deal.discount, [{ amount: payment, months: deal.term }]);
    let owed = borrowed;
    const points = invested.map((p, m) => {
      if (m) owed = m >= deal.term ? 0 : owed * (1 + deal.apr / 1200) - payment;
      const loanNet = p.net - owed, cashNet = cash[m].net;
      return { month: m, owed, loanGrown: p.balance, cashGrown: cash[m].balance, loanTax: p.tax, cashTax: cash[m].tax, loanNet, cashNet, gap: loanNet - cashNet };
    });
    return { borrowed, payment, loanInterest: payment * deal.term - borrowed, points };
  },

  // The investment return (percent) at which both choices tie, or null if the
  // loan never catches up at any return up to 100%.
  breakEven(deal) {
    const gap = rate => Calc.loanOrCash({ ...deal, rate }).points.at(-1).gap;
    let lo = 0, hi = 100;
    if (gap(lo) >= 0) return 0;
    if (gap(hi) < 0) return null;
    for (let i = 0; i < 50; i++) {
      const mid = (lo + hi) / 2;
      if (gap(mid) < 0) lo = mid; else hi = mid;
    }
    return hi;
  },
};
if (typeof module !== 'undefined') module.exports = Calc;

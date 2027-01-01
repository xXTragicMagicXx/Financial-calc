// Loan or cash: borrow and invest the money, or pay up front.
let Loan;
{
const KEY = 'loan-or-cash', IDS = ['price', 'discount', 'down', 'apr', 'term', 'return', 'compound', 'horizon', 'tax'];
const example = () => ({ price: '35000', discount: '0', down: '5000', apr: '6.5', term: '60', return: '8', compound: '12', horizon: '5', tax: '15' });
const field = id => $('loan-' + id);
let state = example(), result;

function readDeal() {
  const price = num(state.price, 0, 1e9);
  return {
    price, discount: num(state.discount, 0, price), down: num(state.down, 0, price),
    apr: num(state.apr, 0, 100), term: Math.max(1, Math.round(num(state.term, 0, 600))),
    rate: num(state.return, 0, 100), perYear: +state.compound,
    months: Math.max(1, Math.round(num(state.horizon, 0, 100) * 12)),
    tax: num(state.tax, 0, 100),
  };
}

function update() {
  const deal = readDeal();
  result = Calc.loanOrCash(deal);
  const end = result.points.at(-1), gap = Math.round(end.gap), tie = Calc.breakEven(deal), when = span(deal.months);
  $('loan-verdict').textContent = !gap ? `After ${when}, both choices leave you even`
    : `After ${when}, ${gap > 0 ? 'taking the loan' : 'paying cash'} leaves you ${usd(Math.abs(gap))} better off`;
  $('loan-tie').textContent = !result.borrowed ? 'The down payment covers the whole price, so there is no loan to compare.'
    : tie === null ? 'No realistic return makes this loan worth it.'
    : tie === 0 ? 'The loan costs so little that it wins at any return above 0%.'
    : `The loan wins only if your investments return more than about ${tie.toFixed(2)}% a year${deal.tax ? ' before tax' : ''}. You entered ${deal.rate}%.`;
  const row = (label, value) => `<p>${label} <b>${usd(value)}</b></p>`;
  $('loan-cards').innerHTML = `
    <div><h3>Take the loan</h3><strong>${usd(end.loanNet)}</strong>
      ${row('You invest at the start', result.borrowed)}${row('It grows to', end.loanGrown)}${deal.tax ? row('Tax on the gains', end.loanTax) : ''}${end.owed > 0.5 ? row('You still owe', end.owed) : ''}
      ${row('Monthly payment', result.payment)}${row('Interest over the whole loan', result.loanInterest)}</div>
    <div><h3>Pay cash</h3><strong>${usd(end.cashNet)}</strong>
      ${row('You invest at the start', deal.discount)}${row('You invest each month', result.payment)}
      <p>For <b>${span(Math.min(deal.term, deal.months))}</b></p>
      ${row('It grows to', end.cashGrown)}${deal.tax ? row('Tax on the gains', end.cashTax) : ''}</div>`;
  $('loan-rows').innerHTML = byYear(deal.months, (a, b) => { const p = result.points[b]; return [p.owed, p.loanNet, p.cashNet]; });
  draw();
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
}

function draw() {
  if (!result) return;
  const gaps = result.points.map(p => Math.round(p.gap * 100) / 100), n = gaps.length - 1;
  chart($('loan-chart'), n, Math.min(0, ...gaps), Math.max(0, ...gaps), (x, y) => {
    const area = (pick, color) => `<polygon points="${x(0)},${y(0)} ${gaps.map((g, m) => `${x(m).toFixed(1)},${y(pick(g, 0)).toFixed(1)}`).join(' ')} ${x(n)},${y(0)}" fill="var(${color})"/>`;
    return area(Math.max, '--p0') + area(Math.min, '--p1') + `<line x1="${x(0)}" x2="${x(n)}" y1="${y(0)}" y2="${y(0)}" stroke="var(--ink)" stroke-width="1.5"/>`;
  });
}
hoverable($('loan-chart'), m => {
  const p = result.points[m], g = Math.round(p.gap);
  return `${g ? `${g > 0 ? 'Loan' : 'Cash'} ahead by ${usd(Math.abs(g))}` : 'Even'}<br>Still owed ${usd(p.owed)}`;
});

const refresh = () => { IDS.forEach(id => field(id).value = state[id]); update(); };
$('loan-inputs').addEventListener('input', e => { state[e.target.id.slice(5)] = e.target.value; update(); });
$('loan-reset').addEventListener('click', () => { state = example(); refresh(); });

const ro = new ResizeObserver(draw);
Loan = {
  start(kept) {
    let saved = kept;
    try { saved ??= JSON.parse(localStorage.getItem(KEY)); } catch {}
    // Inputs saved before the tax field existed keep their results: no tax.
    if (saved) state = { ...state, tax: '0', ...saved };
    refresh(); ro.observe($('loan-chart'));
  },
  state: () => state,
};
}

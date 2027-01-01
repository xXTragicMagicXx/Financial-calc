// Investment growth: one to three plans whose deposits change over time.
let Growth;
{
const KEY = 'investment-plan', FIELDS = ['name', 'initial', 'rate', 'perYear', 'timing', 'tax'], MAX_PLANS = 3;
const DASH = ['', '9 5', '2 4'];
const step = (amount, length) => ({ amount, length, unit: '12' });
const plan = (name, steps) => ({ name, initial: '10000', rate: '7', perYear: '4', timing: 'end', tax: '0', steps });
const example = () => ({ years: '20', active: 0, plans: [
  plan('Step down to nothing', [step('4000', '1'), step('400', '1'), step('0', '1')]),
  plan('Keep $400 going', [step('4000', '1'), step('400', '19')])] });
const title = i => state.plans[i].name.trim() || `Plan ${i + 1}`;
const key = i => `<svg class="key" viewBox="0 0 30 10" aria-hidden="true" style="height:10px"><line x1="0" x2="30" y1="5" y2="5" stroke="var(--p${i})" stroke-dasharray="${DASH[i]}"/></svg>`;
let state = example(), runs = [], undo = null;
const active = () => state.plans[state.active];

// Saves from before plans existed hold one plan's fields at the top level, and
// saves from before the tax box have no tax, which counts as 0%.
function load(saved) {
  if (Array.isArray(saved?.plans) && saved.plans.length) return { ...saved, plans: saved.plans.map(p => ({ tax: '0', ...p })) };
  if (!Array.isArray(saved?.steps)) return null;
  const { years, ...rest } = saved;
  return { years, active: 0, plans: [{ tax: '0', ...rest, name: 'Plan 1' }] };
}

function drawTabs() {
  const many = state.plans.length > 1;
  $('tabs').innerHTML = (many ? state.plans.map((p, i) => `<button type="button" data-i="${i}" aria-pressed="${i === state.active}">${key(i)}${esc(title(i))}</button>`).join('') : '')
    + (state.plans.length < MAX_PLANS ? '<button type="button" id="addPlan">+ Compare another plan</button>' : '');
  $('remove').hidden = !many;
  $('yearsLabel').textContent = many ? 'Years (all plans)' : 'Years to project';
  $('undo').hidden = !undo;
  if (undo) $('undo').textContent = undo.label;
}

function drawInputs() {
  drawTabs();
  FIELDS.forEach(f => $(f).value = active()[f]);
  $('years').value = state.years;
  $('steps').innerHTML = active().steps.map((s, i) => `<div class="step" data-i="${i}">
    <input id="amount${i}" data-k="amount" type="number" min="0" step="any" inputmode="decimal" aria-label="Step ${i + 1}, dollars per month">
    <input id="length${i}" data-k="length" type="number" min="0" step="any" inputmode="decimal" aria-label="Step ${i + 1}, how long">
    <select id="unit${i}" data-k="unit" aria-label="Step ${i + 1}, years or months"><option value="12">years</option><option value="1">months</option></select>
    <button type="button" aria-label="Remove step ${i + 1}">×</button></div>`).join('');
  $('steps').querySelectorAll('[data-k]').forEach(e => e.value = active().steps[e.parentNode.dataset.i][e.dataset.k]);
}

const readSteps = p => p.steps.map(s => ({ amount: num(s.amount, 0, 1e9), months: Math.round(num(s.length, 0, 1200) * s.unit) }));

function update() {
  const months = Math.max(1, Math.round(num(state.years, 0, 100) * 12));
  runs = state.plans.map(p => Calc.project({ initial: num(p.initial, 0, 1e12), rate: num(p.rate, 0, 100), perYear: +p.perYear, months, timing: p.timing, tax: num(p.tax, 0, 100), steps: readSteps(p) }));
  showPlan(months);
  $('compare').hidden = $('detail').hidden = runs.length < 2;
  if (runs.length > 1) showComparison(months);
  draw();
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
}

function showPlan(months) {
  const points = runs[state.active], last = points.at(-1), planned = readSteps(active()).reduce((t, s) => t + s.months, 0);
  $('detail').textContent = `${title(state.active)}, in detail`;
  const taxed = num(active().tax, 0, 100) > 0;
  $('after').textContent = `After ${span(months)} you would have${taxed ? ', after tax' : ''}`;
  $('total').textContent = usd(last.net);
  $('paid').textContent = usd(last.paidIn);
  $('gain').textContent = usd(last.kept);
  $('gainLabel').textContent = $('gainHead').textContent = taxed ? 'Interest after tax' : 'Interest earned';
  $('netHead').textContent = taxed ? 'Balance after tax' : 'Balance';
  $('taxLine').hidden = !taxed;
  $('taxPaid').textContent = usd(last.tax);
  $('stepNote').textContent = planned > months
    ? `These steps cover ${span(planned)}, longer than the projection. Only the first ${span(months)} count.`
    : planned < months ? (planned ? `These steps cover ${span(planned)}. After that nothing more goes in, and the balance keeps growing until the end.` : 'No monthly deposits. Only the starting amount grows.') : 'These steps cover the whole projection.';
  $('rows').innerHTML = byYear(months, (a, b) => [points[b].paidIn - points[a].paidIn, points[b].kept - points[a].kept, points[b].net]);
}

function showComparison(months) {
  const ends = runs.map(r => r.at(-1)), order = ends.map((e, i) => i).sort((a, b) => ends[b].net - ends[a].net);
  const [best, next] = order, lead = ends[best].net - ends[next].net;
  const taxed = ends.some(e => e.tax > 0);
  $('cmpTitle').textContent = taxed ? 'Balance by year, after tax' : 'Balance by year';
  $('verdict').textContent = lead < 0.5 ? `After ${span(months)}, the top plans end up even`
    : `After ${span(months)}, “${title(best)}” is ahead by ${usd(lead)}`;
  const diff = (k, i) => { const d = Math.round(ends[i][k]) - Math.round(ends[0][k]); return d ? `${usd(Math.abs(d))} ${d > 0 ? 'more' : 'less'}` : 'the same'; };
  $('cards').innerHTML = ends.map((e, i) => `<div><h3>${key(i)}${esc(title(i))}</h3><strong>${usd(e.net)}</strong>
    <p>You put in <b>${usd(e.paidIn)}</b></p><p>${e.tax ? 'Interest after tax' : 'Interest earned'} <b>${usd(e.kept)}</b></p>${e.tax ? `<p>Tax on the gains <b>${usd(e.tax)}</b></p>` : ''}
    ${i ? `<p class="note">Next to “${esc(title(0))}”: put in ${diff('paidIn', i)}, end with ${diff('net', i)}.</p>` : ''}</div>`).join('');
  $('cmpHead').innerHTML = `<tr><th>Year</th>${runs.map((r, i) => `<th>${esc(title(i))}</th>`).join('')}</tr>`;
  $('cmpRows').innerHTML = byYear(months, (a, b) => runs.map(r => r[b].net));
}

const path = (points, k, x, y) => points.map(p => `${x(p.month).toFixed(1)},${y(p[k]).toFixed(1)}`);

function draw() {
  if (!runs.length) return;
  const points = runs[state.active], n = points.length - 1;
  chart($('chart'), n, 0, points.at(-1).net, (x, y) => {
    const paid = path(points, 'paidIn', x, y), bal = path(points, 'net', x, y);
    return `<polygon points="${x(0)},${y(0)} ${paid.join(' ')} ${x(n)},${y(0)}" fill="var(--paid)"/>
      <polygon points="${bal.join(' ')} ${[...paid].reverse().join(' ')}" fill="var(--gain)"/>
      <polyline points="${paid.join(' ')}" fill="none" stroke="var(--bg)" stroke-width="2"/>`;
  });
  if (runs.length > 1) chart($('lines'), n, 0, Math.max(...runs.map(r => r.at(-1).net)), (x, y) => runs.map((r, i) =>
    `<polyline points="${path(r, 'net', x, y).join(' ')}" fill="none" stroke="var(--p${i})" stroke-width="3" stroke-dasharray="${DASH[i]}"/>`).join(''));
}

hoverable($('chart'), m => { const p = runs[state.active][m]; const t = p.tax ? ' after tax' : ''; return `Balance${t} ${usd(p.net)}<br>Interest${t} ${usd(p.kept)}<br>Put in ${usd(p.paidIn)}`; });
hoverable($('lines'), m => runs.map((r, i) => `${esc(title(i))}: ${usd(r[m].net)}`).join('<br>'));

const refresh = () => { drawInputs(); update(); };
const remember = label => undo = { label, state: structuredClone(state) };

$('inputs').addEventListener('input', e => {
  const k = e.target.dataset.k, id = e.target.id;
  if (k) active().steps[e.target.parentNode.dataset.i][k] = e.target.value;
  else if (id === 'years') state.years = e.target.value;
  else active()[id] = e.target.value;
  undo = null;
  drawTabs(); update();
});
$('tabs').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'addPlan') {
    undo = null;
    state.plans.push({ ...structuredClone(active()), name: `Plan ${state.plans.length + 1}` });
    state.active = state.plans.length - 1;
    refresh(); $('name').select();
  } else {
    state.active = +b.dataset.i;
    refresh(); $('tabs').children[state.active].focus();
  }
});
$('remove').addEventListener('click', () => {
  remember(`Undo removing “${title(state.active)}”`);
  state.plans.splice(state.active, 1);
  state.active = Math.max(0, state.active - 1);
  refresh(); $('undo').focus();
});
$('undo').addEventListener('click', () => { state = undo.state; undo = null; refresh(); $('name').focus(); });
$('steps').addEventListener('click', e => {
  if (e.target.tagName !== 'BUTTON') return;
  undo = null;
  active().steps.splice(e.target.parentNode.dataset.i, 1);
  refresh(); $('add').focus();
});
$('add').addEventListener('click', () => {
  undo = null;
  active().steps.push(step('500', '1'));
  refresh(); $('amount' + (active().steps.length - 1)).select();
});
$('reset').addEventListener('click', () => { remember('Undo reset'); state = example(); refresh(); $('undo').focus(); });

const ro = new ResizeObserver(draw);
Growth = {
  start(kept) {
    let saved = load(kept);
    try { saved ??= load(JSON.parse(localStorage.getItem(KEY))); } catch {}
    if (saved) state = saved;
    refresh(); ro.observe($('chart'));
  },
  state: () => state,
};
}

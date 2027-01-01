// Formatting, tables and charts used by every calculator.
const $ = id => document.getElementById(id);
const usd = n => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const short = n => (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 2 });
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const num = (v, lo, hi) => Math.min(hi, Math.max(lo, parseFloat(v) || 0));
const span = m => [[Math.floor(m / 12), 'year'], [m % 12, 'month']].filter(p => p[0]).map(([n, w]) => `${n} ${w}${n > 1 ? 's' : ''}`).join(' ') || 'the start';

// Calls row(from, to, label) for each year, ending with a part year if there is one.
function byYear(months, row) {
  let out = '';
  for (let from = 0; from < months; from += 12) {
    const to = Math.min(from + 12, months);
    out += `<tr><td>${to % 12 ? span(to) : to / 12}</td>${row(from, to).map(v => `<td>${usd(v)}</td>`).join('')}</tr>`;
  }
  return out;
}

// Draws gridlines and labels for months 0 to n, then whatever marks(x, y) returns. Keeps the scale for hovering.
function chart(svg, n, min, max, marks) {
  const W = svg.clientWidth, H = svg.clientHeight, L = 62, R = 12, T = 12, B = 30;
  if (!W) return;
  if (max <= min) max = min + 1;
  const raw = (max - min) / 4, mag = 10 ** Math.floor(Math.log10(raw)), unit = [1, 2, 2.5, 5, 10].find(u => u * mag >= raw) * mag;
  const top = Math.ceil(max / unit - 1e-9) * unit, low = Math.floor(min / unit + 1e-9) * unit;
  const x = m => L + m / n * (W - L - R), y = v => H - B - (v - low) / (top - low) * (H - T - B);
  let s = '';
  for (let k = Math.round(low / unit), v; (v = k * unit) <= top + unit / 1000; k++) s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${short(v)}</text>`;
  s += marks(x, y);
  const byMonth = n < 24, all = byMonth ? n : n / 12, room = Math.max(2, (W - L - R) / 70);
  const gap = [1, 2, 3, 5, 10, 20, 25, 50].find(g => all / g <= room) || 50;
  for (let t = 0; t <= all; t += gap) {
    const px = x(byMonth ? t : t * 12);
    s += `<text x="${px}" y="${H - 8}" text-anchor="${t && px > W - 40 ? 'end' : t ? 'middle' : 'start'}">${t ? (byMonth ? 'Mo ' : 'Yr ') + t : 'Now'}</text>`;
  }
  svg.innerHTML = s + `<line class="cross" y1="${T}" y2="${H - B}" stroke="var(--ink)" stroke-width="1.5" visibility="hidden"/>`;
  svg.scale = { x, L, R, W, n };
  svg.nextElementSibling.hidden = true;
}
function hoverable(svg, text) {
  const tip = svg.nextElementSibling;
  const show = e => {
    if (!svg.scale) return;
    const { x, L, R, W, n } = svg.scale, cross = svg.querySelector('.cross');
    const px = e.clientX - svg.getBoundingClientRect().left;
    const m = Math.round(Math.min(1, Math.max(0, (px - L) / (W - L - R))) * n);
    cross.setAttribute('x1', x(m)); cross.setAttribute('x2', x(m)); cross.setAttribute('visibility', 'visible');
    tip.innerHTML = `<b>${m ? 'After ' + span(m) : 'Start'}</b><br>${text(m)}`;
    tip.hidden = false;
    tip.style.left = '0px';
    const w = tip.offsetWidth;
    tip.style.left = Math.max(0, x(m) + 12 + w > W ? x(m) - 12 - w : x(m) + 12) + 'px';
  };
  svg.addEventListener('pointermove', show);
  svg.addEventListener('pointerdown', show);
  svg.addEventListener('pointerleave', () => { tip.hidden = true; svg.querySelector('.cross')?.setAttribute('visibility', 'hidden'); });
}

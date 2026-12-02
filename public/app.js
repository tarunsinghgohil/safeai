const $ = (selector) => document.querySelector(selector);
const formatInt = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const formatCurrency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const formatRate = (value) => `${value.toFixed(2)}%`;
const formatChange = (value) => value === null ? 'Not enough data' : `${value > 0 ? '↑' : '↓'} ${Math.abs(value).toFixed(0)}% vs. first half`;

let state = {};
function queryString() {
  const values = new URLSearchParams();
  if ($('#service').value !== 'all') values.set('service', $('#service').value);
  if ($('#start').value) values.set('start', $('#start').value);
  if ($('#end').value) values.set('end', $('#end').value);
  if ($('#query').value) values.set('q', $('#query').value);
  return values.toString();
}

function renderChart(daily) {
  const chart = $('#chart');
  if (!daily.length) return chart.replaceChildren();
  const width = 680, height = 180, padding = 16;
  const values = daily.map((day) => day.errorRate);
  const max = Math.max(...values, 0.1) * 1.15;
  const x = (index) => padding + (index / Math.max(daily.length - 1, 1)) * (width - padding * 2);
  const y = (value) => height - padding - (value / max) * (height - padding * 2);
  const points = values.map((value, index) => `${x(index)},${y(value)}`).join(' ');
  chart.innerHTML = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Error rate ranged from ${Math.min(...values).toFixed(2)} to ${Math.max(...values).toFixed(2)} percent"><line x1="${padding}" x2="${width - padding}" y1="${height - padding}" y2="${height - padding}"/><polyline points="${points}"/><circle cx="${x(values.length - 1)}" cy="${y(values.at(-1))}" r="4"/><text x="${padding}" y="${height - 2}">${daily[0].date.slice(5)}</text><text x="${width - padding}" y="${height - 2}" text-anchor="end">${daily.at(-1).date.slice(5)}</text><text x="${padding}" y="14">${max.toFixed(2)}%</text></svg>`;
}

function render(data) {
  state = data;
  const { summary, services, insight, daily, dataQuality } = data;
  const isEmpty = !summary.observations;
  $('#empty').hidden = !isEmpty;
  $('#content').hidden = isEmpty;
  $('#requests').textContent = formatInt.format(summary.requests);
  $('#error-rate').textContent = formatRate(summary.errorRate);
  $('#errors').textContent = `${formatInt.format(summary.errors)} errors`;
  $('#latency').textContent = summary.p95 === null ? '—' : `${Math.round(summary.p95)} ms`;
  $('#cost').textContent = formatCurrency.format(summary.cost);
  $('#services').innerHTML = services.map((service) => `<tr><td><b>${service.service}</b><span>last seen ${service.lastDate}</span></td><td>${service.region}</td><td>${formatInt.format(service.requests)}</td><td class="rate">${formatRate(service.errorRate)}</td><td>${service.p95 === null ? '—' : `${Math.round(service.p95)} ms`}</td><td>${formatCurrency.format(service.cost)}</td><td class="${service.errorRateChange > 25 ? 'worse' : 'neutral'}">${formatChange(service.errorRateChange)}</td></tr>`).join('');
  const insightBox = $('#insight');
  insightBox.hidden = !insight;
  if (insight) insightBox.innerHTML = `<div class="alert-mark">!</div><div><p class="eyebrow">AUTOMATED WATCHOUT</p><strong>${insight.service} is getting less reliable.</strong><p>Its error rate is <b>${Math.round(insight.errorRateChange)}% higher</b> in the latter half of the selected period. Start there.</p></div>`;
  $('#date-range').textContent = daily.length ? `${daily[0].date} — ${daily.at(-1).date}` : '';
  $('#quality').textContent = `Data handling: ${dataQuality.duplicateRows} duplicate removed · ${dataQuality.normalizedServiceNames} service name normalized · ${dataQuality.missingLatency} latency readings excluded from averages`;
  renderChart(daily);
}

async function load() {
  const response = await fetch(`/api/dashboard?${queryString()}`);
  render(await response.json());
}

function populateFilters(filters) {
  $('#service').innerHTML = '<option value="all">All services</option>' + filters.services.map((service) => `<option value="${service}">${service}</option>`).join('');
  $('#start').min = $('#end').min = filters.dates.min;
  $('#start').max = $('#end').max = filters.dates.max;
}

async function initialise() {
  const response = await fetch('/api/dashboard');
  const data = await response.json();
  populateFilters(data.filters);
  render(data);
  ['service', 'start', 'end', 'query'].forEach((id) => $(id).addEventListener(id === 'query' ? 'input' : 'change', load));
  $('#clear').addEventListener('click', () => { $('#service').value = 'all'; $('#start').value = ''; $('#end').value = ''; $('#query').value = ''; load(); });
}
initialise();

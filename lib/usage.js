const REQUIRED_FIELDS = ['date', 'service', 'requests', 'errors', 'cost_usd'];

function normalizeService(service) {
  return String(service || '').trim().toLowerCase();
}

function isUsableRow(row) {
  return REQUIRED_FIELDS.every((field) => row[field] !== undefined && row[field] !== null) &&
    Number.isFinite(Number(row.requests)) && Number.isFinite(Number(row.errors)) && Number.isFinite(Number(row.cost_usd));
}

function cleanUsage(rawRows) {
  const seen = new Set();
  const issues = { droppedInvalid: 0, duplicateRows: 0, missingLatency: 0, normalizedServiceNames: 0 };
  const rows = [];

  for (const raw of rawRows) {
    if (!isUsableRow(raw)) {
      issues.droppedInvalid += 1;
      continue;
    }
    const service = normalizeService(raw.service);
    if (service !== raw.service) issues.normalizedServiceNames += 1;
    const row = {
      date: String(raw.date), service, region: String(raw.region || 'unknown'),
      requests: Number(raw.requests), errors: Number(raw.errors),
      p95_ms: raw.p95_ms !== null && raw.p95_ms !== '' && Number.isFinite(Number(raw.p95_ms)) ? Number(raw.p95_ms) : null,
      cost_usd: Number(raw.cost_usd)
    };
    if (row.p95_ms === null) issues.missingLatency += 1;
    const key = `${row.date}|${row.service}|${row.region}|${row.requests}|${row.errors}|${row.p95_ms}|${row.cost_usd}`;
    if (seen.has(key)) {
      issues.duplicateRows += 1;
      continue;
    }
    seen.add(key);
    rows.push(row);
  }
  return { rows, issues };
}

function average(values) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

function percentChange(current, previous) {
  if (previous === null || previous === 0 || current === null) return null;
  return ((current - previous) / previous) * 100;
}

function summarize(rows) {
  const requests = rows.reduce((sum, row) => sum + row.requests, 0);
  const errors = rows.reduce((sum, row) => sum + row.errors, 0);
  const cost = rows.reduce((sum, row) => sum + row.cost_usd, 0);
  const latency = average(rows.filter((row) => row.p95_ms !== null).map((row) => row.p95_ms));
  return { requests, errors, cost, errorRate: requests ? (errors / requests) * 100 : 0, p95: latency, observations: rows.length };
}

function byService(rows) {
  const groups = new Map();
  for (const row of rows) {
    const group = groups.get(row.service) || [];
    group.push(row);
    groups.set(row.service, group);
  }
  return [...groups.entries()].map(([service, serviceRows]) => {
    const ordered = [...serviceRows].sort((a, b) => a.date.localeCompare(b.date));
    const split = Math.ceil(ordered.length / 2);
    const summary = summarize(ordered);
    const first = summarize(ordered.slice(0, split));
    const second = summarize(ordered.slice(split));
    return {
      service,
      region: ordered[0].region,
      ...summary,
      errorRateChange: percentChange(second.errorRate, first.errorRate),
      latencyChange: percentChange(second.p95, first.p95),
      lastDate: ordered.at(-1).date
    };
  }).sort((a, b) => b.errorRate - a.errorRate);
}

function dailySeries(rows) {
  const days = new Map();
  for (const row of rows) {
    const day = days.get(row.date) || [];
    day.push(row);
    days.set(row.date, day);
  }
  return [...days.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, dayRows]) => ({ date, ...summarize(dayRows) }));
}

function filterRows(rows, { service, start, end, q } = {}) {
  const normalizedService = service && service !== 'all' ? normalizeService(service) : null;
  const query = String(q || '').trim().toLowerCase();
  return rows.filter((row) =>
    (!normalizedService || row.service === normalizedService) &&
    (!start || row.date >= start) &&
    (!end || row.date <= end) &&
    (!query || row.service.includes(query) || row.region.includes(query))
  );
}

function createDashboard(cleaned, query) {
  const rows = filterRows(cleaned.rows, query);
  const services = [...new Set(cleaned.rows.map((row) => row.service))].sort();
  const serviceSummaries = byService(rows);
  const worsening = serviceSummaries
    .filter((row) => row.errorRateChange !== null && row.errorRateChange > 25)
    .sort((a, b) => b.errorRateChange - a.errorRateChange)[0];
  return {
    filters: { services, dates: { min: cleaned.rows.reduce((min, row) => row.date < min ? row.date : min, cleaned.rows[0]?.date), max: cleaned.rows.reduce((max, row) => row.date > max ? row.date : max, cleaned.rows[0]?.date) } },
    summary: summarize(rows),
    services: serviceSummaries,
    daily: dailySeries(rows),
    insight: worsening ? { service: worsening.service, errorRateChange: worsening.errorRateChange, latencyChange: worsening.latencyChange } : null,
    dataQuality: cleaned.issues
  };
}

module.exports = { cleanUsage, createDashboard, filterRows, summarize };

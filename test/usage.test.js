const test = require('node:test');
const assert = require('node:assert/strict');
const { cleanUsage, createDashboard } = require('../lib/usage');

test('cleans case variants, duplicates, and missing latency without losing traffic', () => {
  const cleaned = cleanUsage([
    { date: '2026-10-01', service: 'API', region: 'x', requests: 10, errors: 1, p95_ms: 100, cost_usd: 1 },
    { date: '2026-10-01', service: 'api', region: 'x', requests: 10, errors: 1, p95_ms: 100, cost_usd: 1 },
    { date: '2026-10-02', service: 'api', region: 'x', requests: 20, errors: 2, p95_ms: null, cost_usd: 2 }
  ]);
  const dashboard = createDashboard(cleaned, {});
  assert.equal(cleaned.rows.length, 2);
  assert.equal(cleaned.issues.duplicateRows, 1);
  assert.equal(dashboard.summary.requests, 30);
  assert.equal(dashboard.summary.p95, 100);
  assert.deepEqual(dashboard.filters.services, ['api']);
});

test('filters dashboard by normalized service and inclusive date range', () => {
  const cleaned = cleanUsage([
    { date: '2026-10-01', service: 'one', region: 'x', requests: 1, errors: 0, p95_ms: 10, cost_usd: 1 },
    { date: '2026-10-02', service: 'one', region: 'x', requests: 2, errors: 1, p95_ms: 20, cost_usd: 2 },
    { date: '2026-10-02', service: 'two', region: 'x', requests: 99, errors: 0, p95_ms: 20, cost_usd: 2 }
  ]);
  const dashboard = createDashboard(cleaned, { service: 'ONE', start: '2026-10-02', end: '2026-10-02' });
  assert.equal(dashboard.summary.requests, 2);
  assert.equal(dashboard.services[0].service, 'one');
});

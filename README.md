# Service health briefing

A focused morning dashboard for an operations lead: a quick health summary, an attention-ranked service table, and an explicit watchout when a service's error rate has materially worsened.

## Run

Requires Node.js 18+ (no dependency install needed):

```bash
node server.js
```

Open [http://localhost:3000](http://localhost:3000). Run data-handling checks with:

```bash
node --test
```

## API

`GET /api/dashboard` serves the cleaned, aggregated view. It accepts optional `service`, `start`, `end`, and `q` query parameters; for example:

```text
/api/dashboard?service=search&start=2026-10-20&end=2026-10-30
```

## Data choices

- Service names are lowercased and trimmed, so `Payments-API` is correctly rolled into `payments-api`.
- Fully identical rows are treated as accidental duplicates and only counted once (the input has one).
- Missing latency values are retained in traffic, error, and cost totals, but excluded from the average p95 calculation. The dashboard discloses the count.
- Error rate is weighted (`total errors / total requests`), avoiding an unweighted average of daily percentages.
- The watchout compares the first and latter halves of the selected period, and flags an increase over 25% when enough data exists.

## What I would change with more time

I would add a configurable SLA/alert policy (rather than the deliberately simple 25% deterioration rule) and pair the aggregate dashboard with drill-down request traces or incident links. I would also clarify with the data owner whether a duplicate should always be discarded or whether there is a source event identifier to use.

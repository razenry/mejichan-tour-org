# Testing Guide

## 1. Unit Tests (No Database Required)

```powershell
npm test
```

Runs all unit tests under `tests/unit/*.test.ts`. Integration tests under `tests/integration/*.test.ts` automatically skip unless `DATABASE_URL` points to the local test PostgreSQL instance on port `5433`.

## 2. Local PostgreSQL for Integration Tests

Never run development migrations or integration tests against the hosted Neon database. Start the isolated local PostgreSQL 17 container (`127.0.0.1:5433`):

```powershell
docker compose -f docker-compose.local.yml up -d
$env:DATABASE_URL = "postgresql://tour_org:tour_org_local_dev@127.0.0.1:5433/tour_org_dev"
npx prisma db push
npm test
```

## 3. Typechecking

```powershell
npx tsc --noEmit
```

## 4. Simulated Telemetry Policy

All fixtures in `tests/fixtures/simulator.ts` emit `source.simulated = true`. They verify the Race Engine state machine, placement validation, and database repository independently of Hachimi. They do **not** establish live Hachimi telemetry compatibility.

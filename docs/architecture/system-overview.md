# System Overview — Phase 0 Architecture Audit

Status: **audit of the current code, not a description of the target system.**
Nothing in the "Target architecture" section is implemented yet.

- Repository: `tour-org` (remote `https://github.com/razenry/tour-org-uma.git`)
- Audited branch: `feature/uma-profile-spotlight-animation` @ `2fc41a1` (working tree clean, no stash)
- Work branch created for this effort: `feature/hachimi-realtime-tournament-engine` (from `2fc41a1`)
- `main` is at `27c034e`; the audited branch is 14 commits ahead of `main`. `main` was not modified.

## 1. Brief vs. reality (needs a decision)

The engineering brief assumes Laravel + Livewire + Reverb + Redis + Midtrans + Discord.
**None of these exist in this repository.**

| Brief assumes | Verified in repo |
|---|---|
| Laravel modular monolith | No `composer.json`, no `artisan`. Stack is Next.js 16.4.6 (App Router), React 19.3.0, TypeScript |
| Livewire | Not present. UI is React client components |
| PostgreSQL | Present. Prisma 6.19, `provider = "postgresql"` (hosted on Neon) |
| Redis | Not present. 0 matches for `redis`/`ioredis` in source or `package.json` |
| Laravel Reverb | Not present. Realtime is a custom in-process SSE hub (see 3.4) |
| Midtrans | Not present. 98 source files scanned, 0 matches |
| Discord bot/webhook | Not present. 0 matches |

The brief says to preserve the architecture unless the audit shows a strong reason to change,
and also says not to discard working features or migrate frameworks. The working code is Next.js.
**Working assumption: keep Next.js + Prisma + PostgreSQL.** A Laravel rewrite would discard ~22k lines of
working UI/API code and is not justified by anything found in the audit. This assumption should be
confirmed by the owner (see "Open decisions" in the final report).

## 2. Existing architecture

```text
Admin UI (Next.js client pages)             OBS Browser Sources
  /admin/dashboard                            /overlay/[id]            (auto-switch)
  /admin/tournaments                          /overlay/[id]/lobby|live|result|profile
  /admin/matches        (123 KB page)         /overlay/[id]/spotlight|header|roster|track
  /admin/overlay        (80 KB page)               |
  /admin/spotlight      (90 KB page)               | useOverlayRealtime(): SSE signal -> refetch snapshot
        |                                          v
        | fetch POST/PATCH                  GET /api/overlay/[id]  (hydrated snapshot)
        v                                          ^
  Route Handlers  app/api/**  (Zod-validated) -----+
        |                \
        | Prisma            \ realtimeHub.broadcast()  (in-process EventEmitter)
        v                    v
  PostgreSQL (Neon)       GET /api/realtime  (SSE, 15 s heartbeat)
```

Source: `lib/events.ts`, `app/api/realtime/route.ts`, `app/api/overlay/[tournamentId]/route.ts`,
`lib/useOverlayRealtime.ts`.

## 3. Findings

### 3.1 Feature inventory (all verified by reading code)

| Area | Where | State |
|---|---|---|
| Tournament / group / team / player CRUD | `app/api/{tournaments,groups,teams,players}` | Working |
| Match + participants + 1 Uma per participant | `app/api/{matches,participants,uma/*}`; `MatchParticipant`, `MemberUma` | Working |
| Uma catalog + outfit + Umapyoi.net search | `lib/umapyoi.ts`, `app/api/uma/{search,outfits}` | Working |
| Uma Profile (aptitudes, stats, skills, trainer) | `UmaOutfit`, `OutfitSkill`, `app/api/profiles` | Working |
| Skill catalog (132 curated) + import | `data/uma-skills-dataset.json`, `app/api/skills/*` | Working |
| Spotlight (single/sequential/multi, autoplay) | `SpotlightConfiguration`, `SpotlightEntry`, `app/api/spotlight/*` | Working |
| Manual results (rank/points/time/stats) | `app/api/results/route.ts`, `MatchResult` | Working, **destructive** (see 3.3) |
| Overlays: lobby, live, result, profile, spotlight, header, roster, track | `app/overlay/[tournamentId]/*` | Working |
| Theme presets + custom theme, animation settings | `lib/themes.ts`, `lib/animations.ts`, `OverlaySettings` | Working |
| Auto-switching overlay + transitions | `app/overlay/[tournamentId]/page.tsx`, `OverlayTransitionWrapper` | Working |

### 3.2 Database (19 Prisma models, `prisma/schema.prisma`)

```text
Tournament 1-* Group 1-* Match 1-* MatchParticipant 1-0..1 MemberUma
Tournament 1-* Team  1-* TeamMember *-1 Player
Match 1-* MatchTeam *-1 Team          Match 1-* MatchResult *-1 Player
Tournament 1-1 OverlaySettings *-0..1 Match (currentMatch)
UmaCharacter 1-* UmaOutfit 1-* OutfitSkill *-1 UmaSkill
Tournament 1-* SpotlightConfiguration 1-* SpotlightEntry 1-* SpotlightSkillAssignment
MemberUmaLegacy (archive of old 3-slot model)
```

Relevant constraints already in place: `@@unique([matchId, playerId])`, `@@unique([matchId, gateNumber])` on
`MatchParticipant`; `MemberUma.participantId @unique`.

**Gaps against the brief** (nothing below exists today):
- No `RaceSession`, `RaceEvent`, `GameIdentityMapping`, `PlacementCorrection`, `TelemetrySource`, `TournamentStanding`.
- `MatchResult` has no `status`, no source (manual vs telemetry), no correction history, and no uniqueness on
  `(matchId, playerId)`, so duplicates are possible.
- **The model is 1 Uma per participant** (`MemberUma.participantId @unique`, `MemberUmaLegacy` archives the older
  3-slot model). The brief requires one or more Uma per player. This is a schema-level change, not a UI tweak.
- Scoring rules, tie-breaks, tournament format and round count are not modeled (only `Group.order` and `Match.matchNumber`).

### 3.3 Technical debt and integration risks

| # | Finding | Evidence | Severity |
|---|---|---|---|
| R1 | **Live DB credentials committed to git and pushed.** `README.md` line 120 contains the full `DATABASE_URL` incl. password; password and host are identical to the active `.env`. It is in commit `ecd97bf` ("first commit") and reachable from `origin/main`. | `git log -S neon.tech -- README.md`; `git branch -r --contains ecd97bf` | **Critical** |
| R2 | **No authentication or authorization anywhere.** No middleware, no session/auth keywords in `app/`, `lib/`, `components/`. Every mutating route (`POST /api/overlay/*`, `/api/results`, `/api/uma/*`, ...) is open. | `git ls-files` (no middleware/auth); keyword search 0 hits | **High** |
| R3 | **Official results are overwritten destructively.** `app/api/results/route.ts` runs `tx.matchResult.deleteMany(...)` then re-creates rows inside a transaction. No history, no reason, no actor. Violates the "never silently overwrite" requirement. | `app/api/results/route.ts:51-63` | **High** |
| R4 | **Realtime hub is in-process only and only cached on `globalThis` outside production** (`NODE_ENV !== "production"`). In a production build, separate route bundles may each get their own `RealtimeHub`, so a broadcast from one route may never reach the `/api/realtime` subscriber. Not reproduced yet. Multiple instances/workers definitely break it. | `lib/events.ts:35-43` | **High (unverified in prod build)** |
| R5 | **Zero automated tests.** No `*.test.*` / `*.spec.*` files, no test script in `package.json`. | file search; `package.json` scripts | High |
| R6 | Very large single-file pages (123 KB, 90 KB, 80 KB, 54 KB) mix UI, state and fetch logic. Hard to refactor safely without tests. | file sizes | Medium |
| R7 | `.env` uses a hosted Neon database. Any local migration (`prisma db push`) would hit that database unless `DATABASE_URL` is overridden. Local test DB required before schema work. | `.env`, `package.json` | High (operational) |
| R8 | SSE events carry full entities but the client ignores payloads and refetches the whole snapshot (`useOverlayRealtime.ts:500-509`). Fine at current scale; wasteful for high-frequency telemetry. Telemetry must not reuse this path. | `lib/useOverlayRealtime.ts` | Medium |
| R9 | `scripts/*.js` are one-off "fix-*" patch scripts committed to the repo. They were not reviewed in depth. | `scripts/` | Low |

### 3.4 What can be preserved / refactored / replaced

- **Preserve**: Uma catalog + profile + skills + Spotlight + theme/animation system; overlay components and
  transition wrapper; signal-then-fetch overlay sync; Zod validation approach; the "Live Race roster stability"
  animation rule in `lib/animations.ts`.
- **Refactor**: results flow (R3); schema for multi-Uma per player; realtime transport (R4); split the giant admin pages as they are touched.
- **Replace**: nothing wholesale.

## 4. Target architecture (proposal, not implemented)

```text
Uma Musume game
  -> Hachimi Edge (C-ABI plugin API v3)
     -> telemetry plugin (read-only)         [BLOCKED: see hachimi-telemetry-report.md]
        -> local race bridge (Windows, 127.0.0.1, per-session token)
           -> Next.js app: /api/telemetry ingest (authenticated)
              -> Race Engine (state machine, placement)  -> PostgreSQL (events + final results)
              -> live state cache + pub/sub              -> SSE to operator + OBS
```

Decisions the audit supports:
- Keep Next.js; add a server-side Race Engine module (`lib/race-engine/*`) isolated from Hachimi specifics.
- Replace the in-memory hub with a single shared instance attached to `globalThis` in **all** environments, then add
  Redis pub/sub only if more than one server process is deployed. Redis is not currently required.
- Persist events and final results only; keep high-frequency frames in memory/short-lived cache.
- Official result = new `RaceResult` + append-only `PlacementCorrection`; stop using `deleteMany` on official data.

## 5. Migration plan (ordered, each step independently shippable)

0. **Security hygiene (before anything else)**: rotate the Neon password; remove it from `README.md`; add auth (R1, R2).
1. Local PostgreSQL for development/tests; stop developing against the Neon database (R7).
2. Add a test harness (Vitest) and characterization tests for current result/overlay behavior (R5).
3. Additive schema migration: `RaceSession`, `RaceEvent`, `GameIdentityMapping`, `PlacementCorrection`,
   `RaceResult` (status + source), unique `(matchId, playerId)`; relax the one-Uma-per-participant constraint.
4. Replace destructive result writes with versioned writes + correction audit trail (R3).
5. Fix realtime singleton (R4) and add reconnect/sequence handling.
6. Race Engine state machine + placement, driven first by **simulated** telemetry clearly labelled as such.
7. Plug in the real bridge only after the Hachimi findings are verified.

## 6. Compatibility and regression risks

- Relaxing `MemberUma.participantId @unique` touches `app/api/uma/*`, the overlay data shape, `LobbyOverlay`,
  `LiveOverlay`, `ResultOverlay` and `lib/overlayLayout.ts`. Overlay payload type `OverlayData` is shared by 8 overlay pages.
- `OverlaySettings` already has ~50 columns; adding race-session state to it would worsen this. Use separate tables.
- Changing `/api/results` semantics affects `ResultOverlay` and the admin matches page (123 KB).
- Additive migrations only until tests exist. No destructive migration against the Neon database.

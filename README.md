# Uma Tournament Control

**Uma Tournament Control** is a tournament management and live broadcast overlay system built for *Uma Musume Pretty Derby* competitive tournaments. Designed for tournament administrators and visual operators, it manages tournament pools, matches, participants, 3-Uma character selections, and dedicated OBS Browser Source overlays with realtime synchronization.

---

## Visual Design

- **Professional Anime Esports Aesthetic**: Dark maroon (`#0d0508`, `#14080e`) and black background palette with warm gold (`#f59e0b`, `#fbbf24`) and crimson esports accents.
- **Broadcast-Grade Typography**: High readability at native 1920×1080 resolution for live streams.
- **OBS Ready**: Zero scrollbars, transparent canvas for gameplay capture, and zero interactive chrome in overlay browser sources.

---

## Tech Stack

- **Next.js 16 (App Router)** - Server Components & Route Handlers
- **TypeScript & React 19** - Type-safe UI and components
- **Tailwind CSS v4** - Custom anime esports broadcast theme
- **PostgreSQL & Prisma ORM** - Normalized schema & database persistence
- **Zod** - Strict validation on all mutations
- **Umapyoi.net API Integration** - Authentic Uma Musume character database and portraits with database caching and attribution
- **Realtime Broadcast Engine** - Server-Sent Events (SSE) with auto-reconnection and smart polling fallback for instant sync between Admin Dashboard and OBS Browser Sources

---

## Application Architecture

### 1. Admin Dashboard (`/admin/dashboard`)
- Current active tournament overview
- Currently published live match banner with course & weather conditions
- One-click Live Broadcast Mode Switcher (Lobby, Live Race, Results, Uma Profile)
- Live overlay toggles (Show/Hide Roster Panel, Event Header, Gate Numbers)
- Live 16:9 OBS Browser Source preview with mode switcher
- Quick navigation to Tournament Management and Match Control

### 2. Tournament Management (`/admin/tournaments`)
- Create and edit tournaments (Name, Day/Stage, Status: `Upcoming`, `Live`, `Completed`)
- Create competition groups (e.g., `Group A - Finals`, `Group B`)
- Manage participating teams with custom hex color identifiers
- Add and manage players for each team

### 3. Match & Roster Control (`/admin/matches`)
- Select tournament, group, and match
- Create and edit match parameters:
  - **Race Type**: `Sprint`, `Mile`, `Medium`, `Long`, `Dirt`
  - **Course**: Track Name (e.g., Tokyo, Nakayama) & Distance (800m - 4000m)
  - **Conditions**: Weather (`Sunny`, `Cloudy`, `Rainy`, `Snowy`) & Track Condition (`Good`, `Yielding`, `Soft`, `Heavy`)
  - **Status**: `Upcoming`, `Live`, `Completed`
  - **3 Participating Teams**: Configurable side-by-side teams
- **3 Uma Musume Selection per Player**:
  - Live selection counter (e.g., `2 / 3 Uma Selected`)
  - Character search powered by Umapyoi.net API (English & Japanese name search, portraits, character colors)
  - Replace existing Uma or remove selection
  - Reorder Uma slots (Move Up / Down)
  - Assign Gate Numbers (1 - 18)
- **Manual Results Entry**:
  - Enter official finish rank (1st, 2nd, 3rd...), points, finish times, and performance statistics (e.g., `Last 3F: 33.2s`)
  - Automatically aggregates team points and calculates standings
- **OBS Publishing & Spotlight**:
  - **Publish Match to OBS**: Instantly updates all connected OBS Browser Sources without manual page refreshes
  - **Character Spotlight**: Focus an Uma Musume character for the Profile Mode overlay

---

## Dedicated OBS Overlay Pages (1920×1080)

All overlays are designed for 1920×1080 OBS Browser Sources with transparent backgrounds:

1. **Auto-Switching Dynamic Overlay**:
   ```
   http://localhost:3000/overlay/[tournamentId]
   ```
   *Switches automatically between Lobby, Live Race, Result, and Profile modes whenever the operator clicks a mode in the dashboard!*

2. **Lobby Mode**:
   ```
   http://localhost:3000/overlay/[tournamentId]/lobby
   ```
   - Tournament title, group, match number, track conditions, weather
   - 3 team vertical columns side by side
   - Player names and 3 selected Uma Musume with portraits, names, and gates

3. **Live Race Mode**:
   ```
   http://localhost:3000/overlay/[tournamentId]/live
   ```
   - Center is transparent to sit directly above captured Uma Musume gameplay
   - Configurable Top Event Header (Tournament name, day, match, race category)
   - Configurable Bottom Roster Panel (3 team columns, player names, Uma portraits, Uma names, and gate numbers)

4. **Result Mode**:
   ```
   http://localhost:3000/overlay/[tournamentId]/result
   ```
   - Tournament name, match number, race course
   - Team Standings (Aggregate match points)
   - Individual leaderboard with rank badges, Uma portraits, times, and performance statistics

5. **Uma Profile Mode**:
   ```
   http://localhost:3000/overlay/[tournamentId]/profile
   ```
   - Large portrait artwork of spotlighted Uma Musume
   - Player & Team identity
   - Authentic Umapyoi.net statistics (Height, Weight, Slogan, Bio, Strengths, Weaknesses, Colors)

---

## Installation & Setup Instructions

### 1. Clone & Install Dependencies
```bash
npm install
```

### 2. Environment Variables
Create a `.env` file in the root directory:
```env
DATABASE_URL="postgresql://wimcycle_owner:BurmAvS1fC3I@ep-calm-firefly-a1yf3cv9-pooler.ap-southeast-1.aws.neon.tech/tour-org?sslmode=require&channel_binding=require"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

### 3. Database Migration & Seed
Sync the normalized Prisma schema to your PostgreSQL database and populate realistic sample tournament data:
```bash
# Push schema to database
npx prisma db push

# Seed realistic tournament, teams, players, and cached Uma Musume data
npx tsx prisma/seed.ts
```

### 4. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) (redirects to `/admin/dashboard`).

---

## OBS Studio Browser Source Setup

1. Open **OBS Studio**.
2. Under **Sources**, click `+` and choose **Browser**.
3. Configure the source properties:
   - **URL**: `http://localhost:3000/overlay/<TOURNAMENT_ID>` *(e.g. `http://localhost:3000/overlay/cmwac5utn0000p7yknrbwsz1o`)*
   - **Width**: `1920`
   - **Height**: `1080`
   - Check **Shutdown source when not visible** (optional)
   - Ensure **Custom CSS** is cleared or left default
4. For **Live Race Mode**, place the Browser source on top of your game capture source. The center is completely transparent.

---

## Data Attribution

All Uma Musume character portraits, names, and biographical statistics are sourced from the open-source community API at [Umapyoi.net](https://stats.umapyoi.net).

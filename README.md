# MessMate — Hostel Mess & Expense Micro-Tracker (PWA)

> **"Your hostel money, finally visible."**
> A production-grade, local-first Progressive Web App designed specifically for hostel students to log micro-payments in under 3 seconds, view live mess meal countdowns with today's menu, and prevent running dry before month-end.

---

## 🌟 The Problem & The Solution

Hostel life is defined by dozens of tiny, untracked daily cash and UPI payments:
- Night canteen Maggi & cold coffee (₹60)
- Auto share to campus main gate (₹40)
- Chai & biscuits at the tea stall (₹20)
- Xerox & lab printouts (₹35)

Because each transaction is small, students run out of pocket money weeks before month-end. Simultaneously, erratic mess timings and unpredictable schedules lead to missed meals.

**MessMate solves both:**
1. **Log any expense in <3 seconds**: Custom on-screen numpad, 1-tap quick presets, and instant save with 5-second Undo.
2. **Pinned Sticky Mess Card**: Live countdown to the next meal (shows seconds only in the last hour), current meal status ("Serving now · ends in 25m" with pulsing indicator), and today's menu chips.
3. **Fintech-Calm Burn Rate Gauge**: SVG arc gauge with pace marker, safe-to-spend daily limit, and projected run-out date warning.
4. **100% Offline & Private**: Built on Dexie (IndexedDB). Zero tracking, works without internet even in basement canteens.

---

## 🎨 Design System: "Midnight Canteen"

The visual theme evokes the atmosphere of late-night campus canteens under warm streetlights paired with fintech clarity.

### Color Tokens
| Token | Dark Theme | Light Theme | Usage |
| :--- | :--- | :--- | :--- |
| **Ink (Background)** | `#0B0D10` | `#F5F3EE` | App canvas background |
| **Surface** | `#12161B` | `#FFFFFF` | Cards & sheets |
| **Raised Surface** | `#1A1F26` | `#F0EDE8` | Elevated buttons & inputs |
| **Saffron (Primary)** | `#FFB020` | `#E09000` | Warm midnight canteen glow, active tabs |
| **Safe (Mint)** | `#3DDC97` | `#25B078` | On-track budget, serving now indicator |
| **Watch (Amber)** | `#FFC857` | `#D4A020` | Approaching daily limit |
| **Danger (Coral)** | `#FF5D5D` | `#E04040` | Over-pace warning, budget leak |
| **Info (Blue)** | `#6AA9FF` | `#3A7FCC` | Informational badges & tips |

### Typography
- **Display**: [Bricolage Grotesque](https://fonts.google.com/specimen/Bricolage+Grotesque) — Confident, bold titles.
- **Body**: [Manrope](https://fonts.google.com/specimen/Manrope) — Clean, readable body text.
- **Numbers & Monospace**: [JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono) — Tabular numerals (`tabular-nums`) for currency and countdown timers.

---

## 🛠 Tech Stack

- **Framework**: Vite + React 19 + TypeScript (strict)
- **Routing**: React Router 7
- **Styling**: Tailwind CSS + Custom CSS Variables Design Tokens (`tokens.css`)
- **Motion**:
  - `framer-motion`: High-performance spring transitions, bottom sheets, toast notices
  - `gsap` + `ScrollTrigger`: Scrubbed and pinned cinematic scenes on the landing page
  - `lenis`: Smooth momentum scrolling on the landing page (disabled in-app and on `prefers-reduced-motion`)
  - `three`: Lightweight WebGL particle background on hero with static fallback
- **Storage**: Dexie.js (IndexedDB) for local-first zero-latency storage
- **PWA**: `vite-plugin-pwa` with Workbox runtime caching, offline fallbacks, and Web App Manifest
- **Testing**: Vitest for unit tests of pure burn-rate and meal countdown modules

---

## 🚀 Getting Started

### 1. Installation
Clone the repository and install dependencies:
```bash
cd messmate
npm install
```

### 2. Development Server
Start the local development server:
```bash
npm run dev
```
Open `http://localhost:5173` in your browser.

### 3. Unit Tests
Run the test suite verifying burn-rate and meal-countdown pure functions:
```bash
npm test
```
*All 31 test cases pass across timezone edge cases, midnight boundaries, overrides, and budget thresholds.*

### 4. Production Build
Compile and bundle for production:
```bash
npm run build
```
Preview the production build:
```bash
npm run preview
```

---

## 📐 Math & Logic Modules

### 1. Burn-Rate Math (`src/lib/burnRate.ts`)
All financial values are stored as **integer paise** (₹1 = 100 paise) to eliminate floating-point rounding errors.
- **Budget ($B$)**, **Spent ($S$)**, **Cycle Length ($N$ days)**, **Days Elapsed ($d$)**, **Days Left ($L = N - d + 1$)**
- **Remaining**: $R = B - S$
- **Safe Daily**: $\text{safeDaily} = \max(R, 0) / L$
- **Average Daily Spend**: $\text{avgDaily} = S / d$
- **Pace Target**: $\text{paceTarget} = (d / N) \times B$
- **Projected Total**: $\text{projected} = \text{avgDaily} \times N$
- **Run-Out Date**: $\text{today} + \lfloor R / \text{avgDaily} \rfloor$ days (when $\text{avgDaily} > 0$)
- **Zones**:
  - `calm`: $S \le \text{paceTarget}$
  - `watch`: $S \le \text{paceTarget} \times 1.15$
  - `danger`: $S > \text{paceTarget} \times 1.15$ or $R < B \times 0.15$
  - `overspent`: $S > B$

### 2. Meal Countdown Engine (`src/lib/mealCountdown.ts`)
- Pure, timezone-safe calculation using local device time.
- Resolves:
  - `serving`: Current time falls within start & end window.
  - `upcoming`: Next meal later today.
  - `next_day`: Last meal of today has ended; seamlessly looks up to 7 days ahead.
  - `closed`: Handled via date overrides.
  - `skipped`: Handled via one-tap "Skip this meal" toggle.
- Formats countdown as `00h 42m` or `42:10` (seconds appear only in the last 60 minutes).

---

## 📱 PWA & Standalone Installation

### Android (Chrome / Brave / Edge)
1. Open MessMate in Chrome.
2. Tap the **"Add to Home Screen"** or **"Install App"** prompt.
3. The app opens in full-screen standalone mode with native splash color `#0B0D10`.
4. App shortcuts allow launching directly into **Quick Add** (`/add`) or **Mess Menu** (`/app/mess`).

### iOS (Safari)
1. Open MessMate in Safari.
2. Tap the **Share** button (box with upward arrow).
3. Select **"Add to Home Screen"**.
4. Supports safe-area insets (`env(safe-area-inset-top)` and `env(safe-area-inset-bottom)`) for iPhone notch and Dynamic Island.

*Note: In standalone mode, MessMate automatically skips the landing page and opens straight to the Home dashboard.*

---

## ☁️ Optional Supabase Cloud Sync (Off by Default)

MessMate never requires an internet connection or login. For users who want cross-device backup, an optional Supabase sync toggle is provided under Settings.

### Supabase SQL Schema & Row-Level Security (RLS)
To enable cloud sync with your own Supabase project:

```sql
-- 1. Create expenses table
create table public.expenses (
  id uuid primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  amount_paise bigint not null,
  category_id text not null,
  note text,
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint
);

-- 2. Enable Row-Level Security
alter table public.expenses enable row level security;

-- 3. Create RLS policies ensuring users only read & write their own data
create policy "Users can select their own expenses"
  on public.expenses for select
  using (auth.uid() = user_id);

create policy "Users can insert their own expenses"
  on public.expenses for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own expenses"
  on public.expenses for update
  using (auth.uid() = user_id);

create policy "Users can delete their own expenses"
  on public.expenses for delete
  using (auth.uid() = user_id);

-- 4. Categories & Settings tables
create table public.user_settings (
  user_id uuid references auth.users(id) on delete cascade not null,
  key text not null,
  value text not null,
  updated_at bigint not null,
  primary key (user_id, key)
);
alter table public.user_settings enable row level security;
create policy "Users can manage own settings"
  on public.user_settings for all
  using (auth.uid() = user_id);
```

---

## 🚢 Deployment

### Deploy to Vercel
```bash
npm install -g vercel
vercel
```
Or connect your GitHub repository to Vercel with standard Vite framework defaults (`dist` output directory, `npm run build`).

### Deploy to Netlify
Create a `netlify.toml` in the project root:
```toml
[build]
  command = "npm run build"
  publish = "dist"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

---

## 🧪 Acceptance Verification

- [x] **3-tap logging**: Numpad amount + category tap logs in <3 seconds with haptic response.
- [x] **1-tap Quick Chips**: Top presets (Night Canteen, Auto, Chai) log immediately with 5-second Undo toast.
- [x] **Accurate Meal Countdown**: Handles in-meal, between meals, after last meal, midnight rollover, overrides, and skipped meals.
- [x] **Instant Burn-Rate Recalculation**: Gauge fill, safe daily spend, and run-out date update reactively with every log.
- [x] **100% Offline-First**: Dexie IndexedDB stores all data locally; works seamlessly in airplane mode.
- [x] **Award-level Landing Experience**: Pinned Three.js shader, GSAP ScrollTrigger scenes, Lenis smooth scrolling, reduced-motion fallbacks.
- [x] **Bundle Code-Splitting**: Landing page heavy libraries (Three.js/GSAP/Lenis) are isolated in a separate chunk and do not bloat the app runtime.
- [x] **Unit Tests**: 31 comprehensive test cases passing in Vitest.

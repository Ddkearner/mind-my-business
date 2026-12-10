# Mind My Business

Start with your real limits. Filter out where you cannot play. Watch quietly to see what is actually breaking before building or selling a single thing.

Mind My Business is a calm, step-by-step web app that helps you find where you can realistically start a business based on what you already have today—your actual time, tools, reach, and hard limits—and then check whether a real, paid struggle exists on the ground.

Available in **English**, **Hindi (हिंदी)**, and **Hinglish**.

---

## Preview

### Landing
![Mind My Business — Landing](./docs/previews/landing.png)

### Live Sector Filtering (Tap & Bucket)
| Filtering in progress | Filled bucket ready for review |
| :---: | :---: |
| ![Filtering sectors through the tap](./docs/previews/step2-filtering.png) | ![Filled bucket ready for playable arenas](./docs/previews/step2-filled.png) |

---

## How It Works

### Step 1 — Know Your Real Starting Point
A focused 10-question check across 3 short rounds covering:
- What working tools, accounts, space, time, and money you actually have right now
- What work you can finish cleanly on your own and what everyday strengths you have
- How you can realistically deliver, reach people, and where your strict "no" boundaries sit

Everything you write stays on your device in your browser unless you choose to copy it.

### Step 2 — Filter Where You Can Actually Play
Your Step 1 answers are turned into a neutral set of hard limits (separating real limits from soft hesitation) and run one by one across 160 sectors to produce a clean **Playable Arenas Sheet** showing:
- The specific people or businesses you can realistically serve
- How you can actually reach them today
- Who holds the budget and makes the decision

You can copy the full sheet or download it as CSV.

### Step 3 — Check What Is Actually Breaking (Zero Guessing)
Instead of jumping straight to building or pitching, Step 3 walks you through 4 plain, grounded stages:
1. **Pick 1 or 2 places** — Review your exact Step 2 list with zero AI guessing or pre-ranking. Use 3 quick self-checks (*Can you watch quietly?*, *Same person pays?*, *Less crowded?*) and keep the rest on your waiting list.
2. **Watch quietly (zero messaging)** — Spend 30–60 minutes looking at real work, manual patches, and real money or time already being spent before messaging anyone.
3. **Reality check** — Honestly separate places where people are already losing time or money from places that just look messy from the outside. Skip settled places early and switch to the next item on your waiting list.
4. **Confirm with real-life questions** — Only if key details are still unclear, ask 3–4 simple questions about what broke last time and what it actually cost—never pitching and never asking hypothetical *"would you pay?"* questions—then save a clear 7-point summary.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Motion, Lucide Icons
- **Backend:** Node.js, Express
- **AI Providers (server-side only):** Mistral AI (with automatic multi-key and model rotation) and optional Gemini fallback

---

## Getting Started Locally

### Prerequisites
- Node.js 22+
- At least one API key from [Mistral AI](https://console.mistral.ai/) (and/or a Gemini API key as an optional fallback)

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Copy the example environment file:
```bash
cp .env.example .env
```

Open `.env` and add your server-side key(s):
```env
MISTRAL_API_KEYS=your_mistral_key_here
GEMINI_API_KEY=
```

- Multiple Mistral keys can be comma-separated or newline-separated in `MISTRAL_API_KEYS` for automatic rotation.
- Never commit `.env` to Git (it is ignored by `.gitignore`).

### 3. Run in development
```bash
npm run dev
```
The app runs at `http://localhost:3000`.

### 4. Build and run for production
```bash
npm run build
NODE_ENV=production npm start
```

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Express + Vite development server on port 3000 |
| `npm run build` | Build the frontend production bundle into `dist/` |
| `npm start` | Start the production server (`node server.ts`) |
| `npm run lint` | Run TypeScript type checking (`tsc --noEmit`) |

---

## Privacy & Security

- API keys are read strictly from server-side environment variables and are never exposed to the browser.
- User answers, Step 2 results, and Step 3 notes are stored locally in the browser (`localStorage`).

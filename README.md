# Tend

*Every day you tend one small thing, and your brand blooms.*

A tiny iPhone-first PWA that gives Natalie one to three actionable goals per day
for building her wellness brand, lets her tap them complete, and rewards
consistency with a streak garden. No build step, no backend — one static folder.

## Files

| File | Purpose |
|---|---|
| `index.html` | The whole page (renders with JS disabled; goals load with JS) |
| `styles.css` | Design system — two functional colors, Fraunces + Instrument Sans |
| `app.js` | Goals, completions, streak, the garden. All state in `localStorage` |
| `goals.json` | **The only file that ever changes.** See schema below |
| `manifest.webmanifest` / `sw.js` / `icons/` | PWA install + offline shell |

A "day" is a **Mountain Time** (America/Denver) calendar day everywhere in the app.

## The update loop

Goals come from Claude. As Natalie's brand work progresses:

1. Ask Claude (claude.ai) for a fresh `goals.json` following the schema below.
2. Paste it over the existing `goals.json` in this repo.
3. Commit and push. GitHub Pages redeploys automatically.

That's the entire maintenance story. Completed goals are matched by `id` in
`localStorage`, so they **never reappear** after an update — the file can simply
grow. Keep old entries in the file (or remove them; completed ones stay in her
"Tended" history either way as long as their `id`s remain). Bump `version` and
`updated` for your own sanity; the app doesn't require it.

## `goals.json` schema

```json
{
  "version": 2,
  "updated": "2026-06-17",
  "goals": [
    {
      "id": "origin-story-grill",      // stable, unique, kebab-case — completion is keyed on this; never reuse or rename
      "order": 1,                      // ascending; the app shows the next 1–3 uncompleted by order
      "title": "Tell your origin story out loud",
      "detail": "One or two sentences of what to actually do.",
      "promptSeed": "Grill me on my origin story.",  // optional — adds a "Copy prompt for Claude" button
      "pillar": "Story",               // short category shown in the card eyebrow: "01 — Story"
      "estMinutes": 30
    }
  ]
}
```

## Install on Natalie's iPhone

1. Open the site in **Safari**: https://research527.github.io/tend/
2. Tap the **Share** button (the square with the up arrow).
3. Scroll down and tap **Add to Home Screen**.
4. Tap **Add**. "Tend" appears on the home screen and opens full-screen, like an app.

It works offline after the first visit; updated goals appear the next time
it's opened with a connection.

## Notes for future maintainers

- Streak: completing at least one goal on a Mountain Time day keeps it alive;
  a missed day resets it gently (no guilt copy by design). `bestStreak` is kept.
  Streak is *derived* from completion dates, so un-completing a goal the same
  day recomputes correctly.
- `localStorage` keys: `tend.completions` (`{ goalId: "YYYY-MM-DD" }`),
  `tend.bestStreak`.
- The service worker caches the app shell **cache-first** and `goals.json`
  **network-first**. If you change `styles.css`/`app.js`, bump `CACHE` in
  `sw.js` (`tend-v1` → `tend-v2`) so installed phones pick it up.

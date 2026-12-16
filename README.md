# Margin — GenRec, unpacked

An interactive, plain-English guide to **[GenRec](https://arxiv.org/abs/2608.10257)**: how Netflix turns language models into recommendation rankers.

Open the page, change a viewing history, and watch rankings respond. Diagrams, labs, and a searchable glossary walk through architecture, training, context engineering, and the paper’s evidence—without needing an API key or a model.

> **Paper:** Ying Li et al., *GenRec: An LLM-Backed Recommendation Ranker at Netflix* · arXiv:2608.10257v2 · 21 August 2026  
> The PDF ships with this project. This is an independent explainer, not affiliated with Netflix.

---

## Quick start

No dependencies. Node 18+ optional.

```sh
npm run dev
```

Open **http://127.0.0.1:4173**.

Or open `index.html` directly in a modern browser. Fonts, scripts, styles, and the PDF are all local.

```sh
# another port
npm run dev -- --port 4174

# preview from another device on the network
npm run dev -- --host 0.0.0.0
```

---

## What’s inside

Seven chapters, from “why a new ranker?” through results and takeaways—plus six labs you can drive yourself:

| Lab | What you do |
| --- | --- |
| **Live recommendation engine** | Pick a viewing profile, remove titles from history, and step through history → context → LLM → catalog scoring. Play, pause, replay, and change speed. |
| **Scoring bench** | Move preference sliders and watch six catalog items reorder via real (toy) dot products. Trace a single score’s contributions. |
| **Reward-weighted learning** | Adjust example weights and see how they shape a weighted training objective. |
| **Context editor** | Omit noise, compress binges, keep detail—and watch the prompt shrink while the word mosaic updates. |
| **MRR in motion** | Slide the engaged title through a ranked list and see reciprocal rank (and a small mean) update live. |
| **Prefill vs decoding** | Compare one-shot catalog scoring with token-by-token generation on a shared prefill. |

Also included: two-phase training walkthrough, offline vs online evidence tabs, technical notes (toggleable), a knowledge check, and a glossary.

---

## Reading experience

- **Themes:** Dusk (default) and Light—switched in the header, restored before first paint.
- **Motion:** Global pause; animations also respect `prefers-reduced-motion` and pause when offscreen. Step controls stay usable.
- **Comfort:** Text size and “show technical notes” persist in local storage. Nothing leaves the page.

---

## What’s simulated (important)

This site does **not** run GenRec. Viewing histories, embeddings, scores, and timing are teaching analogies.

- The scoring bench uses `score = h · eᵢ` so the math is inspectable. The paper does **not** specify GenRec’s exact scoring function or pooling position.
- Context visuals count **words**, not model tokens.
- Paper numbers stay separate from demos. “40× fewer labels” refers to Phase-2 labeled examples; online lifts are for selected batch-compute surfaces; phase-lift percentages use different baselines and should not be added together.

---

## Project layout

```
index.html          Chapters + core scene markup
app.js              Reading controls, nav, glossary, context editor, evidence UI
experience.js/.css  Animated pipeline, scoring bench, motion
visual-labs.js      Reward-learning + MRR labs
context-lab.js/.css Animated context curation
serving-lab.js/.css Prefill vs decoding
styles.css          Layout, typography, chapters
themes.css          Light / Dusk palettes
assets/             Fonts (OFL), favicon
scripts/build.mjs   Copies a static site into dist/
server.mjs          Tiny local static server
```

`DESIGN_REVIEW.md` documents the critique behind the current iteration.

---

## Build & deploy

```sh
npm run check    # syntax-check the JS
npm run build    # write dist/
npm run preview  # serve dist/ on :4173
```

Upload the contents of `dist/` to any static host. Paths are relative, so GitHub Pages project sites work without path rewrites. You can also serve the repo root as-is.

---

## Fonts

DM Sans and Newsreader are under the SIL Open Font License. Notices live in `assets/fonts/`.

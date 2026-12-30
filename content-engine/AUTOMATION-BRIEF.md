# Nasi Kitchen Journal: daily writer brief

Each day the scheduled task writes **one post** from `content-engine/nasi-content-plan.json` (the 181-day Ubersuggest plan) and commits it to the repo. Netlify runs `npm run build`, and the journal, sitemap and RSS update themselves.

> **One post a day, no catch-up posts (from 11 Dec 2026, Chetan's decision).** Nasi lost almost all of its Google visibility on 2 Dec 2026, and publishing 2–3 posts a day is a likely cause. Write exactly ONE post per run. Do not write extra "catch-up" rows, even if a run prompt says to. Rows marked `skipped – covered by <slug>` or `skipped – low intent` are closed: never write them. Before writing any row, check that no existing post in `content/blog/` already answers the same search (for example "how to save recipes from Instagram" vs `how-to-save-recipes-on-instagram`). If one does, mark the row `skipped – covered by <slug>` and take the next row.

> **Slower schedule and no far-off seasonal posts (from 30 Dec 2026, Chetan's decision).** Nasi is recovering from Google's December 2026 core update, so fewer, stronger posts beat daily volume.
> - Publish only on **Mondays and Thursdays** (Asia/Kolkata date). On any other day, publish nothing: add a line `<date> rest day (Mon/Thu schedule)` to `content-engine/blog-log.md`, commit only that file, and report "skipped: rest day".
> - **Seasonal rows** (`pinned: true`, or any holiday or event topic such as Easter, Lent, St. Patrick's Day, Mother's Day, Thanksgiving, Christmas): write one only if the holiday is **6 weeks away or less**. If it is further off, leave the row `planned` and take the next non-seasonal row. Never write two posts for the same holiday within 14 days of each other.
> - Rows whose status starts with `merged into` are closed, and so are their slugs: on 30 Dec 2026 eight near-duplicate posts were merged into stronger pages with 301 redirects in `public/_redirects`. Never re-create a merged slug or write a new post on the same search as one of the keeper pages (how-to-save-recipes-on-tiktok, recipe-organizer-app-free, recime-review, make-a-family-recipe-book, how-to-meal-prep-for-week, meal-planning-app-free, recipe-app-best). Improve the keeper instead and say so in the report.

## Pick today's post
1. Take the first row with `"status": "planned"`, in date order. If launch slipped, ignore the plan dates and just go in order. Seasonal rows (`pinned: true`) belong 3–4 weeks before their holiday. If that window has passed, skip the row and leave it for next year.
2. After publishing, set that row's `status` to `"published"`.

## File to create
`content/blog/{slug}.md`. The `slug` comes from the plan. Never change a published slug.

```md
---
title: <plan title>
description: <140–155 characters with the primary keyword and a benefit>
date: <YYYY-MM-DD, today>
cluster: <APP | SAVE | PLAN | REF | IDEAS | SEAS | FAM>
cover: <one of: noodles lemak marry salmon paneer shak burrata cookies mango tofu reel1 reel2>
keywords: [<primary>, <secondaries…>]
faq:
  - q: <question from secondary keywords / People Also Ask>
    a: <2–3 sentence answer>
---

<body in Markdown: ## for sections, ### for sub-sections, tables with | pipes |>
```

Posts dated in the future stay hidden until their day, so posts can be queued ahead.

## Writing rules
- Answer the search query in the first 2–3 sentences.
- Use `##` headings phrased as real questions. The table of contents builds from them.
- REF posts must include a quick-reference table. APP posts must include a comparison table.
- Link every slug in the row's `internal_links` as `../{slug}/`, plus 1–2 other relevant posts. Link the home page as `../../`.
- Mention Nasi naturally once, using the row's `nasi_feature`, in a closing section. The page adds its own App Store and Google Play call-out, so there is no need to repeat one.
- Include 3–5 FAQ items in the front matter. They render on the page and as FAQ schema automatically.
- Length: about 2,200 words for pillar posts, 1,800 for APP, 900 for REF and 1,400 for everything else.
- Voice: warm and practical, short sentences, US spelling and units, with metric in brackets for REF posts. No hype words.

## Facts about Nasi (do not contradict)
- **Imports:** TikTok, Instagram Reels and Facebook videos, photo or screenshot scan, PDF (one recipe per PDF), pasted text, or written by hand. Recipe websites are **not** supported. Do not claim them.
- **Features:** meal plan, shopping list (Tote), hands-free cook mode with timers, servings scaling, cookbooks, search.
- **Pricing:** free with 3 imports a week. Nasi Pro is $29.99 a year with a 3-day free trial ($2.50 a month). Do not quote a monthly price.
- **Platforms:** iPhone (App Store) and Android (Google Play). Never call Nasi iPhone-only. In comparison tables, Nasi's platforms are "iPhone, Android". Say "on your phone", not "on your iPhone", unless the post is specifically about iPhone.
- **App Store:** https://apps.apple.com/us/app/nasi-recipe-saver/id6809348987
- **Google Play:** https://play.google.com/store/apps/details?id=com.nasi.app
- **Competitor posts:** check the competitor's current pricing and features on its own site before writing. Never invent numbers.

## Daily run checklist
1. Pick the row and run a quick SERP check on the primary keyword.
2. Write `content/blog/{slug}.md`.
2b. **Link to the new post from older posts (required every run).** For every new post written today, catch-up posts included, pick 2 or 3 older posts in `content/blog/` on closely related topics (same cluster first) that do not already link to the new slug. In each, add one natural sentence, or extend an existing one, with a descriptive link `[words that describe the new post](../{new-slug}/)` in the body where it genuinely helps the reader (not in the front matter or FAQ). Do not change their title, date, description, cover or any other front matter, and do not rewrite other text. Commit these edits with the new post and list the edited posts in the run report.
2c. Run `npm run build` locally to catch errors, and confirm each edited older post builds and contains the new link.
3. Set the row's `status` to `"published"` in the plan JSON.
4. Commit both files and push. Netlify deploys.

## Topics that touch unsupported sources
- Nasi cannot import YouTube, Pinterest or recipe website/blog links. For posts about Pinterest pins or long recipe blogs, the honest Nasi route is: screenshot the recipe and scan it, or copy the recipe text and paste it into Nasi. Never say Nasi opens or reads the link.

## Free tools on the site (link to them)
- Kitchen converter: `../../tools/kitchen-converter/` (cups, tbsp, tsp, fl oz, ml, grams, ounces; ingredient-aware grams to cups).
- Exact-amount pages: `../../tools/convert/<slug>/`, e.g. `8-cups-to-ounces`, `1-2-cup-to-ounces`, `100-grams-to-cups`, `tablespoons-in-1-1-2-cups`. Full list in `scripts/build-tools.mjs`.
- Turkey calculator: `../../tools/turkey-calculator/`.
- Substitute finder: `../../tools/substitute-finder/`, plus one page per ingredient at `../../tools/substitute/<id>/` (ids in `scripts/tools/subs.js`, e.g. `heavy-cream`, `eggs`, `buttermilk`).
- Recipe scaler: `../../tools/recipe-scaler/`. Link it from meal-prep, batch-cooking and serving-size posts.
- Plan rows with status `covered-by-tool` are handled by a tool page. Never write them; treat them like `published`.
- In any REF (conversion, substitution), meal-planning or Thanksgiving/turkey post, link the matching tool once in the body. When a post mentions swapping an ingredient that has a substitute page, link that page. The site also adds a tool card automatically to REF and Thanksgiving posts.
- Do not write blog posts that target an exact-amount keyword already covered by a `/tools/convert/` page; link to that page instead.

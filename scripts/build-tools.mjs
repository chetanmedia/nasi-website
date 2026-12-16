/* Builds the free tools into dist/tools: the kitchen converter, one page per popular
 * exact amount ("8 cups to ounces"), the turkey calculator and a hub page.
 * Runs after build-blog.mjs and appends its URLs to the sitemap. */
import fs from 'node:fs'
import path from 'node:path'
import { head, nav, appCard, foot, esc, SITE, CFG } from './chrome.mjs'
import { SUBS, SUB, CATS, swapParts, baseLabel, FIT, TAGS, titleKw } from './tools/subs.js'
import { UNITS, VOL_UNITS, WT_UNITS, INGREDIENTS, ING, convert, fmt, niceFraction, asciiFraction, measureText, toMl, ROAST, sidesFor } from './tools/core.js'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const OUT = path.join(ROOT, 'dist/tools')
const urls = []
const write = (rel, html, { sitemap = true } = {}) => {
  const dir = path.join(OUT, rel)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'index.html'), html)
  if (sitemap) urls.push(`${SITE}/tools/${rel ? rel + '/' : ''}`)
}
/* The ~120 single-amount converter pages are noindexed and left out of the sitemap (11 Dec 2026,
 * approved by Chetan): they drew impressions but ~0.03% CTR and no app taps, and the site lost
 * Google visibility on 2 Dec. They stay live for visitors; links on them are still followed. */
const CONVERT_ROBOTS = 'noindex, follow'
const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`
const faqLd = (faq) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) })
const crumbLd = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: u })) })
const appLd = (name, url, desc) => ({ '@context': 'https://schema.org', '@type': 'WebApplication', name, url, description: desc, applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, publisher: { '@type': 'Organization', name: 'Nasi' } })
const faqHtml = (faq) => `<section class="faq tfaq rv" id="faq"><h2>Questions people ask</h2>${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>`
const uName = (u, n) => (Math.abs(n - 1) < 1e-9 ? UNITS[u].one : UNITS[u].many)
const pretty = (n) => { const f = niceFraction(n, 1e-6); return f ? f.text : fmt(n) }
const slugAmt = (n) => asciiFraction(n).replace(/[ /]/g, '-')

/* ---------- converter widget markup (hydrated by converter.js) ---------- */
const FRACTIONS = [['¼', '1/4'], ['⅓', '1/3'], ['½', '1/2'], ['⅔', '2/3'], ['¾', '3/4'], ['1', '1'], ['1½', '1 1/2'], ['2', '2'], ['4', '4']]
const unitChips = () => `<div class="scroll"><div class="chips">
  <span class="pill"></span>
  ${VOL_UNITS.map((u) => `<button data-v="${u}">${UNITS[u].short}</button>`).join('')}
  <span class="sep"></span>
  ${WT_UNITS.map((u) => `<button data-v="${u}" class="wt">${UNITS[u].short}${u === 'oz' ? ' <small>wt</small>' : ''}</button>`).join('')}
</div></div>`
function widget({ a = 1, from = 'cup', to = 'tbsp', ing = 'water', main = false, home = '' }) {
  const out = convert(a, from, to, ing)
  const crosses = UNITS[from].kind !== UNITS[to].kind
  return `<section class="cv-app" data-a="${a}" data-from="${from}" data-to="${to}" data-ing="${ing}"${main ? ' data-main' : ''}${home ? ` data-home="${home}"` : ''}>
  <div class="cv-in">
    <div class="cv-row"><span class="lbl">Amount</span><span class="hint">Try 1 1/2 or 3/4. Use ↑ ↓ to nudge.</span></div>
    <div class="cv-amt">
      <button class="cv-step" data-d="-1" aria-label="Less">−</button>
      <input class="cv-num" inputmode="decimal" autocomplete="off" spellcheck="false" value="${asciiFraction(a)}" aria-label="Amount">
      <button class="cv-step" data-d="1" aria-label="More">+</button>
    </div>
    <div class="cv-fr">${FRACTIONS.map(([l, v]) => `<button data-v="${v}">${l}</button>`).join('')}</div>
    <div class="cv-row"><span class="lbl">From</span></div>
    <div class="cv-units" data-role="from">${unitChips()}</div>
    <div class="cv-ings"><div class="cv-row"><span class="lbl">Ingredient</span><span class="hint">Matters when you go between cups and grams</span></div>
      <div class="scroll"><div class="chips"><span class="pill"></span>${INGREDIENTS.map((i) => `<button data-v="${i.id}"><i>${i.e}</i>${esc(i.name)}</button>`).join('')}</div></div></div>
  </div>
  <div class="cv-out">
    <p class="cv-eq"><span class="cv-from-txt">${pretty(a)} ${uName(from, a)}${crosses ? ` of ${ING[ing].name.toLowerCase()}` : ''}</span> equals</p>
    <div class="cv-big"><b class="cv-res">${fmt(out)}</b> <span class="cv-res-u">${uName(to, out)}</span></div>
    <div class="cv-badge"></div>
    <div class="cv-units" data-role="to"><div class="cv-row"><span class="lbl">To</span></div>${unitChips()}</div>
    <div class="cv-vis"><span class="cv-jugcap"></span><div class="cv-measure"><b></b><div class="cv-scoops"></div></div></div>
    <div class="cv-actions">
      <button class="cv-swap" aria-label="Swap units"><svg viewBox="0 0 24 24"><path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Swap</span></button>
      <button class="cv-copy"><svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" fill="none" stroke="currentColor" stroke-width="2"/></svg><span>Copy</span></button>
      <button class="cv-share"><svg viewBox="0 0 24 24"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Share</span></button>
    </div>
  </div>
  <div class="cv-all"><p class="lbl">Everything at once <span class="hint">Tap one to make it your answer</span></p><div class="grid">
    ${[...VOL_UNITS, ...WT_UNITS].map((u) => `<button data-u="${u}" class="${UNITS[u].kind}"><b>${fmt(convert(a, from, u, ing))}</b><span>${UNITS[u].many}</span></button>`).join('')}
  </div></div>
  ${main ? '<div class="cv-recent" hidden><p class="lbl">Your recent conversions <button class="clear">Clear</button></p><div class="list"></div></div>' : ''}
</section>`
}

/* ---------- exact-amount pages ---------- */
const CUPS_OZ = [1 / 8, 1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 8]
const TBSP_IN = [1 / 8, 2 / 3, 3 / 4, 1.5, 2]
const GRAMS = [10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 110, 113, 120, 125, 130, 140, 150, 160, 170, 175, 180, 200, 220, 225, 240, 250, 270, 300, 340, 350, 375, 400, 450, 500, 600, 700, 750, 800]
const G_TABLE = ['flour', 'bread-flour', 'almond-flour', 'sugar', 'brown-sugar', 'powdered-sugar', 'butter', 'water', 'milk', 'oil', 'oats', 'rice', 'cocoa', 'choc-chips', 'cheese']
const pages = []
for (const c of CUPS_OZ) {
  const word = c <= 1 ? 'Cup' : 'Cups'
  const t = asciiFraction(c)
  pages.push({ kind: 'cups-oz', a: c, slug: `${slugAmt(c)}-${c <= 1 ? 'cup' : 'cups'}-to-ounces`, title: `${t} ${word} to Ounces`, h1: `How Many Ounces Is ${t} ${word}?`, seo: `How Many Ounces Is ${t} ${word}? Liquid and Dry Chart`, short: `${t} ${word.toLowerCase()} → oz`, from: 'cup', to: 'floz' })
}
for (const c of TBSP_IN) {
  const t = asciiFraction(c)
  pages.push({ kind: 'tbsp-in', a: c, slug: `tablespoons-in-${slugAmt(c)}-${c <= 1 ? 'cup' : 'cups'}`, title: `How Many Tablespoons in ${t} ${c <= 1 ? 'Cup' : 'Cups'}?`, seo: `How Many Tablespoons in ${t} ${c <= 1 ? 'Cup' : 'Cups'}? Quick Answer + Chart`, short: `Tbsp in ${t} cup${c > 1 ? 's' : ''}`, from: 'cup', to: 'tbsp' })
}
for (const g of GRAMS) pages.push({ kind: 'g-cups', a: g, slug: `${g}-grams-to-cups`, title: `${g} Grams to Cups`, seo: `${g} Grams to Cups: Flour, Sugar, Butter and More`, short: `${g} g → cups`, from: 'g', to: 'cup', ing: 'flour' })

function nearby(p) {
  const same = pages.filter((x) => x.kind === p.kind && x.slug !== p.slug)
  const i = pages.filter((x) => x.kind === p.kind).findIndex((x) => x.slug === p.slug)
  const around = same.slice(Math.max(0, i - 4), Math.max(0, i - 4) + 8)
  const other = pages.filter((x) => x.kind !== p.kind).filter((_, k) => k % 7 === 0).slice(0, 4)
  return [...around, ...other]
}

function amountPage(p) {
  const up = '../../../'
  const url = `${SITE}/tools/convert/${p.slug}/`
  let answer, sub, body, faq, desc
  if (p.kind === 'cups-oz') {
    const oz = convert(p.a, 'cup', 'floz'), tb = convert(p.a, 'cup', 'tbsp'), ml = convert(p.a, 'cup', 'ml')
    const t = asciiFraction(p.a), cw = p.a <= 1 ? 'cup' : 'cups'
    answer = `${pretty(p.a)} ${cw} = <em>${fmt(oz)} fl oz</em>`
    sub = `That’s ${fmt(tb)} tablespoons or about ${fmt(ml)} ml. One US cup holds 8 fluid ounces, so multiply cups by 8.`
    desc = `${t} ${cw} equals ${fmt(oz)} fluid ounces (${fmt(tb)} tablespoons, ${fmt(ml)} ml). See the dry weight for flour, sugar and butter, plus a live converter.`
    body = `<h2>How many ounces are in ${t} ${cw}?</h2>
<p>${t} ${cw} is <strong>${fmt(oz)} fluid ounces</strong>. A US cup is 8 fluid ounces, so ${t} × 8 = ${fmt(oz)}. Fluid ounces measure <em>volume</em>, which is what you want for water, milk, broth and other liquids.</p>
<p>To measure it, use ${measureText(ml)}.</p>
<h2>What does ${t} ${cw} weigh in ounces?</h2>
<p>Dry ingredients are different. Weight ounces depend on what’s in the cup, because a cup of flour is much lighter than a cup of honey. Here is ${t} ${cw} by weight:</p>
<div class="tbl"><table><thead><tr><th>Ingredient</th><th>${t} ${cw} weighs</th><th>In grams</th></tr></thead><tbody>
${['flour', 'sugar', 'brown-sugar', 'butter', 'water', 'milk', 'honey', 'oats', 'rice', 'choc-chips'].map((i) => `<tr><td>${ING[i].e} ${ING[i].name}</td><td>${fmt(convert(p.a, 'cup', 'oz', i))} oz</td><td>${fmt(convert(p.a, 'cup', 'g', i))} g</td></tr>`).join('')}
</tbody></table></div>
<h2>Cups to ounces chart</h2>
<div class="tbl"><table><thead><tr><th>Cups</th><th>Fluid ounces</th><th>Tablespoons</th><th>Milliliters</th></tr></thead><tbody>
${CUPS_OZ.map((c) => `<tr${c === p.a ? ' class="hl"' : ''}><td>${pretty(c)} ${c <= 1 ? 'cup' : 'cups'}</td><td>${fmt(c * 8)} fl oz</td><td>${fmt(c * 16)} tbsp</td><td>${fmt(convert(c, 'cup', 'ml'))} ml</td></tr>`).join('')}
</tbody></table></div>`
    faq = [
      [`How many ounces in ${t} ${cw}?`, `${t} ${cw} equals ${fmt(oz)} US fluid ounces. Multiply the number of cups by 8 to get fluid ounces.`],
      [`Is ${t} ${cw} ${fmt(oz)} ounces dry or liquid?`, `${fmt(oz)} ounces is the liquid (fluid ounce) measure. Dry ingredients are measured by weight, so ${t} ${cw} of flour weighs about ${fmt(convert(p.a, 'cup', 'oz', 'flour'))} oz, while the same volume of sugar weighs about ${fmt(convert(p.a, 'cup', 'oz', 'sugar'))} oz.`],
      [`How many tablespoons are in ${t} ${cw}?`, `There are ${fmt(tb)} tablespoons in ${t} ${cw}, because one cup holds 16 tablespoons.`]
    ]
  } else if (p.kind === 'tbsp-in') {
    const tb = convert(p.a, 'cup', 'tbsp'), tsp = convert(p.a, 'cup', 'tsp'), ml = convert(p.a, 'cup', 'ml')
    const t = asciiFraction(p.a), cw = p.a <= 1 ? 'cup' : 'cups'
    const nf = niceFraction(tb)
    answer = `${pretty(p.a)} ${cw} = <em>${nf ? nf.text : fmt(tb)} tbsp</em>`
    sub = `That’s ${fmt(tsp)} teaspoons, ${fmt(p.a * 8)} fl oz or about ${fmt(ml)} ml. One cup holds 16 tablespoons.`
    desc = `There are ${fmt(tb)} tablespoons in ${t} ${cw} (${fmt(tsp)} teaspoons). Get the fastest way to measure it, a full chart and a live converter.`
    body = `<h2>How many tablespoons are in ${t} ${cw}?</h2>
<p>There are <strong>${fmt(tb)} tablespoons</strong> in ${t} ${cw}. A cup holds 16 tablespoons, so ${t} × 16 = ${fmt(tb)}.${tb % 1 ? ` The leftover ${pretty(tb % 1)} tablespoon is ${fmt((tb % 1) * 3)} teaspoon${Math.abs((tb % 1) * 3 - 1) < 1e-9 ? '' : 's'}.` : ''}</p>
<p>Fastest way to measure it: ${measureText(ml)}.</p>
<h2>Tablespoons in a cup chart</h2>
<div class="tbl"><table><thead><tr><th>Cups</th><th>Tablespoons</th><th>Teaspoons</th><th>Fluid ounces</th></tr></thead><tbody>
${[1 / 16, 1 / 8, 1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4, 1, 1.5, 2, 3, 4].map((c) => `<tr${c === p.a ? ' class="hl"' : ''}><td>${pretty(c)} cup${c > 1 ? 's' : ''}</td><td>${pretty(c * 16)} tbsp</td><td>${fmt(c * 48)} tsp</td><td>${fmt(c * 8)} fl oz</td></tr>`).join('')}
</tbody></table></div>`
    faq = [
      [`How many tablespoons in ${t} ${cw}?`, `${t} ${cw} equals ${fmt(tb)} tablespoons. One US cup holds 16 tablespoons.`],
      [`How many teaspoons in ${t} ${cw}?`, `${t} ${cw} equals ${fmt(tsp)} teaspoons, because one tablespoon is 3 teaspoons and one cup is 48 teaspoons.`],
      [`What is the easiest way to measure ${t} ${cw}?`, `Use ${measureText(ml)}. Level each scoop with a straight edge for dry ingredients.`]
    ]
  } else {
    const g = p.a
    const rows = G_TABLE.map((i) => { const c = convert(g, 'g', 'cup', i); const nf = niceFraction(c, 0.04); return { i, c, nf, how: measureText(toMl(g, 'g', i)) } })
    const fl = rows.find((r) => r.i === 'flour'), su = rows.find((r) => r.i === 'sugar'), wa = rows.find((r) => r.i === 'water')
    answer = `${g} g flour ≈ <em>${fl.nf ? fl.nf.text : fmt(fl.c)} cup</em>`
    sub = `${g} grams depends on the ingredient: about ${fmt(su.c)} cup of sugar, ${fmt(wa.c)} cup of water, ${fmt(fl.c)} cup of flour.`
    desc = `${g} grams to cups for flour (${fmt(fl.c)} cup), sugar (${fmt(su.c)} cup), butter, water and more, with the exact measuring cups to use.`
    body = `<h2>How many cups is ${g} grams?</h2>
<p>It depends on what you’re measuring, because grams are weight and cups are volume. <strong>${g} grams of all-purpose flour is about ${fmt(fl.c)} cup</strong>, while ${g} grams of granulated sugar is about ${fmt(su.c)} cup and ${g} grams of water is about ${fmt(wa.c)} cup. Pick your ingredient in the converter above for an exact answer.</p>
<div class="tbl"><table><thead><tr><th>Ingredient</th><th>${g} grams in cups</th><th>Measure it with</th></tr></thead><tbody>
${rows.map((r) => `<tr><td>${ING[r.i].e} ${ING[r.i].name}</td><td>${fmt(r.c)} cup${r.nf ? ` <small>(${r.nf.text})</small>` : ''}</td><td>${r.how}</td></tr>`).join('')}
</tbody></table></div>
<h2>Why do grams to cups change by ingredient?</h2>
<p>A cup is a fixed volume, but ingredients pack differently. Flour is light and airy, sugar crystals are dense and honey is heavier still. That’s why bakers prefer a scale: ${g} grams is always ${g} grams, but a cup can vary by 10% or more depending on how you scoop. If you’re using cups, spoon flour into the cup and level it off instead of scooping straight from the bag.</p>
<p class="src">Weights per cup follow King Arthur Baking’s ingredient weight chart.</p>`
    faq = [
      [`How many cups is ${g} grams of flour?`, `${g} grams of all-purpose flour is about ${fmt(fl.c)} cup, using 120 grams per cup. Spoon the flour into the cup and level it for the most accurate result.`],
      [`How many cups is ${g} grams of sugar?`, `${g} grams of granulated sugar is about ${fmt(su.c)} cup, using 198 grams per cup.`],
      [`How many cups is ${g} grams of water?`, `${g} grams of water is about ${fmt(wa.c)} cup, since one cup of water weighs about 237 grams.`]
    ]
  }
  const rel = nearby(p)
  return head({ title: `${p.seo || p.title} · Nasi`, description: desc, url, image: `${SITE}/og.jpg`, up, css: ['tools/tools.css'], type: 'website', robots: CONVERT_ROBOTS, extra: ld(faqLd(faq)) + ld(crumbLd([['Home', SITE + '/'], ['Tools', SITE + '/tools/'], ['Kitchen converter', SITE + '/tools/kitchen-converter/'], [p.title, url]])) }) + nav(up, 'tools') + `
<main class="wrap tool">
  <header class="thead small">
    <p class="crumbs"><a href="${up}tools/">Tools</a> <span>/</span> <a href="${up}tools/kitchen-converter/">Kitchen converter</a></p>
    <h1>${esc(p.h1 || p.title)}</h1>
    <p class="answer">${answer}</p>
    <p class="sub">${sub}</p>
  </header>
  ${widget({ a: p.a, from: p.from, to: p.to, ing: p.ing || 'water', home: '/tools/kitchen-converter/' })}
  <div class="tbody">
    <article class="prose rv">${body}</article>
    <aside class="tside">${appCard(up)}</aside>
  </div>
  ${faqHtml(faq)}
  <section class="more rv"><h2>More conversions</h2><div class="links">${rel.map((r) => `<a href="${up}tools/convert/${r.slug}/">${esc(r.short)}</a>`).join('')}<a class="all" href="${up}tools/kitchen-converter/">Open the full converter →</a></div></section>
</main>` + foot(up, ['tools/converter.js'])
}

/* ---------- main converter page ---------- */
function converterPage() {
  const up = '../../'
  const url = `${SITE}/tools/kitchen-converter/`
  const faq = [
    ['How many tablespoons are in a cup?', 'There are 16 tablespoons in one US cup, 8 in half a cup and 4 in a quarter cup. One tablespoon is 3 teaspoons.'],
    ['Are fluid ounces the same as ounces?', 'No. Fluid ounces measure volume and ounces measure weight. One cup is always 8 fluid ounces, but a cup of flour weighs about 4.2 ounces while a cup of water weighs about 8.3 ounces.'],
    ['Why does grams to cups depend on the ingredient?', 'Grams measure weight and cups measure volume. A cup of all-purpose flour weighs about 120 grams, a cup of sugar about 198 grams and a cup of honey about 336 grams, so pick the ingredient for an accurate answer.'],
    ['How many ml is a US cup?', 'One US cup is about 236.6 ml. Recipes often round it to 240 ml. A metric cup used in Australia and elsewhere is 250 ml.'],
    ['How do I measure flour accurately with cups?', 'Spoon the flour into the cup until it mounds, then level it with the back of a knife. Scooping straight from the bag packs the flour and can add 20% or more.']
  ]
  const desc = 'Free kitchen converter: cups, tablespoons, teaspoons, fluid ounces, ml, grams and ounces, with ingredient-aware grams to cups and the exact measuring cups to use.'
  const popular = pages.filter((p) => ['8-cups-to-ounces', '4-cups-to-ounces', '1-2-cup-to-ounces', '6-cups-to-ounces', '3-4-cup-to-ounces', '1-3-cup-to-ounces', '100-grams-to-cups', '200-grams-to-cups', '150-grams-to-cups', '250-grams-to-cups', 'tablespoons-in-1-1-2-cups', 'tablespoons-in-3-4-cup'].includes(p.slug))
  return head({ title: 'Kitchen Converter: Cups, Tablespoons, Ounces, Grams · Nasi', description: desc, url, image: `${SITE}/og.jpg`, up, css: ['tools/tools.css'], type: 'website', extra: ld(appLd('Nasi Kitchen Converter', url, desc)) + ld(faqLd(faq)) + ld(crumbLd([['Home', SITE + '/'], ['Tools', SITE + '/tools/'], ['Kitchen converter', url]])) }) + nav(up, 'tools') + `
<main class="wrap tool">
  <header class="thead">
    <p class="eyebrow">Free kitchen tool</p>
    <h1>Kitchen <em>converter</em></h1>
    <p class="sub">Type an amount once and see it in every unit. Switch the ingredient for grams, and get the exact cups and spoons to grab from the drawer.</p>
  </header>
  ${widget({ a: 1, from: 'cup', to: 'tbsp', ing: 'water', main: true })}
  <section class="pop rv"><h2>Popular conversions</h2><div class="links">${popular.map((r) => `<a href="${up}tools/convert/${r.slug}/">${esc(r.short)}</a>`).join('')}</div></section>
  <div class="tbody">
    <article class="prose rv">
<h2>How do kitchen conversions work?</h2>
<p>US recipes measure by <strong>volume</strong> (cups, tablespoons, teaspoons, fluid ounces), while most of the world uses <strong>weight</strong> (grams). Volume to volume is simple math. Volume to weight needs one more thing: the ingredient. A cup of flour and a cup of sugar take up the same space but weigh very different amounts.</p>
<h2>Cooking measurement cheat sheet</h2>
<div class="tbl"><table><thead><tr><th>Amount</th><th>Tablespoons</th><th>Teaspoons</th><th>Fluid ounces</th><th>Milliliters</th></tr></thead><tbody>
${[1, 3 / 4, 2 / 3, 1 / 2, 1 / 3, 1 / 4, 1 / 8].map((c) => `<tr><td>${pretty(c)} cup</td><td>${pretty(c * 16)} tbsp</td><td>${fmt(c * 48)} tsp</td><td>${fmt(c * 8)} fl oz</td><td>${fmt(convert(c, 'cup', 'ml'))} ml</td></tr>`).join('')}
<tr><td>1 tablespoon</td><td>1 tbsp</td><td>3 tsp</td><td>½ fl oz</td><td>${fmt(UNITS.tbsp.base)} ml</td></tr>
<tr><td>1 teaspoon</td><td>⅓ tbsp</td><td>1 tsp</td><td>⅙ fl oz</td><td>${fmt(UNITS.tsp.base)} ml</td></tr>
</tbody></table></div>
<h2>How much does a cup weigh?</h2>
<p>Grams in one level US cup for common ingredients. Use these when a recipe gives cups and you’d rather weigh.</p>
<div class="tbl"><table><thead><tr><th>Ingredient</th><th>1 cup</th><th>½ cup</th><th>1 tbsp</th></tr></thead><tbody>
${INGREDIENTS.map((i) => `<tr><td>${i.e} ${i.name}</td><td>${fmt(i.g)} g</td><td>${fmt(i.g / 2)} g</td><td>${fmt(i.g / 16)} g</td></tr>`).join('')}
</tbody></table></div>
<p class="src">Ingredient weights follow King Arthur Baking’s ingredient weight chart. US customary units throughout.</p>
    </article>
    <aside class="tside">${appCard(up)}</aside>
  </div>
  ${faqHtml(faq)}
</main>` + foot(up, ['tools/converter.js'])
}

/* ---------- turkey calculator ---------- */
function turkeyPage() {
  const up = '../../'
  const url = `${SITE}/tools/turkey-calculator/`
  const desc = 'Free Thanksgiving turkey calculator: how big a turkey to buy for your guests, when to start thawing, how long to roast at 325°F, plus a timeline and side dish amounts.'
  const faq = [
    ['How much turkey do I need per person?', 'Plan about 1 pound of whole turkey per person, or 1½ pounds if you want leftovers. For a bone-in turkey breast, plan about ¾ pound per person.'],
    ['How long does a turkey take to thaw in the fridge?', 'Allow about 24 hours for every 4 to 5 pounds in a refrigerator at 40°F or below. A 16-pound turkey needs about 4 days, so it should go in the fridge the Sunday before Thanksgiving.'],
    ['Can I thaw a turkey in cold water?', 'Yes. Keep it in its wrapping, submerge it in cold tap water and change the water every 30 minutes. Allow about 30 minutes per pound, then cook it right away.'],
    ['How long do I roast a turkey at 325°F?', 'An unstuffed 12 to 14 pound turkey takes about 3 to 3¾ hours at 325°F. Times are a guide: the turkey is done when a thermometer reads 165°F in the thickest part of the breast, the innermost thigh and the wing.'],
    ['How long should a turkey rest before carving?', 'Let it rest at least 20 minutes, loosely covered with foil. Resting lets the juices settle and makes carving easier.']
  ]
  const thawRows = [['4 to 12', '1 to 3 days', '2 to 6 hours'], ['12 to 16', '3 to 4 days', '6 to 8 hours'], ['16 to 20', '4 to 5 days', '8 to 10 hours'], ['20 to 24', '5 to 6 days', '10 to 12 hours']].map(([w, f, c]) => `<tr><td>${w} lb</td><td>${f}</td><td>${c}</td></tr>`).join('')
  const roastRows = ROAST.unstuffed.slice(1).map((r, i) => { const s = ROAST.stuffed[i + 1]; const h = (x) => { const w = Math.floor(x), f = x - w; return `${w}${f === 0.25 ? '¼' : f === 0.5 ? '½' : f === 0.75 ? '¾' : ''}` }; return `<tr><td>${r[0]} to ${r[1]} lb</td><td>${h(r[2])} to ${h(r[3])} hours</td><td>${h(s[2])} to ${h(s[3])} hours</td></tr>` }).join('')
  return head({ title: 'Turkey Calculator: Size, Thaw Time and Roast Time · Nasi', description: desc, url, image: `${SITE}/og.jpg`, up, css: ['tools/tools.css'], type: 'website', extra: ld(appLd('Nasi Turkey Calculator', url, desc)) + ld(faqLd(faq)) + ld(crumbLd([['Home', SITE + '/'], ['Tools', SITE + '/tools/'], ['Turkey calculator', url]])) }) + nav(up, 'tools') + `
<main class="wrap tool turkey">
  <header class="thead">
    <p class="eyebrow">Free Thanksgiving tool</p>
    <h1>Turkey <em>calculator</em></h1>
    <p class="sub">Tell us who’s coming. We’ll tell you what size turkey to buy, when it has to go in the fridge, when it goes in the oven and what to cook alongside it.</p>
  </header>
  <section class="tk-app">
    <div class="tk-in">
      <div class="tk-guests">
        <span class="lbl">Guests</span>
        <div class="tk-count"><button class="tk-step" data-d="-1" aria-label="Fewer guests">−</button><output class="tk-n">10</output><button class="tk-step" data-d="1" aria-label="More guests">+</button></div>
        <input class="tk-range" type="range" min="2" max="40" value="10" aria-label="Guests">
        <div class="tk-plates" aria-hidden="true"></div>
      </div>
      <div class="tk-opt" data-k="leftovers"><span class="lbl">Appetite</span><div class="seg"><span class="pill"></span><button data-v="0" class="on">Just dinner</button><button data-v="1">Plenty of leftovers</button></div></div>
      <div class="tk-opt" data-k="cut"><span class="lbl">Turkey</span><div class="seg"><span class="pill"></span><button data-v="whole" class="on">Whole bird</button><button data-v="breast">Bone-in breast</button></div></div>
      <div class="tk-opt" data-k="frozen"><span class="lbl">Buying it</span><div class="seg"><span class="pill"></span><button data-v="1" class="on">Frozen</button><button data-v="0">Fresh</button></div></div>
      <div class="tk-opt" data-k="stuffed"><span class="lbl">Stuffing</span><div class="seg"><span class="pill"></span><button data-v="0" class="on">In a dish</button><button data-v="1">Inside the bird</button></div></div>
      <div class="tk-when"><label><span class="lbl">Dinner day</span><input type="date" class="tk-date" value="2026-11-26"></label><label><span class="lbl">Dinner time</span><input type="time" class="tk-time" value="16:00" step="900"></label></div>
    </div>
    <div class="tk-out">
      <div class="tk-hero">
        <div class="tk-bird" aria-hidden="true"><svg viewBox="0 0 260 190">
          <defs><radialGradient id="tkb" cx="45%" cy="35%" r="70%"><stop offset="0" stop-color="#F3B562"/><stop offset=".55" stop-color="#C9732E"/><stop offset="1" stop-color="#7A3A12"/></radialGradient>
          <radialGradient id="tkl" cx="40%" cy="30%" r="80%"><stop offset="0" stop-color="#EDA65A"/><stop offset="1" stop-color="#8E4515"/></radialGradient></defs>
          <g class="steam"><path d="M100 40c-8-12 8-18 0-30"/><path d="M130 34c-8-12 8-18 0-30"/><path d="M160 40c-8-12 8-18 0-30"/></g>
          <ellipse cx="130" cy="166" rx="120" ry="20" fill="#EDE6DA"/><ellipse cx="130" cy="162" rx="104" ry="14" fill="#fff" opacity=".9"/>
          <g class="body">
            <path d="M58 150c-14-34 4-82 72-86s92 48 74 86z" fill="url(#tkb)"/>
            <path d="M84 96c18-14 70-16 90 2" stroke="#FFD9A0" stroke-width="5" fill="none" stroke-linecap="round" opacity=".55"/>
            <g class="leg l"><path d="M70 128c-26-6-44 6-40 22 4 14 26 12 40 0z" fill="url(#tkl)"/><path d="M34 140l-12-6" stroke="#fff" stroke-width="7" stroke-linecap="round"/><circle cx="20" cy="133" r="6" fill="#fff"/></g>
            <g class="leg r"><path d="M190 128c26-6 44 6 40 22-4 14-26 12-40 0z" fill="url(#tkl)"/><path d="M226 140l12-6" stroke="#fff" stroke-width="7" stroke-linecap="round"/><circle cx="240" cy="133" r="6" fill="#fff"/></g>
          </g>
          <g class="herbs"><circle cx="70" cy="160" r="6" fill="#5DAA4A"/><circle cx="82" cy="164" r="5" fill="#7CC35F"/><circle cx="186" cy="161" r="6" fill="#5DAA4A"/><circle cx="198" cy="163" r="5" fill="#D9473B"/><circle cx="60" cy="163" r="4" fill="#D9473B"/></g>
        </svg></div>
        <div class="tk-buy"><p class="lbl">Buy</p><p class="tk-w"><b class="tk-lb">10</b><span>lb</span></p><p class="tk-range-txt"></p></div>
      </div>
      <div class="tk-stats">
        <div class="st thaw"><i>🧊</i><b class="v-thaw"></b><span class="s-thaw"></span></div>
        <div class="st roast"><i>🔥</i><b class="v-roast"></b><span>at 325°F, until 165°F inside</span></div>
        <div class="st rest"><i>⏳</i><b>30 min</b><span>rest before carving</span></div>
      </div>
      <div class="tk-tl"><p class="lbl">Your timeline</p><ol class="tl"></ol></div>
      <div class="tk-sides"><p class="lbl">On the side <span class="hint">Rule-of-thumb amounts for your table</span></p><div class="grid"></div></div>
      <div class="cv-actions tk-actions">
        <button class="tk-ics"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 10h18M8 3v4M16 3v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><span>Add to calendar</span></button>
        <button class="tk-share"><svg viewBox="0 0 24 24"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Share plan</span></button>
        <button class="tk-print"><svg viewBox="0 0 24 24"><path d="M7 9V3h10v6M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v7H7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg><span>Print</span></button>
      </div>
    </div>
  </section>
  <div class="tbody">
    <article class="prose rv">
<h2>How big a turkey do I need?</h2>
<p>Plan about <strong>1 pound of whole turkey per person</strong>, or 1½ pounds if you want leftovers for sandwiches. A bone-in turkey breast needs about ¾ pound per person. Much of a whole bird’s weight is bone, which is why the numbers look generous.</p>
<p>Above about 24 pounds, two smaller birds are easier. They thaw faster, cook more evenly and fit in a normal oven side by side.</p>
<h2>How long does a turkey take to thaw?</h2>
<p>Thaw in the fridge, never on the counter. Allow about 24 hours for every 4 to 5 pounds. In a pinch, use cold water: keep the bird wrapped, submerge it and change the water every 30 minutes. Cook a water-thawed turkey right away.</p>
<div class="tbl"><table><thead><tr><th>Turkey weight</th><th>In the fridge</th><th>In cold water</th></tr></thead><tbody>${thawRows}</tbody></table></div>
<h2>How long do I roast a turkey at 325°F?</h2>
<div class="tbl"><table><thead><tr><th>Turkey weight</th><th>Unstuffed</th><th>Stuffed</th></tr></thead><tbody>${roastRows}</tbody></table></div>
<p>Times are a starting point. The turkey is done when a food thermometer reads <strong>165°F</strong> in the thickest part of the breast, the innermost part of the thigh and the wing. If you stuff the bird, the center of the stuffing must reach 165°F too, which is why many cooks bake stuffing in a separate dish.</p>
<p>Planning the rest of the meal? Our guide to <a href="${up}blog/thanksgiving-recipes-menu/">planning a Thanksgiving menu with a cooking timeline</a> covers the sides, desserts and the week-by-week plan.</p>
<p class="src">Per-person amounts, thawing and roasting times follow USDA Food Safety and Inspection Service guidance. Side dish amounts are our rule-of-thumb estimates.</p>
    </article>
    <aside class="tside">${appCard(up)}</aside>
  </div>
  ${faqHtml(faq)}
</main>` + foot(up, ['tools/turkey.js'])
}

/* ---------- substitute finder ---------- */
const POPULAR = ['eggs', 'buttermilk', 'heavy-cream', 'baking-powder', 'brown-sugar', 'sour-cream', 'butter', 'worcestershire-sauce']
const FILTERS = Object.entries(TAGS)
function subWidget(id, main) {
  const s = SUB[id]
  const parts = (w) => swapParts(s, w, s.per[0])
  const byCat = Object.entries(CATS).map(([k, n]) => [n, SUBS.filter((x) => x.cat === k)]).filter(([, a]) => a.length)
  return `<section class="sb-app" data-ing="${id}" data-base="${main ? '../../' : '../../../'}"${main ? ' data-main' : ''}>
  <div class="sb-top">
    <div class="sb-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="m20 20-4-4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>
      <input class="sb-q" type="search" placeholder="What are you out of?" autocomplete="off" aria-label="Search ingredients" role="combobox" aria-expanded="false">
      <ul class="sb-list" role="listbox" hidden></ul></div>
    <div class="sb-pop">${POPULAR.map((p) => `<button data-id="${p}">${SUB[p].e} ${esc(SUB[p].name.replace(/\s*\(.*\)/, ''))}</button>`).join('')}</div>
    ${main ? '<div class="sb-recent" hidden><span class="lbl">Recently looked up</span><div></div></div>' : ''}
  </div>
  <div class="sb-head">
    <span class="sb-emoji">${s.e}</span>
    <div><p class="lbl">Out of</p>
    <div class="sb-amt"><span>I need</span><button data-d="-1" aria-label="Less">−</button><input inputmode="decimal" value="${asciiFraction(s.per[0])}" aria-label="Amount"><button data-d="1" aria-label="More">+</button><span class="sb-unit">${s.unitName ? s.unitName[0] : s.per[1]}</span> <b class="sb-name"${s.unitName ? ' hidden' : ''}>${esc(s.name.toLowerCase().replace(/\s*\(.*\)/, ''))}</b></div>
    <p class="sb-role">${esc(s.role)}</p></div>
  </div>
  <div class="sb-filters"><span class="lbl">I need it to be</span>${FILTERS.map(([t, n]) => `<button data-t="${t}">${n}</button>`).join('')}</div>
  <div class="sb-cards in">${s.swaps.map((w, i) => `<article class="sb-card fit${w.fit}" style="--i:${i}"><header><b>${esc(w.name)}</b><span class="fit"><i></i><i></i><i></i>${FIT[w.fit]}</span></header><ul>${parts(w).map((p) => `<li>${p.fill ? `${esc(p.what)} <em>to make ${p.amt}</em>` : `<em>${p.amt}</em> ${esc(p.what)}`}</li>`).join('')}</ul><p class="how">${esc(w.how)}</p><footer><span class="best">Best for: ${esc(w.best)}</span>${(w.tags || []).map((t) => `<span class="tag">${TAGS[t]}</span>`).join('')}</footer></article>`).join('')}</div>
  <p class="sb-avoid"${s.avoid ? '' : ' hidden'}>${esc(s.avoid || '')}</p>
  <a class="sb-more" href="#" hidden>Full guide for this ingredient →</a>
  <div class="sb-browse"><p class="lbl">Browse all ${SUBS.length} ingredients</p>${byCat.map(([n, a]) => `<div><b>${n}</b>${a.map((x) => `<a href="${main ? '../' : '../../'}substitute/${x.id}/" data-id="${x.id}">${x.e} ${esc(x.name)}</a>`).join('')}</div>`).join('')}</div>
</section>`
}
function finderPage() {
  const up = '../../'
  const url = `${SITE}/tools/substitute-finder/`
  const desc = `Free ingredient substitute finder: ${SUBS.length} ingredients and ${SUBS.reduce((a, s) => a + s.swaps.length, 0)} swaps with exact ratios scaled to your amount, plus vegan, dairy-free, egg-free and gluten-free filters.`
  const faq = [
    ['What can I use instead of eggs in baking?', 'For each egg, use a flax egg (1 tbsp ground flaxseed mixed with 3 tbsp water, rested 5 minutes), 3 tbsp aquafaba or ¼ cup unsweetened applesauce. Swaps work best in recipes with one or two eggs.'],
    ['How do I make buttermilk?', 'Put 1 tablespoon of lemon juice or white vinegar in a measuring cup, add milk to make 1 cup, stir and let it rest 5 to 10 minutes.'],
    ['What is a substitute for heavy cream?', 'For cooking and baking, mix ¾ cup whole milk with ¼ cup melted butter for each cup of heavy cream. It won’t whip; for whipping, chilled full-fat coconut cream works.'],
    ['Can I use baking soda instead of baking powder?', 'Yes, with an acid. Mix ¼ teaspoon baking soda with ½ teaspoon cream of tartar to replace 1 teaspoon of baking powder.']
  ]
  return head({ title: 'Ingredient Substitute Finder: Swaps With Exact Ratios · Nasi', description: desc, url, image: `${SITE}/og.jpg`, up, css: ['tools/tools.css'], type: 'website', extra: ld(appLd('Nasi Substitute Finder', url, desc)) + ld(faqLd(faq)) + ld(crumbLd([['Home', SITE + '/'], ['Tools', SITE + '/tools/'], ['Substitute finder', url]])) }) + nav(up, 'tools') + `
<main class="wrap tool subs">
  <header class="thead"><p class="eyebrow">Free kitchen tool</p><h1>Substitute <em>finder</em></h1><p class="sub">Out of something halfway through a recipe? Find a swap that works, scaled to exactly how much you need.</p></header>
  ${subWidget('eggs', true)}
  <div class="tbody"><article class="prose rv">
<h2>How do ingredient substitutions work?</h2>
<p>A good swap does the same <strong>job</strong> as the original. Eggs bind and lift, buttermilk adds acid, cream adds fat. That’s why each swap above says what it’s best for: a substitute that’s perfect in a soup can fall flat in a cake.</p>
<p>Savory cooking is forgiving, so most swaps work fine in soups, stews and sauces. Baking is chemistry, so stick to the ratios and swap only one ingredient at a time. For a printable overview, see our <a href="${up}blog/ingredient-substitution-chart/">ingredient substitution chart</a>.</p>
  </article><aside class="tside">${appCard(up)}</aside></div>
  ${faqHtml(faq)}
</main>` + foot(up, ['tools/substitute.js'])
}
function subPage(s) {
  const up = '../../../'
  const url = `${SITE}/tools/substitute/${s.id}/`
  const name = s.name.toLowerCase().replace(/\s*\(.*\)/, '')
  const h1 = titleKw(s.kw)
  const top = s.swaps[0]
  const p0 = (w) => swapParts(s, w, s.per[0]).map((p) => p.text).join(' + ')
  const per = baseLabel(s, s.per[0])
  const vegan = s.swaps.filter((w) => (w.tags || []).includes('vegan') || (w.tags || []).includes('dairy-free'))
  const desc = `Out of ${name}? ${s.swaps.length} substitute${s.swaps.length > 1 ? 's' : ''} that work, with exact ratios. Best swap: ${p0(top)} for ${per}.`.slice(0, 158)
  const faq = [
    [`What can I use instead of ${name}?`, `${s.swaps.slice(0, 3).map((w) => `${w.name} (${p0(w)} for ${per})`).join('; ')}.`],
    [`What is the best substitute for ${name}?`, `${top.name}: use ${p0(top)} for every ${per}${s.unitName ? '' : ` of ${name}`}. ${top.how}`]
  ]
  if (vegan.length && !['milk'].includes(s.id)) faq.push([`Is there a dairy-free or vegan substitute for ${name}?`, `Yes. ${vegan.slice(0, 2).map((w) => `${w.name}: ${p0(w)}`).join('. ')}.`])
  if (s.avoid) faq.push([`When shouldn’t I substitute ${name}?`, s.avoid])
  const related = SUBS.filter((x) => x.cat === s.cat && x.id !== s.id).slice(0, 8)
  const relLinks = [...related.map((r) => [`tools/substitute/${r.id}/`, `${r.e} ${titleKw(r.kw)}`]), ['tools/substitute-finder/', '🔁 All substitutes'], ['tools/kitchen-converter/', '🥄 Kitchen converter'], ['tools/recipe-scaler/', '⚖️ Recipe scaler'], ['tools/import/', '🎬 Recipe video importer']]
  return head({ title: `${h1}: ${s.swaps.length > 1 ? `${s.swaps.length} Swaps That Work` : 'The Swap That Works'} · Nasi`, description: desc, url, image: `${SITE}/og.jpg`, up, css: ['tools/tools.css'], type: 'website', extra: ld(faqLd(faq)) + ld(crumbLd([['Home', SITE + '/'], ['Tools', SITE + '/tools/'], ['Substitute finder', SITE + '/tools/substitute-finder/'], [h1, url]])) }) + nav(up, 'tools') + `
<main class="wrap tool subs">
  <header class="thead small"><p class="crumbs"><a href="${up}tools/">Tools</a> <span>/</span> <a href="${up}tools/substitute-finder/">Substitute finder</a></p>
    <h1>${esc(h1)}</h1>
    <p class="answer">${per}${s.unitName ? '' : ' ' + esc(name)} = <em>${esc(p0(top))}</em></p>
    <p class="sub">${esc(top.how)} Change the amount below and every swap rescales.</p></header>
  ${subWidget(s.id, false)}
  <div class="tbody"><article class="prose rv">
<h2>What does ${esc(name)} do in a recipe?</h2>
<p>${esc(s.role)}</p>
<h2>Which ${esc(name)} substitute should I use?</h2>
<div class="tbl"><table><thead><tr><th>Swap</th><th>For ${esc(per)}${s.unitName ? '' : ' ' + esc(name)}, use</th><th>Best for</th></tr></thead><tbody>
${s.swaps.map((w) => `<tr><td>${esc(w.name)}<br><small>${FIT[w.fit]}</small></td><td>${esc(p0(w))}</td><td>${esc(w.best)}</td></tr>`).join('')}
</tbody></table></div>
${s.avoid ? `<p><strong>Good to know:</strong> ${esc(s.avoid)}</p>` : ''}
<p>Keeping a recipe you changed? Save it in <a href="${up}">Nasi</a> and edit the ingredient list so next time you remember what worked.</p>
  </article><aside class="tside">${appCard(up)}</aside></div>
  ${faqHtml(faq)}
  <section class="more rv"><h2>More swaps</h2><div class="links">${relLinks.map(([h, t]) => `<a href="${up}${h}">${esc(t)}</a>`).join('')}</div></section>
</main>` + foot(up, ['tools/substitute.js'])
}

/* ---------- recipe scaler ---------- */
const SAMPLE = `Creamy tomato pasta
12 oz spaghetti
2 tbsp olive oil
3 cloves garlic, minced
1 (28 oz) can crushed tomatoes
1/2 cup heavy cream
1/4 tsp red pepper flakes
1 1/2 tsp salt
1/3 cup grated Parmesan
Fresh basil, to serve`
function scalerPage() {
  const up = '../../'
  const url = `${SITE}/tools/recipe-scaler/`
  const desc = 'Free recipe scaler: paste any ingredient list, choose your servings and every amount rescales into easy kitchen measurements. Double, halve or convert to metric.'
  const faq = [
    ['How do I scale a recipe?', 'Divide the servings you want by the servings the recipe makes to get a scale factor, then multiply every ingredient by it. For a recipe that serves 4 scaled to 6, multiply everything by 1½. This tool does the math and turns awkward results into measurements you can actually scoop.'],
    ['Can I double any recipe?', 'Most savory dishes double well. Baking is trickier: bake extra pans of the original size instead of one deep pan, and check doneness rather than relying on the original time.'],
    ['Should I scale salt and spices exactly?', 'Not always. Strong seasonings don’t always scale evenly in big batches. Add about three quarters of the scaled amount, then taste and adjust.'],
    ['How do I use half an egg?', 'Beat the egg, then measure. One large egg is about 3 tablespoons, so half an egg is about 1½ tablespoons.']
  ]
  const sample = SAMPLE.split('\n').slice(1).join('\n')
  return head({ title: 'Recipe Scaler: Double, Halve or Resize Any Recipe · Nasi', description: desc, url, image: `${SITE}/og.jpg`, up, css: ['tools/tools.css'], type: 'website', extra: ld(appLd('Nasi Recipe Scaler', url, desc)) + ld(faqLd(faq)) + ld(crumbLd([['Home', SITE + '/'], ['Tools', SITE + '/tools/'], ['Recipe scaler', url]])) }) + nav(up, 'tools') + `
<main class="wrap tool scaler">
  <header class="thead"><p class="eyebrow">Free kitchen tool</p><h1>Recipe <em>scaler</em></h1><p class="sub">Paste any ingredient list, pick how many you’re feeding, and every amount resizes into measurements you can actually scoop.</p></header>
  <section class="rs-app" data-base="${up}">
    <div class="rs-in">
      <div class="rs-serv">
        <label class="rs-from-l"><span class="lbl">Recipe makes</span><span class="rs-from-w"><input class="rs-from" inputmode="decimal" value="4" aria-label="Servings the recipe makes"> servings</span></label>
        <div class="rs-want"><span class="lbl">I want</span><div class="rs-count"><button class="rs-step" data-d="-1" aria-label="Fewer">−</button><output class="rs-to">8</output><button class="rs-step" data-d="1" aria-label="More">+</button></div></div>
      </div>
      <div class="rs-mult"><span class="pill"></span>${[[0.5, '½×'], [1, '1×'], [1.5, '1½×'], [2, '2×'], [3, '3×'], [4, '4×']].map(([k, l]) => `<button data-k="${k}">${l}</button>`).join('')}</div>
      <div class="cv-row"><span class="lbl">Ingredients</span><span class="hint">One per line. Paste from anywhere.</span></div>
      <textarea class="rs-text" rows="11" spellcheck="false" aria-label="Ingredient list">${esc(sample)}</textarea>
      <div class="rs-opts"><button class="tog on" data-o="tidy"><i></i>Tidy measurements</button><button class="tog" data-o="metric"><i></i>Metric</button><span></span><button class="rs-sample">Example</button><button class="rs-clear">Clear</button></div>
    </div>
    <div class="rs-out">
      <p class="rs-sum"><b class="rs-k">2×</b><span class="rs-serves">Serves 8</span></p>
      <ol class="rs-list"></ol>
      <div class="rs-tips"></div>
      <div class="cv-actions">
        <button class="rs-copy"><svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" fill="none" stroke="currentColor" stroke-width="2"/></svg><span>Copy list</span></button>
        <button class="rs-share"><svg viewBox="0 0 24 24"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Share</span></button>
        <button class="rs-print"><svg viewBox="0 0 24 24"><path d="M7 9V3h10v6M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v7H7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg><span>Print</span></button>
      </div>
    </div>
  </section>
  <div class="tbody"><article class="prose rv">
<h2>How do you scale a recipe?</h2>
<p>Divide the servings you want by the servings the recipe makes. That’s your <strong>scale factor</strong>. Multiply every ingredient by it. A recipe for 4 scaled to 6 is 6 ÷ 4 = 1½, so 1 cup of stock becomes 1½ cups.</p>
<p>The hard part is the awkward results. Halving ⅓ cup gives you ⅙ cup, which no measuring cup has. This scaler turns those into real scoops, like “2 tbsp + 2 tsp”, and moves you up to bigger units when amounts grow: 24 tablespoons becomes 1½ cups.</p>
<h2>What doesn’t scale perfectly?</h2>
<ul><li><strong>Seasoning:</strong> add about three quarters of the scaled salt and spice, then taste.</li><li><strong>Pans and pots:</strong> a doubled stew needs a bigger pot; a halved cake needs a smaller pan.</li><li><strong>Cooking time:</strong> bigger batches take longer to heat through, so check for doneness.</li><li><strong>Baking:</strong> bake extra pans of the original size instead of one deep pan.</li></ul>
<p>Need to convert a measurement too? Try the <a href="${up}tools/kitchen-converter/">kitchen converter</a>. Missing an ingredient? The <a href="${up}tools/substitute-finder/">substitute finder</a> has a swap.</p>
  </article><aside class="tside">${appCard(up)}</aside></div>
  ${faqHtml(faq)}
</main>` + foot(up, ['tools/scaler.js'])
}

/* ---------- hub ---------- */
function hubPage() {
  const up = '../'
  const url = `${SITE}/tools/`
  const cards = [
    ...(IMPORT_LIVE ? [['import/', '🎬', 'Recipe video importer', 'Paste a TikTok, Instagram or Facebook recipe video. Get the full recipe with amounts, then cook it step by step while each step plays its own clip from the video. ' + (ONE_FREE ? 'One free import, no sign-up.' : 'Free, no sign-up.'), 'feat']] : []),
    ['kitchen-converter/', '🥄', 'Kitchen converter', 'Cups, spoons, fluid ounces, ml and grams, with ingredient-aware weights and the exact scoops to use.', 'conv'],
    ['turkey-calculator/', '🦃', 'Turkey calculator', 'Turkey size for your guests, thaw date, oven times and a full timeline you can add to your calendar.', 'turk'],
    ['substitute-finder/', '🔁', 'Substitute finder', `Out of buttermilk, eggs or cream? ${SUBS.length} ingredients with swaps that work, scaled to your amount.`, 'turk'],
    ['recipe-scaler/', '⚖️', 'Recipe scaler', 'Paste any recipe, pick your servings, and every amount resizes into easy kitchen measurements.', 'conv']
  ]
  return head({ title: 'Free Kitchen Tools · Nasi', description: 'Free kitchen tools from Nasi: import a recipe from a TikTok, Instagram or Facebook video, convert measurements, scale recipes, find substitutes and plan your turkey. No sign-up.', url, image: `${SITE}/og.jpg`, up, css: ['tools/tools.css'], type: 'website' }) + nav(up, 'tools') + `
<main class="wrap tool hub">
  <header class="thead"><p class="eyebrow">Free kitchen tools</p><h1>Little tools for <em>busy kitchens</em></h1><p class="sub">Quick answers while your hands are covered in flour. No sign-up, works great on your phone.</p></header>
  <section class="hubgrid">
    ${cards.map(([h, e, b, p, c]) => `<a class="hcard ${c}" href="${up}tools/${h}">${c === 'feat' ? '<span class="new">New · free</span>' : ''}<i>${e}</i><b>${b}</b><p>${p}</p><em>${c === 'feat' ? 'Try it free →' : 'Open tool →'}</em></a>`).join('')}

  </section>
  <section class="pop rv"><h2>Quick conversions</h2><div class="links">${pages.filter((_, i) => i % 3 === 0).slice(0, 18).map((r) => `<a href="${up}tools/convert/${r.slug}/">${esc(r.short)}</a>`).join('')}</div></section>
  ${appCard(up, 'wide')}
</main>` + foot(up, ['tools/converter.js'])
}


/* ---------- free web import ---------- */
const IMPORT_LIVE = !!CFG.importApi
const ONE_FREE = CFG.importOneFree !== false
function importPage() {
  const up = '../../'
  const url = `${SITE}/tools/import/`
  const desc = `Paste a TikTok, Instagram or Facebook recipe video and cook it step by step, with each step’s clip from the video. ${ONE_FREE ? 'One free import, no' : 'Free, no'} sign-up.`
  const faq = [
    ['Is it really free?', ONE_FREE ? 'Yes. Your first import on this page is free with no sign-up. To keep importing, get the Nasi app on iPhone or Android.' : 'Yes. Imports on this page are free with no sign-up. Get the Nasi app on iPhone or Android to keep your recipes, import straight from the share button and use hands-free cooking.'],
    ['Which links work?', 'One recipe video from TikTok, Instagram (reels and posts) or Facebook (reels and videos). Open the video, tap Share, then Copy link, and paste it here.'],
    ['What do I get?', 'The same recipe page you get in the app: ingredients with amounts, step-by-step instructions, and a cook mode where each step plays its own clip from the creator’s video, with timers.'],
    ['Can I keep the recipe?', 'Yes. Get Nasi from the button under your recipe and it will be waiting in your recipes. You also get a short code in case you need it.'],
    ['Does the creator get credit?', 'Always. Every recipe links back to the original video and shows the creator’s handle.']
  ]
  const data = { api: CFG.importApi || '', turnstile: CFG.turnstileSiteKey || '', appStore: CFG.appStore, playStore: CFG.playStore, oneFree: ONE_FREE }
  const sheetX = '<button class="sh-x" aria-label="Close" data-i="x"></button>'
  return head({ title: 'Free Recipe Video Importer: TikTok, Instagram, Facebook · Nasi', description: desc, url, image: `${SITE}/og.jpg`, up, css: ['tools/tools.css', 'tools/import.css'], type: 'website', robots: IMPORT_LIVE ? '' : 'noindex, nofollow', extra: (IMPORT_LIVE ? ld(appLd('Nasi Recipe Importer', url, desc)) + ld(faqLd(faq)) : '') + '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Nunito:wght@600;700;800;900&display=swap">' }) + nav(up, 'tools') + `
<main class="wrap tool imp" data-cfg="${esc(JSON.stringify(data))}" data-phone="idle">
  <section class="imp-hero">
    <div class="imp-copy">
      <p class="eyebrow">${ONE_FREE ? 'Free · one import · no sign-up' : 'Free · no sign-up'}</p>
      <h1>Paste a recipe reel. <em>Cook it step by step.</em></h1>
      <p class="sub">Drop in a TikTok, Instagram or Facebook link and use the recipe exactly like in the Nasi app. Every step plays its own clip from the video, so you see how it’s done.</p>
      <form class="imp-form" novalidate>
        <label class="sr" for="imp-url">Recipe video link</label>
        <div class="imp-field">
          <span class="imp-ic" data-i="link"></span>
          <input id="imp-url" class="imp-url" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Paste a TikTok, Instagram or Facebook link">
          <button class="imp-go" type="submit"><span>Import</span><i data-i="next"></i></button>
        </div>
        <div class="imp-ts"></div>
        <p class="imp-msg" hidden role="alert"></p>
        <div class="imp-plats"><span><i data-src-icon="TikTok"></i>TikTok</span><span><i data-src-icon="Instagram"></i>Instagram</span><span><i data-src-icon="Facebook"></i>Facebook</span><button type="button" class="imp-sample">See an example first</button></div>
      </form>
      <div class="imp-after" aria-live="polite"></div>
      <ol class="imp-how">
        <li><b>Copy the link</b><span>On the video, tap Share, then Copy link.</span></li>
        <li><b>Paste it here</b><span>Nasi watches the video and writes the recipe.</span></li>
        <li><b>Start cooking</b><span>One step per screen, with that step’s clip and timers.</span></li>
      </ol>
    </div>
    <div class="imp-stage">
      <p class="imp-mockbadge">Preview mode · every link opens a sample recipe</p>
      <div class="ph"><div class="ph-dev"><div class="ph-scr">
        <div class="ph-status"><b>9:41</b><span class="island"></span><span class="sys"><svg viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx=".7"/><rect x="5" y="5.5" width="3" height="6.5" rx=".7"/><rect x="10" y="3" width="3" height="9" rx=".7"/><rect x="15" y="0" width="3" height="12" rx=".7"/></svg><svg viewBox="0 0 16 12"><path d="M8 2.6c2.3 0 4.4.9 6 2.4l1.1-1.2A10.2 10.2 0 0 0 8 1C5.3 1 2.8 2 .9 3.8L2 5c1.6-1.5 3.7-2.4 6-2.4zm0 3.3c1.4 0 2.7.5 3.7 1.4l1.1-1.2A7 7 0 0 0 8 4.3a7 7 0 0 0-4.8 1.8l1.1 1.2c1-.9 2.3-1.4 3.7-1.4zm0 3.3c.6 0 1.1.2 1.5.6L8 11.3 6.5 9.8c.4-.4.9-.6 1.5-.6z"/></svg><svg viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.8" fill="none" stroke="currentColor" opacity=".4"/><rect x="2" y="2" width="20" height="9" rx="2.5"/><path d="M25 4.5v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2z" opacity=".4"/></svg></span></div>

        <section class="screen in" data-screen="idle">
          <div class="pi-nav"><button class="pi-cancel">Cancel</button><b>Import from URL</b><button class="pi-go" disabled>Import</button></div>
          <div class="pi-body">
            <p class="pi-lbl">Instagram, TikTok, or Facebook URL</p>
            <div class="pi-field"><i data-i="link"></i><input class="pi-url" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://www.instagram.com/reel/…" aria-label="Recipe video link"><button class="pi-clear" hidden aria-label="Clear" data-i="clear"></button></div>
            <button class="pi-paste"><i data-i="clip"></i>Paste from Clipboard</button>
            <div class="pi-plats"><span><i data-src-icon="Instagram"></i>Instagram</span><span><i data-src-icon="TikTok"></i>TikTok</span><span><i data-src-icon="Facebook"></i>Facebook</span></div>
            <div class="pi-how"><b>How to import:</b><p><i>1.</i>Open Instagram, TikTok, or Facebook</p><p><i>2.</i>Find the recipe post</p><p><i>3.</i>Tap Share → Copy Link</p><p><i>4.</i>Come back here and paste</p></div>
            <p class="pi-err" hidden><i data-i="warn"></i><span></span></p>
          </div>
        </section>

        <section class="screen" data-screen="loading" hidden>
          <div class="ld"><div class="ld-pan"></div><div class="ld-t"><h3>Nasi is on it</h3><p class="ld-from">From TikTok</p></div><div class="ld-bar"><i></i></div><ul class="ld-steps"></ul></div>
        </section>

        <section class="screen" data-screen="detail" hidden>
          <div class="dt-scroll"><div class="dt-bg"></div><div class="dt-body"></div></div>
          <div class="dt-chrome"><button class="gl dt-back" aria-label="Back" data-i="back"></button><span></span><button class="gl" aria-label="Favourite" data-gate="favourite" data-i="heart"></button><button class="gl" aria-label="More" data-gate="menu" data-i="dots"></button></div>
          <button class="go-cook"><i data-i="play"></i><span>Start cooking</span></button>
        </section>

        <section class="screen" data-screen="cook" data-mode="video" hidden>
          <div class="ck-video"><video muted playsinline preload="auto"></video><span class="grad"></span></div>
          <div class="ck-ibg"><i></i><i></i></div>
          <div class="ck-ui">
            <div class="ck-bars"></div>
            <div class="ck-head"><button class="cgl ck-close" aria-label="Close cook mode" data-i="x"></button><span class="sp"></span><button class="cgl ck-timers" aria-label="Timer" data-i="timer"></button><button class="cgl ck-ings" aria-label="Ingredients" data-i="basket"></button><button class="cgl ck-mic" aria-label="Turn on hands-free" data-i="mic"></button><span class="ck-count">1/5</span></div>
            <div class="ck-tt"><b class="ck-title"></b><small class="ck-of"></small></div>
            <div class="ck-prog"></div>
            <div class="ck-mrow"><button class="cgl ck-mute" aria-label="Unmute video" data-i="muted"></button></div>
            <div class="ck-fill"></div>
            <div class="ck-info"></div>
            <div class="ck-voice"><i data-i="micOff"></i><span>Say “next” or “back” with hands-free in the app</span><button class="ck-say" aria-label="Read this step aloud" data-i="speaker"></button></div>
            <div class="ck-rail"></div>
            <div class="ck-ctrl"><button class="ck-back" aria-label="Previous step" data-i="back"></button><button class="ck-next"></button></div>
          </div>
          <div class="ck-finish" hidden><div class="fi-card"><span class="fi-e">🎉</span><h3>Nice work</h3><p class="fi-line"></p><p class="fi-q">How did it turn out?</p><div class="fi-stars">${[1, 2, 3, 4, 5].map((r) => `<button data-r="${r}" aria-label="${r} star${r > 1 ? 's' : ''}">★</button>`).join('')}</div><button class="fi-done">Done</button><button class="fi-back">Back to steps</button></div></div>
        </section>

        <div class="ph-sheet" data-sheet="notice" hidden><div class="sh-card cn">
          <p class="cn-k">BEFORE YOU COOK</p><h3>Cook with care.</h3>
          <p class="cn-p">Nasi reads recipes from creators’ videos and it can get things wrong. Make sure everything is cooked through, watch for allergens, and take care with hot pans and knives.</p>
          <p class="cn-est"><i data-i="warn"></i><span>Some amounts were estimated from the video. Taste and adjust as you go.</span></p>
          <button class="cn-toggle"><i data-i="circle"></i><span>Don’t show this again</span></button>
          <div class="cn-btns"><button class="cta cn-start">Start cooking</button><button class="cta ghost cn-cancel">Not now</button></div>
        </div></div>
        <div class="ph-sheet" data-sheet="mode" hidden><div class="sh-card mo">
          <h3>How do you want to cook?</h3>
          <button data-mode="video"><i class="mi acc" data-i="video"></i><span><b>Video mode</b><small>Each step loops its clip from the creator's video.</small></span><em data-i="next"></em></button>
          <button data-mode="instructions"><i class="mi" data-i="text"></i><span><b>Instructions mode</b><small>Big text, one step at a time, timers and hands-free.</small></span><em data-i="next"></em></button>
        </div></div>
        <div class="ph-sheet dark" data-sheet="ings" hidden><div class="sh-card tall">${sheetX}<div class="sh-body"></div></div></div>
        <div class="ph-sheet dark" data-sheet="timers" hidden><div class="sh-card">${sheetX}<div class="sh-body"></div></div></div>
        <div class="ph-moment" hidden><div class="mv"><video muted playsinline></video><b></b><button class="mx" aria-label="Close" data-i="x"></button></div></div>
        <div class="ph-toast" role="status"></div>
        <span class="ph-home"></span>
      </div></div></div>
    </div>
  </section>
  <div class="tbody"><article class="prose rv">
<h2>Why cook from the video clips?</h2>
<p>Recipe videos show things a written recipe can’t: how thin to slice the garlic, how hot the oil should look, when the sauce is thick enough. Nasi keeps those moments. Each step in cook mode loops its own few seconds of the original video, right next to the instruction and any timer.</p>
<h2>What Nasi pulls out of a video</h2>
<ul><li><strong>Ingredients with amounts</strong>, from what the creator says, shows on screen and writes in the caption. Amounts Nasi had to estimate are marked with a ~.</li><li><strong>Steps with their clips</strong>, timed to the video.</li><li><strong>Timers</strong> wherever a step needs one.</li><li><strong>Tips</strong> the creator mentions along the way.</li></ul>
<p>Want to resize it? The <a href="${up}tools/recipe-scaler/">recipe scaler</a> and <a href="${up}tools/kitchen-converter/">kitchen converter</a> are free too.</p>
  </article><aside class="tside">${appCard(up)}</aside></div>
  ${faqHtml(faq)}
</main>` + foot(up, ['tools/importer.js'])
}

/* ---------- /get/: smart store link used by the QR code ---------- */
function getPage() {
  const up = '../'
  return head({ title: 'Get Nasi · Recipe Saver for iPhone and Android', description: 'Get the Nasi app on the App Store or Google Play.', url: `${SITE}/get/`, image: `${SITE}/og.jpg`, up, css: ['tools/tools.css', 'tools/import.css'], type: 'website', robots: 'noindex, follow' }) + `
<main class="getp" data-app="${esc(CFG.appStore)}" data-play="${esc(CFG.playStore)}">
  <img src="${up}img/nasi-icon.png" width="88" height="88" alt="">
  <h1>Get Nasi</h1>
  <p class="gp-sub">Save recipes from reels, then cook them step by step.</p>
  <div class="gp-code" hidden><p>Your recipe code</p><b></b><small>It’s copied when you tap the App Store button. If Nasi asks, paste it to find your recipe.</small></div>
  <div class="imp-stores gp-stores" data-store-source="get_page">
    <a class="st-btn gp-ios" href="${esc(CFG.appStore)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.37 12.6c-.02-2.3 1.88-3.4 1.96-3.46-1.07-1.56-2.73-1.77-3.32-1.8-1.41-.14-2.76.83-3.48.83-.72 0-1.83-.81-3.01-.79-1.55.02-2.98.9-3.78 2.29-1.61 2.8-.41 6.94 1.16 9.21.77 1.11 1.68 2.36 2.88 2.31 1.16-.05 1.6-.75 3-.75s1.79.75 3.01.72c1.25-.02 2.04-1.13 2.8-2.25.88-1.29 1.24-2.54 1.26-2.6-.03-.01-2.42-.93-2.48-3.71zM14.08 5.85c.64-.77 1.07-1.85.95-2.92-.92.04-2.03.61-2.69 1.38-.59.68-1.11 1.78-.97 2.83 1.02.08 2.07-.52 2.71-1.29z"/></svg><span><small>Download on the</small><b>App Store</b></span></a>
    <a class="st-btn gp-and" href="${esc(CFG.playStore)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#00A0FF" d="M3.6 1.8 13.8 12 3.6 22.2c-.4-.3-.6-.7-.6-1.2V3c0-.5.2-.9.6-1.2z"/><path fill="#00D26A" d="M17.1 8.7 13.8 12 3.6 1.8c.4-.3 1-.3 1.5 0z"/><path fill="#FFC400" d="M20.4 10.6c.8.5.8 2.3 0 2.8l-3.3 1.9-3.3-3.3 3.3-3.3z"/><path fill="#FF3A44" d="M17.1 15.3 5.1 22.2c-.5.3-1.1.3-1.5 0L13.8 12z"/></svg><span><small>Get it on</small><b>Google Play</b></span></a>
  </div>
  <a class="gp-home" href="${up}">Visit getnasi.app</a>
</main>
<script type="module" src="${up}tools/get.js"></script>
<script defer src="${up}blog/blog.js"></script>
</body></html>`
}

/* ---------- write ---------- */
fs.mkdirSync(OUT, { recursive: true })
for (const f of ['core.js', 'subs.js', 'converter.js', 'turkey.js', 'substitute.js', 'scaler.js', 'tools.css']) fs.copyFileSync(path.join(ROOT, 'scripts/tools', f), path.join(OUT, f))
write('', hubPage())
write('kitchen-converter', converterPage())
write('turkey-calculator', turkeyPage())
for (const p of pages) write(`convert/${p.slug}`, amountPage(p), { sitemap: false })
write('substitute-finder', finderPage())
for (const s of SUBS) write(`substitute/${s.id}`, subPage(s))
write('recipe-scaler', scalerPage())
/* Free web import. Left out of the sitemap and noindexed until site.config importApi is set. */
for (const f of ['importer.js', 'import.css', 'get.js']) fs.copyFileSync(path.join(ROOT, 'scripts/tools', f), path.join(OUT, f))
fs.copyFileSync(path.join(ROOT, 'node_modules/qrcode-generator/dist/qrcode.mjs'), path.join(OUT, 'qrcode.mjs'))
fs.copyFileSync(path.join(ROOT, 'node_modules/lottie-web/build/player/lottie_light.min.js'), path.join(OUT, 'lottie_light.min.js'))
fs.cpSync(path.join(ROOT, 'scripts/tools/anim'), path.join(OUT, 'anim'), { recursive: true })
fs.cpSync(path.join(ROOT, 'scripts/tools/mock'), path.join(OUT, 'mock'), { recursive: true })
write('import', importPage(), { sitemap: IMPORT_LIVE })
fs.mkdirSync(path.join(ROOT, 'dist/get'), { recursive: true })
fs.writeFileSync(path.join(ROOT, 'dist/get/index.html'), getPage())

/* sitemap: add tool URLs */
const sm = path.join(ROOT, 'dist/sitemap.xml')
if (fs.existsSync(sm)) {
  const xml = fs.readFileSync(sm, 'utf8').replace('</urlset>', urls.map((u) => `<url><loc>${u}</loc></url>`).join('\n') + '\n</urlset>')
  fs.writeFileSync(sm, xml)
}
console.log(`tools: ${urls.length} pages`)

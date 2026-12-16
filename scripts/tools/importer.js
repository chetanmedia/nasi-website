/* Free web import: paste one TikTok, Instagram or Facebook link and use the recipe inside a
 * copy of the Nasi app. Screens mirror the iOS app (Dishpin): ImportLinkFlow, ImportingRecipeView,
 * RecipeDetailView and CookModeView, with the same colours, sizes and copy.
 * With no API configured (site.config.json importApi = "") or ?mock=1 it runs against a bundled sample. */
import qrcode from './qrcode.mjs'

const root = document.querySelector('.imp')
const cfg = JSON.parse(root.dataset.cfg || '{}')
const qs = new URLSearchParams(location.search)
const API = (cfg.api || '').replace(/\/$/, '')
const MOCK = !API || qs.has('mock')
const asset = (u) => (u ? new URL(u, import.meta.url).href : '')
const $ = (s, el = root) => el.querySelector(s)
const $$ = (s, el = root) => [...el.querySelectorAll(s)]
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} },
  del(k) { try { localStorage.removeItem(k) } catch {} }
}
if (qs.has('reset')) { store.del('nasi_free_import'); store.del('nasi_cook_notice') }

/* ---------- funnel ---------- */
const deviceId = store.get('nasi_did') || (() => { const id = (crypto.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36)); store.set('nasi_did', id); return id })()
const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const isAndroid = /Android/i.test(navigator.userAgent)
const isDesktop = !isIOS && !isAndroid && matchMedia('(hover: hover) and (pointer: fine)').matches
export function track(name, props = {}) {
  const p = { ...props, mock: MOCK || undefined }
  try { window.appsight?.track?.(name, p) } catch {}
  try { window.umami?.track?.(name, p) } catch {}
  try { (window.dataLayer = window.dataLayer || []).push({ event: name, ...p }) } catch {}
  if (API && !MOCK) {
    try { navigator.sendBeacon(`${API}/api/web-import/event`, new Blob([JSON.stringify({ name, props: p, deviceId, path: location.pathname, ref: document.referrer || undefined })], { type: 'text/plain' })) } catch {}
  }
  if (MOCK || qs.has('debug')) console.info('[nasi funnel]', name, p)
}
/* PostHog events (snake_case, same names as the apps). Never send the pasted URL, only its platform. */
function ph(name, props = {}) {
  try { window.posthog?.capture?.(name, props) } catch {}
  if (MOCK || qs.has('debug')) console.info('[posthog]', name, props)
}
const phPlatform = (text, p) => p?.platform ? p.platform.toLowerCase() : /(^|\.|\/\/)(youtube\.com|youtu\.be)\b/i.test(String(text || '')) ? 'youtube' : 'other'

/* ---------- links ---------- */
/* Accept any TikTok, Instagram or Facebook link except a bare profile or home page; the server
 * reports links without a recipe. */
const PLATFORMS = [
  ['TikTok', /(^|\.)tiktok\.com$/i, /^\/(@[\w.-]+\/?)?$/],
  ['Instagram', /(^|\.)instagram\.com$/i, /^\/([\w.]+\/?)?$/],
  ['Facebook', /^fb\.watch$/i, /^\/?$/],
  ['Facebook', /(^|\.)(facebook\.com|fb\.com)$/i, /^\/((?!watch\/?$)[\w-]+\/?|profile\.php)?$/]
]
const NOT_PROFILE = /^\/(reel|reels|p|tv|share|watch|stories|t|v)\/?$/i
export function parseLink(text) {
  const m = String(text || '').match(/https?:\/\/[^\s<>"']+|(?:www\.|vm\.|vt\.|m\.)?(?:tiktok|instagram|facebook)\.com\/[^\s<>"']+|fb\.watch\/[^\s<>"']+/i)
  if (!m) return { error: 'empty' }
  let u
  try { u = new URL(/^https?:/i.test(m[0]) ? m[0] : 'https://' + m[0]) } catch { return { error: 'unsupported' } }
  for (const [name, host, profile] of PLATFORMS) {
    if (!host.test(u.hostname)) continue
    const bare = profile.test(u.pathname) && !NOT_PROFILE.test(u.pathname) && !(name === 'Facebook' && /^\/watch/i.test(u.pathname) && u.search)
    return bare ? { error: 'notvideo', platform: name } : { platform: name, url: u.href.replace(/[).,]+$/, '') }
  }
  return { error: 'unsupported' }
}
const ERR = {
  empty: 'Paste a link to one recipe video.',
  unsupported: 'That link isn’t from TikTok, Instagram or Facebook. Paste a link to one recipe video.',
  notvideo: 'That looks like a profile, not a single video. Open the recipe video, tap Share, then Copy link.',
  limit: 'You’ve used your free import.',
  busy: 'Free imports are busy right now. Try again in a little while, or get the app to import any time.',
  turnstile_failed: 'We couldn’t check you’re human. Refresh the page and try again.',
  no_recipe: 'We couldn’t find a recipe in that video. Try a video where the creator cooks a dish.',
  private: 'That video is private or was removed. Try another link.',
  network: 'Something went wrong. Check your connection and try again.'
}

/* ---------- formatting, ported from the app ---------- */
const clock = (s) => { s = Math.max(0, Math.round(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }
const range = (a, b) => (b != null ? `${clock(a)}–${clock(b)}` : clock(a))
const duration = (s) => { s = Math.round(s); if (s < 60) return `${s} sec`; const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return h ? `${h} hr${m ? ` ${m} min` : ''}` : `${m} min` }
const total = (min) => (min >= 60 ? `${Math.floor(min / 60)}h${min % 60 ? ` ${min % 60}m` : ''}` : `${min} min`)
const short = (s) => (s < 60 ? `${s} sec` : s < 3600 ? `${Math.round(s / 60)} min` : `${Math.floor(s / 3600)}h${Math.round((s % 3600) / 60) ? ` ${Math.round((s % 3600) / 60)}m` : ''}`)
const countdown = (s) => { s = Math.max(0, Math.ceil(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? `${h}:${String(m).padStart(2, '0')}` : String(m).padStart(2, '0')) + `:${String(x).padStart(2, '0')}` }
const bigNumber = (s) => (s >= 3600 && s % 3600 === 0 ? String(s / 3600) : s >= 60 ? String(Math.round(s / 60)) : String(s))
const bigUnit = (s) => (s >= 3600 && s % 3600 === 0 ? 'hr' : s >= 60 ? 'min' : 'sec')
const FR = [[0, ''], [0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾'], [1, '']]
function fraction(v) {
  if (v <= 0) return '0'
  const w = Math.floor(v), f = v - w
  let best = FR[0], d = 9
  for (const c of FR) if (Math.abs(c[0] - f) < d) { d = Math.abs(c[0] - f); best = c }
  if (v < 0.2) return String(Math.round(v * 100) / 100)
  const whole = best[0] === 1 ? w + 1 : w
  return (whole ? String(whole) : '') + best[1] || '0'
}
function kitchen(v) { const step = v < 20 ? 1 : v < 100 ? 5 : v < 250 ? 10 : v < 1000 ? 25 : 50; return String(Math.max(step, Math.round(v / step) * step)) }
function amountFor(ing, ratio) {
  const q = ing.qty
  if (!q || q.min == null) return ing.amountText || ''
  const metric = /^(g|ml|kg|l)$/i.test(q.unit || '')
  const f = (v) => (metric ? kitchen(v * ratio) : fraction(v * ratio))
  const n = q.max && q.max !== q.min ? `${f(q.min)}–${f(q.max)}` : f(q.min)
  return q.unit ? `${n} ${q.unit}` : n
}
const estimated = (ing) => ing.source === 'estimated'
const STOP = new Set(['the', 'and', 'with', 'for', 'into', 'from', 'fresh', 'dried', 'chopped', 'sliced', 'minced', 'large', 'small', 'thinly', 'light', 'toasted', 'neutral'])
function stepTitle(step) {
  if (step.title) return step.title
  const first = String(step.text).split(/[.,;:!]/)[0].trim().split(/\s+/)
  return first.slice(0, 5).join(' ').replace(/^\w/, (c) => c.toUpperCase())
}
/* Bold accent ingredient words, like IngredientLine.highlighted. */
function highlight(text, ings) {
  const keys = [...new Set(ings.flatMap((i) => String(i.name || '').split(/\s+/)).filter((w) => w.length > 3 && !STOP.has(w.toLowerCase())))]
  if (!keys.length) return esc(text)
  const re = new RegExp(`(${keys.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi')
  return esc(text).replace(re, '<b class="hl">$1</b>')
}
/* Inline ingredient pills for instructions mode, like IngredientLine.inlineRuns. */
function inlineRuns(text, ings) {
  const phrases = []
  for (const ing of ings) {
    const words = String(ing.name || '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !STOP.has(w))
    if (!words.length) continue
    const base = [words.at(-1)]
    if (words.length > 1) base.push(words.slice(-2).join(' '))
    for (const b of base) {
      const parts = b.split(' '); let last = parts.pop()
      if (last.endsWith('es') && last.length > 4) last = last.slice(0, -2)
      else if (last.endsWith('s') && last.length > 3) last = last.slice(0, -1)
      for (const f of [last, last + 's', last + 'es']) phrases.push({ t: [...parts, f].join(' '), ing })
    }
  }
  phrases.sort((a, b) => b.t.length - a.t.length)
  const hits = []
  for (const p of phrases) {
    const re = new RegExp(`\\b${p.t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi'); let m
    while ((m = re.exec(text))) { const a = m.index, b = a + m[0].length; if (!hits.some((h) => a < h.b && b > h.a)) hits.push({ a, b, ing: p.ing }) }
  }
  hits.sort((x, y) => x.a - y.a)
  let out = '', c = 0
  const plain = (s) => s.split(/\s+/).filter(Boolean).map((w) => `<span class="w">${esc(w)}</span>`).join('')
  for (const h of hits) { out += plain(text.slice(c, h.a)); out += `<span class="pill-ing"><i>${h.ing.emoji || '🥄'}</i>${esc(text.slice(h.a, h.b).toLowerCase())}</span>`; c = h.b }
  return out + plain(text.slice(c))
}
const displaySize = (t) => (t.length < 90 ? 30 : t.length < 180 ? 25 : t.length < 320 ? 21 : 18)
const timerFromText = (t) => { const m = String(t).match(/(\d+(?:\.\d+)?)\s*(?:-|–|to)?\s*(\d+(?:\.\d+)?)?\s*(hours?|hrs?|minutes?|mins?|seconds?|secs?)\b/i); if (!m) return 0; const n = parseFloat(m[2] || m[1]); return Math.round(/^h/i.test(m[3]) ? n * 3600 : /^m/i.test(m[3]) ? n * 60 : n) }

/* ---------- SF Symbol stand-ins ---------- */
const sv = (d, extra = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" ${extra}>${d}</svg>`
const st = (d, w = 2.4) => sv(`<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`)
const I = {
  back: st('M15 4.5 7.5 12l7.5 7.5', 2.6),
  next: st('M9 4.5 16.5 12 9 19.5', 2.8),
  down: st('M5 9l7 7 7-7', 2.6),
  up: st('M5 15l7-7 7 7', 2.6),
  x: st('M6 6l12 12M18 6 6 18', 2.8),
  check: st('M4.5 12.5 9.5 17.5 19.5 6.5', 3),
  heart: st('M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z', 2),
  dots: sv('<circle cx="5" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="19" cy="12" r="2" fill="currentColor"/>'),
  out: st('M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4', 2.2),
  clock: sv('<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'),
  play: sv('<path d="M7 4.8v14.4c0 .8.9 1.3 1.6.9l11.4-7.2a1 1 0 0 0 0-1.8L8.6 3.9C7.9 3.5 7 4 7 4.8z" fill="currentColor"/>'),
  pause: sv('<rect x="6" y="4.5" width="4" height="15" rx="1.2" fill="currentColor"/><rect x="14" y="4.5" width="4" height="15" rx="1.2" fill="currentColor"/>'),
  timer: sv('<circle cx="12" cy="13.5" r="7.5" fill="none" stroke="currentColor" stroke-width="2.3"/><path d="M12 13.5V9.5M10 2.8h4M18.5 6.5l1.3-1.3" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/>'),
  basket: sv('<path d="M3 9.5h18l-1.7 9.1a2 2 0 0 1-2 1.6H6.7a2 2 0 0 1-2-1.6zM7.5 9.5l3-6M16.5 9.5l-3-6" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>'),
  mic: sv('<rect x="8.5" y="2.5" width="7" height="12" rx="3.5" fill="currentColor"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'),
  micOff: sv('<path d="M8.5 6a3.5 3.5 0 0 1 7 0v5.5M5.5 11a6.5 6.5 0 0 0 10.4 5.2M12 17.5v4M3 3l18 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'),
  muted: sv('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'),
  sound: sv('<path d="M3.5 9.5H7L11.5 5.5v13L7 14.5H3.5z" fill="currentColor"/><path d="M15 9a4 4 0 0 1 0 6M17.8 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'),
  expand: st('M14 4h6v6M10 20H4v-6M20 4l-6.5 6.5M4 20l6.5-6.5', 2.3),
  minus: st('M6 12h12', 3), plus: st('M12 6v12M6 12h12', 3),
  bulb: sv('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z" fill="currentColor"/>'),
  video: sv('<rect x="3" y="5" width="18" height="14" rx="3.5" fill="currentColor"/><path d="M10 9v6l5-3z" fill="#000"/>'),
  text: st('M4 6h16M4 10.5h11M4 15h16M4 19.5h9', 2.4),
  book: sv('<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5zM5 19.5A1.5 1.5 0 0 0 6.5 21H19" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>'),
  pencil: st('M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4', 2),
  link: st('M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1', 2.2),
  clear: sv('<circle cx="12" cy="12" r="9" fill="currentColor"/><path d="M9 9l6 6M15 9l-6 6" stroke="#000" stroke-width="2" stroke-linecap="round"/>'),
  clip: st('M9 4h6v3H9zM7 5.5H6a2 2 0 0 0-2 2V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5a2 2 0 0 0-2-2h-1', 2),
  bell: sv('<path d="M12 3a5.5 5.5 0 0 0-5.5 5.5V13L4.5 16.5h15L17.5 13V8.5A5.5 5.5 0 0 0 12 3zM10 19a2 2 0 0 0 4 0" fill="currentColor"/>'),
  warn: sv('<path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" fill="currentColor"/><path d="M12 9v5M12 17.2v.1" stroke="#1B1A18" stroke-width="2.2" stroke-linecap="round"/>'),
  circle: sv('<circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="1.6"/>'),
  circleOn: sv('<circle cx="12" cy="12" r="10.5" fill="currentColor"/><path d="M7.5 12.3l3 3 6-6.3" fill="none" stroke="#000" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'),
  speaker: sv('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/>'),
  wave: st('M3 12h2M7 8v8M11 5v14M15 8v8M19 10.5v3', 2.2),
  tiktok: sv('<path d="M14 3v11.2a3.2 3.2 0 1 1-3.2-3.2M14 3c.4 2.6 2.1 4.2 5 4.4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'),
  insta: sv('<rect x="3.5" y="3.5" width="17" height="17" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.2" cy="6.8" r="1.2" fill="currentColor"/>'),
  fb: sv('<path d="M13.5 21v-7.5h2.6l.4-3h-3V8.7c0-.9.3-1.5 1.5-1.5h1.6V4.5c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.2H8v3h2.5V21z" fill="currentColor"/>')
}
const SRC_ICON = { TikTok: I.tiktok, Instagram: I.insta, Facebook: I.fb }

/* ---------- phone shell ---------- */
const phone = $('.ph')
const scr = $('.ph-scr')
function fitPhone() {
  const box = $('.imp-stage')
  const w = box.clientWidth, h = Math.max(560, innerHeight - (innerWidth < 900 ? 40 : 150 + (MOCK ? 40 : 0)))
  const s = Math.min(1, w / 414, h / 868)
  phone.style.setProperty('--s', s.toFixed(4))
}
addEventListener('resize', fitPhone)
const scale = () => parseFloat(getComputedStyle(phone).getPropertyValue('--s')) || 1

const screens = {}
for (const el of $$('.ph-scr > .screen')) screens[el.dataset.screen] = el
let current = 'idle'
function show(name) {
  if (name === current) return
  const from = screens[current], to = screens[name]
  current = name
  to.hidden = false
  requestAnimationFrame(() => { to.classList.add('in'); from.classList.remove('in') })
  setTimeout(() => { if (current !== from.dataset.screen) from.hidden = true }, 520)
  root.dataset.phone = name
}
let toastT
function toast(text, place) {
  const t = $('.ph-toast')
  t.textContent = text
  t.classList.add('on')
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200)
  if (place) track('gated_feature', { feature: place })
}

/* ---------- idle: Import from URL ---------- */
const pageInput = $('.imp-url'), phoneInput = $('.pi-url')
function syncInputs(src) {
  const v = src.value
  if (src !== pageInput) pageInput.value = v
  if (src !== phoneInput) phoneInput.value = v
  $('.pi-clear').hidden = !v
  $('.pi-go').disabled = !v.trim()
}
for (const el of [pageInput, phoneInput]) {
  el.addEventListener('input', () => { syncInputs(el); setMsg('') })
  el.addEventListener('paste', () => setTimeout(() => {
    syncInputs(el)
    const p = parseLink(el.value)
    track('import_paste', { platform: p.platform || 'other', valid: !p.error, where: el === pageInput ? 'page' : 'phone' })
    if (!p.error && !used()) start(el.value)
  }, 0))
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); start(el.value) } })
}
$('.pi-clear').addEventListener('click', () => { phoneInput.value = ''; syncInputs(phoneInput); phoneInput.focus() })
$('.pi-go').addEventListener('click', () => start(phoneInput.value))
$('.pi-cancel').addEventListener('click', () => { phoneInput.value = ''; syncInputs(phoneInput) })
$('.pi-paste').addEventListener('click', async () => {
  try {
    const t = await navigator.clipboard.readText()
    const p = parseLink(t)
    if (p.error) { $('.pi-err').hidden = false; $('.pi-err span').textContent = t ? 'Paste a valid Instagram, TikTok, or Facebook URL' : 'Nothing on the clipboard'; return }
    phoneInput.value = p.url; syncInputs(phoneInput)
    track('import_paste', { platform: p.platform, valid: true, where: 'phone_clipboard' })
    start(p.url)
  } catch { phoneInput.focus() }
})
$('.imp-form').addEventListener('submit', (e) => { e.preventDefault(); start(pageInput.value) })

/* ---------- messages + lock ---------- */
const ONE_FREE = cfg.oneFree !== false
const used = () => ONE_FREE && !!store.get('nasi_free_import')
function setMsg(text, kind = 'err') {
  const m = $('.imp-msg')
  m.textContent = text
  m.className = `imp-msg ${kind}`
  m.hidden = !text
  $('.pi-err').hidden = !text || kind !== 'err'
  if (text) $('.pi-err span').textContent = text
}
function storeLinks(place, code) {
  const claim = code ? `&referrer=${encodeURIComponent(`utm_source=web_import&claim=${code}`)}` : ''
  return `<div class="imp-stores" data-store-source="tools_import">
    <a class="st-btn" data-store="app_store" data-place="${place}" href="${esc(cfg.appStore)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.37 12.6c-.02-2.3 1.88-3.4 1.96-3.46-1.07-1.56-2.73-1.77-3.32-1.8-1.41-.14-2.76.83-3.48.83-.72 0-1.83-.81-3.01-.79-1.55.02-2.98.9-3.78 2.29-1.61 2.8-.41 6.94 1.16 9.21.77 1.11 1.68 2.36 2.88 2.31 1.16-.05 1.6-.75 3-.75s1.79.75 3.01.72c1.25-.02 2.04-1.13 2.8-2.25.88-1.29 1.24-2.54 1.26-2.6-.03-.01-2.42-.93-2.48-3.71zM14.08 5.85c.64-.77 1.07-1.85.95-2.92-.92.04-2.03.61-2.69 1.38-.59.68-1.11 1.78-.97 2.83 1.02.08 2.07-.52 2.71-1.29z"/></svg><span><small>Download on the</small><b>App Store</b></span></a>
    <a class="st-btn" data-store="google_play" data-place="${place}" href="${esc(cfg.playStore + claim)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#00A0FF" d="M3.6 1.8 13.8 12 3.6 22.2c-.4-.3-.6-.7-.6-1.2V3c0-.5.2-.9.6-1.2z"/><path fill="#00D26A" d="M17.1 8.7 13.8 12 3.6 1.8c.4-.3 1-.3 1.5 0z"/><path fill="#FFC400" d="M20.4 10.6c.8.5.8 2.3 0 2.8l-3.3 1.9-3.3-3.3 3.3-3.3z"/><path fill="#FF3A44" d="M17.1 15.3 5.1 22.2c-.5.3-1.1.3-1.5 0L13.8 12z"/></svg><span><small>Get it on</small><b>Google Play</b></span></a>
  </div>`
}
root.addEventListener('click', (e) => {
  const a = e.target.closest('[data-store]')
  if (!a) return
  const code = store.get('nasi_free_import')?.code
  track('store_tap', { store: a.dataset.store, place: a.dataset.place })
  if (a.dataset.store === 'app_store' && code) navigator.clipboard?.writeText(`nasi:${code}`).then(() => track('claim_code_copied', { via: 'store_tap' })).catch(() => {})
})
const getURL = (code, src) => `${location.origin}/get/?${new URLSearchParams({ ...(code ? { c: code } : {}), src }).toString()}`
function qrSVG(text) {
  const q = qrcode(0, 'M'); q.addData(text); q.make()
  const n = q.getModuleCount(); let d = ''
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`
  return `<svg viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges" role="img" aria-label="QR code to get Nasi"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${d}" fill="#14100C"/></svg>`
}
function qrBlock(code, place) {
  if (!isDesktop) return ''
  track('qr_shown', { place })
  return `<div class="imp-qr">${qrSVG(getURL(code, 'qr'))}<p><b>Scan to get Nasi</b>Point your phone camera here.${code ? ' Your recipe comes with you.' : ''}</p></div>`
}
const fmtCode = (c) => (c && c.length === 6 ? `${c.slice(0, 3)}-${c.slice(3)}` : c || '')
function claimPanel(rec) {
  const saved = store.get('nasi_free_import') || {}
  const days = saved.expiresAt ? Math.max(1, Math.round((new Date(saved.expiresAt) - Date.now()) / 864e5)) : 7
  $('.imp-after').innerHTML = `<div class="imp-claim">
    <p class="eyebrow">${ONE_FREE ? 'Your free import' : 'Your recipe'}</p>
    <h2>${esc(rec.title)} is ready</h2>
    <p>Cook it right here, or keep it. Get Nasi and it’s waiting in your recipes${saved.code ? ', with this code if you need it' : ''}.</p>
    ${saved.code ? `<button class="imp-code" type="button" aria-label="Copy code"><span>${fmtCode(saved.code)}</span><em>Copy</em></button><small class="imp-exp">Saved for ${days} day${days === 1 ? '' : 's'}</small>` : ''}
    ${storeLinks('claim', saved.code)}
    ${qrBlock(saved.code, 'claim')}
  </div>`
  $('.imp-code')?.addEventListener('click', (e) => {
    navigator.clipboard?.writeText(saved.code).catch(() => {})
    e.currentTarget.querySelector('em').textContent = 'Copied'
    track('claim_code_copied', { via: 'button' })
  })
}
function showLocked(reason = 'second_import') {
  const saved = store.get('nasi_free_import') || {}
  $('.imp-form').hidden = true
  $('.imp-after').innerHTML = `<div class="imp-lock">
    <span class="lk">${sv('<rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="2.2"/>')}</span>
    <h2>Download Nasi to keep importing</h2>
    <p>That was your free import. In the app you can import every recipe you see, straight from the share button, with your step clips, timers and shopping list.${saved.title ? ` <b>${esc(saved.title)}</b> is already waiting for you.` : ''}</p>
    ${storeLinks('locked', saved.code)}
    ${qrBlock(saved.code, 'locked')}
    ${saved.recipe ? '<button class="imp-reopen" type="button">Open my free recipe again</button>' : ''}
  </div>`
  $('.imp-reopen')?.addEventListener('click', () => { openRecipe(saved.recipe); track('reopen_free_recipe') })
  track('locked_seen', { reason })
  ph('tool_import_locked', { reason })
}

/* ---------- import ---------- */
let busy = false
let turnstileId = null
function turnstileToken() {
  if (!cfg.turnstile || MOCK) return Promise.resolve('')
  return new Promise((resolve) => {
    const run = () => {
      if (turnstileId === null) turnstileId = window.turnstile.render($('.imp-ts'), { sitekey: cfg.turnstile, size: 'flexible', theme: 'dark', appearance: 'interaction-only', callback: resolve, 'error-callback': () => resolve('') })
      else { window.turnstile.reset(turnstileId); window.turnstile.execute?.(turnstileId) }
    }
    if (window.turnstile) return run()
    const s = document.createElement('script')
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    s.onload = run; s.onerror = () => resolve('')
    document.head.append(s)
  })
}
async function start(text) {
  if (busy) return
  const p = parseLink(text)
  const platform = phPlatform(text, p)
  if (p.error !== 'empty') ph('tool_import_submitted', { platform })
  if (p.error) {
    setMsg(ERR[p.error]); track('import_invalid', { reason: p.error })
    if (p.error !== 'empty') ph('tool_import_failed', { platform, reason: p.error })
    return
  }
  if (used()) { showLocked(); return }
  busy = true
  setMsg('')
  pageInput.value = phoneInput.value = p.url
  root.classList.add('running')
  track('import_start', { platform: p.platform })
  const loader = loading(p.platform)
  if (innerWidth < 900) $('.imp-stage').scrollIntoView({ behavior: 'smooth', block: 'center' })
  const t0 = performance.now()
  try {
    const res = MOCK ? await mockImport(p) : await liveImport(p)
    await loader.finish()
    const rec = normalize(res.recipe)
    store.set('nasi_free_import', { at: Date.now(), url: p.url, title: rec.title, code: res.claim?.code || '', expiresAt: res.claim?.expiresAt || '', recipe: rec })
    track('import_finished', { platform: p.platform, seconds: Math.round((performance.now() - t0) / 1000), steps: rec.steps.length, clips: rec.steps.some((s) => s.startSec != null || s.clipUrl) })
    ph('tool_import_completed', { platform, steps: rec.steps.length, has_video: !!rec.videoURL })
    openRecipe(rec)
    claimPanel(rec)
    $('.imp-form').classList.add('spent')
  } catch (err) {
    loader.fail()
    const code = err.code || 'network'
    track('import_failed', { platform: p.platform, reason: code })
    ph('tool_import_failed', { platform, reason: code })
    if (code === 'limit') { store.set('nasi_free_import', store.get('nasi_free_import') || { at: Date.now() }); showLocked('server_limit'); setTimeout(() => show('idle'), 900) }
    else { setMsg(ERR[code] || ERR.network); setTimeout(() => show('idle'), 1400) }
  } finally { busy = false; root.classList.remove('running') }
}
function fail(code) { const e = new Error(code); e.code = code; return e }
async function mockImport() {
  await new Promise((r) => setTimeout(r, 4200))
  const r = await fetch(asset('mock/recipe.json')).then((x) => x.json())
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
  return { recipe: r, claim: { code: Array.from({ length: 6 }, () => A[Math.floor(Math.random() * A.length)]).join(''), expiresAt: new Date(Date.now() + 7 * 864e5).toISOString() } }
}
async function liveImport(p) {
  const token = await turnstileToken()
  const post = await fetch(`${API}/api/web-import`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: p.url, deviceId, turnstileToken: token }) }).catch(() => { throw fail('network') })
  const body = await post.json().catch(() => ({}))
  if (!post.ok) throw fail(body.error || ({ 429: 'limit', 403: 'turnstile_failed', 503: 'busy', 422: 'no_recipe', 400: 'unsupported' })[post.status] || 'network')
  if (body.recipe) return body
  const started = Date.now()
  while (Date.now() - started < 240000) {
    await new Promise((r) => setTimeout(r, 2000))
    const r = await fetch(`${API}/api/web-import/${encodeURIComponent(body.jobId)}?deviceId=${encodeURIComponent(deviceId)}`).catch(() => null)
    if (!r) continue
    const j = await r.json().catch(() => ({}))
    if (j.status === 'done' && j.recipe) return j
    if (j.status === 'failed') throw fail(j.error || 'no_recipe')
  }
  throw fail('busy')
}
/* Accepts the app's camelCase shape or the Supabase row (snake_case). */
function normalize(r) {
  const g = (...k) => { for (const x of k) if (r[x] != null) return r[x] }
  const lines = g('ingredients') || []
  const idet = g('ingredientDetails', 'ingredient_details') || []
  const sdet = g('stepDetails', 'step_details') || []
  const stepsRaw = g('steps') || []
  const ingredients = lines.map((l, i) => {
    const d = typeof l === 'object' ? l : idet[i] || {}
    const text = typeof l === 'string' ? l : d.text || ''
    return { text, name: d.name || text, note: d.note || null, amountText: d.amountText || '', qty: d.qty || null, source: d.source || 'stated', addedAtSec: d.addedAtSec ?? null, stepIndex: d.stepIndex ?? null, emoji: d.emoji || d.glyph || '🥄', sticker: d.sticker || d.stickerUrl || d.artUrl || null, optional: !!d.optional }
  })
  const steps = stepsRaw.map((s, i) => {
    const d = typeof s === 'object' ? s : sdet[i] || {}
    const text = typeof s === 'string' ? s : d.text || ''
    return { title: d.title || '', text, startSec: d.startSec ?? null, endSec: d.endSec ?? null, timerSec: d.timerSec ?? (timerFromText(text) || null), equipment: d.equipment || [], clipUrl: d.clipUrl || null, thumbUrl: d.thumbUrl || null, clipStartSec: d.clipStartSec ?? null, clipEndSec: d.clipEndSec ?? null, section: text.startsWith('## ') }
  }).filter((s) => s.text && !s.section)
  const fix = (u) => (u && !/^(https?:|data:|blob:)/.test(u) ? asset(u) : u)
  steps.forEach((s) => { s.clipUrl = fix(s.clipUrl); s.thumbUrl = fix(s.thumbUrl) })
  return {
    title: g('title') || 'Your recipe',
    sourceName: g('sourceName', 'source_name') || 'TikTok',
    sourceURL: g('sourceURL', 'source_url', 'display_url') || '',
    creatorHandle: String(g('creatorHandle', 'creator_handle') || '').replace(/^@/, ''),
    recipeSummary: g('recipeSummary', 'recipe_summary', 'notes') || '',
    coverURL: fix(g('coverURL', 'cover_url')),
    videoURL: fix(g('videoURL', 'video_url')),
    prepMinutes: g('prepMinutes', 'prep_minutes') || 0,
    cookMinutes: g('cookMinutes', 'cook_minutes') || 0,
    servings: g('servings') || 2,
    difficulty: g('difficulty') || '',
    amountsEstimated: g('amountsEstimated', 'amounts_estimated') ?? ingredients.some(estimated),
    ingredients, steps,
    tips: g('tips', 'tipsJSON') || []
  }
}

/* ---------- importing screen (ImportingRecipeView) ---------- */
let lottieP
function lottie() {
  if (window.lottie) return Promise.resolve(window.lottie)
  return (lottieP ||= new Promise((res, rej) => { const s = document.createElement('script'); s.src = asset('lottie_light.min.js'); s.onload = () => res(window.lottie); s.onerror = rej; document.head.append(s) }))
}
const anims = {}
async function playAnim(el, name) {
  if (el.dataset.ready) return
  el.dataset.ready = 1
  try { const L = await lottie(); anims[name] = L.loadAnimation({ container: el, renderer: 'svg', loop: true, autoplay: true, path: asset(`anim/${name}.json`) }) } catch {}
}
const STAGES = ['Getting details…', 'Assessing your recipe…', 'Adapting the recipe for you…', 'Painting ingredients…', 'Finalizing now…']
function loading(platform) {
  const el = screens.loading
  $('.ld-from', el).textContent = `From ${platform}`
  const list = $('.ld-steps', el)
  list.innerHTML = STAGES.map((t) => `<li><span class="ic"></span><span>${t}</span></li>`).join('')
  let step = 0, progress = 0.08, failed = false
  const bar = $('.ld-bar i', el)
  const paint = () => {
    $$('li', list).forEach((li, i) => {
      li.className = failed && i >= 1 ? 'x' : i < step ? 'done' : i === step ? 'now' : 'todo'
      const ic = $('.ic', li)
      ic.innerHTML = failed && i >= 1 ? '✕' : i < step ? '✓' : i === step ? '<span class="spin"></span>' : ''
      if (i === step && !failed) playAnim($('.spin', ic), 'loading')
    })
    bar.style.width = `max(12px, ${progress * 100}%)`
  }
  show('loading'); playAnim($('.ld-pan', el), 'pan'); paint()
  const tick = setInterval(() => { if (step < STAGES.length - 1) step++; progress = Math.min(0.92, progress + 0.16); paint() }, 600)
  return {
    finish: () => new Promise((r) => { clearInterval(tick); step = STAGES.length; progress = 1; paint(); setTimeout(r, 450) }),
    fail: () => { clearInterval(tick); failed = true; paint() }
  }
}

/* ---------- recipe detail (RecipeDetailView) ---------- */
let R = null
const S = { tab: 'instructions', serv: 2, checked: new Set(), open: -1, tote: false }
const ratio = () => S.serv / (R.servings || 1)
function openRecipe(rec) {
  R = rec
  Object.assign(S, { tab: 'instructions', serv: rec.servings || 2, checked: new Set(), open: -1, tote: false })
  renderDetail()
  show('detail')
  screens.detail.querySelector('.dt-scroll').scrollTop = 0
  sampleCover(rec.coverURL)
}
function sampleCover(url) {
  const set = (c) => screens.detail.style.setProperty('--page', c)
  set('58, 40, 30')
  if (!url) return
  const img = new Image(); img.crossOrigin = 'anonymous'
  img.onload = () => {
    try {
      const c = document.createElement('canvas'); c.width = 12; c.height = 12
      const x = c.getContext('2d'); x.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight * 0.5, 0, 0, 12, 12)
      const d = x.getImageData(0, 0, 12, 12).data; let r = 0, g = 0, b = 0
      for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2] }
      const n = d.length / 4; set(`${Math.round(r / n)}, ${Math.round(g / n)}, ${Math.round(b / n)}`)
    } catch {}
  }
  img.src = url
}
const hasBreakdown = () => !!R.videoURL && R.steps.some((s) => s.startSec != null || s.clipUrl)
const equipment = () => [...new Set(R.steps.flatMap((s) => s.equipment || []))].slice(0, 3)
function timeChip(a, b, attrs = '') { return `<button class="chip time" ${attrs}>${I.play}<span>${range(a, b)}</span></button>` }
function renderDetail() {
  const el = screens.detail
  const totalMin = (R.prepMinutes || 0) + (R.cookMinutes || 0)
  const counts = { instructions: R.steps.length, ingredients: R.ingredients.length, tips: R.tips.length }
  $('.dt-body', el).innerHTML = `
    <header class="dt-head">
      <div class="dt-cover">${R.coverURL ? `<img src="${esc(R.coverURL)}" alt="">` : ''}<a class="src" href="${esc(R.sourceURL || '#')}" target="_blank" rel="noopener nofollow">${I.out}${esc(R.sourceName)}</a></div>
      <div class="dt-tt"><h3>${esc(R.title)}</h3>${R.creatorHandle ? `<p class="by"><span>Reel by</span><i>${esc(R.creatorHandle[0].toUpperCase())}</i><b>@${esc(R.creatorHandle)}</b></p>` : ''}</div>
    </header>
    ${R.recipeSummary ? `<p class="dt-sum">${esc(R.recipeSummary)}</p>` : ''}
    <div class="dt-meta">${totalMin ? `<span class="chip">${I.clock}${total(totalMin)}</span>` : ''}${R.difficulty ? `<span class="chip">${esc(R.difficulty)}</span>` : ''}${equipment().map((e) => `<span class="chip">${esc(e)}</span>`).join('')}</div>
    <nav class="dt-tabs" role="tablist">${['instructions', 'ingredients', 'tips'].filter((t) => t !== 'tips' || counts.tips).map((t) => `<button role="tab" data-tab="${t}" class="${S.tab === t ? 'on' : ''}"><b>${t[0].toUpperCase() + t.slice(1)}</b><small>${counts[t]}</small></button>`).join('')}<span class="ul"></span></nav>
    <div class="dt-panes"><div class="dt-pane"></div></div>
    <button class="dt-row" data-gate="cookbook"><i>${I.book}</i><span>Add to a cookbook</span><em>${I.next}</em></button>
    <button class="dt-edit" data-gate="edit">${I.pencil}<span>Edit recipe</span></button>
    <div style="height:120px"></div>`
  renderPane(false)
  moveUnderline(false)
}
function moveUnderline(anim = true) {
  const nav = $('.dt-tabs', screens.detail), on = $('button.on b', nav), ul = $('.ul', nav)
  if (!on) return
  ul.style.transition = anim ? '' : 'none'
  ul.style.width = `${on.offsetWidth}px`
  ul.style.transform = `translateX(${on.offsetLeft}px)`
}
function renderPane(anim = true) {
  const pane = $('.dt-pane', screens.detail)
  const html = S.tab === 'ingredients' ? ingredientsTab() : S.tab === 'tips' ? tipsTab() : instructionsTab()
  if (!anim) { pane.innerHTML = html; afterPane(); return }
  pane.classList.add('out')
  setTimeout(() => { pane.innerHTML = html; afterPane(); pane.classList.remove('out') }, 160)
}
function ingredientsTab() {
  return `<div class="ing">
    <div class="serv"><span>Serves</span><div class="stp"><button data-serv="-1" aria-label="Fewer servings">${I.minus}</button><b>${S.serv}</b><button data-serv="1" aria-label="More servings">${I.plus}</button></div></div>
    ${R.ingredients.map((g, i) => {
      const amt = amountFor(g, ratio()), est = estimated(g)
      return `<div class="icard${S.checked.has(i) ? ' on' : ''}" data-ing="${i}" role="button" tabindex="0">
        <span class="art">${g.sticker ? `<img src="${esc(g.sticker)}" alt="">` : `<i>${g.emoji}</i>`}</span>
        <span class="ib"><b>${esc(g.name)}</b><span class="row">${amt ? `<em class="${est ? 'est' : ''}">${est ? '~' : ''}${esc(amt)}</em>` : ''}${g.note ? `<span class="note">${esc(g.note)}</span>` : ''}${R.videoURL && g.addedAtSec != null ? timeChip(g.addedAtSec, null, `data-moment="${g.addedAtSec}" data-title="${esc(g.name)}"`) : ''}</span></span>
        <span class="more" data-gate="ingredient_menu">${I.dots}</span>
      </div>`
    }).join('')}
    ${R.amountsEstimated ? '<p class="estnote">~ Some amounts estimated from the video</p>' : ''}
    <button class="tote${S.tote ? ' on' : ''}">${S.tote ? sv('<circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M7.5 12.3l3 3 6-6.3" fill="none" stroke="#1B1A18" stroke-width="2.2" stroke-linecap="round"/>') : I.basket}<span>${S.tote ? 'On the tote' : 'Add to shopping list'}</span></button>
  </div>`
}
function instructionsTab() {
  if (!hasBreakdown()) {
    return `<div class="plain">${R.steps.map((s, i) => `<div class="pl"><i>${i + 1}</i><p>${highlight(s.text, R.ingredients)}</p></div>`).join('')}</div>`
  }
  return `<div class="steps">${R.steps.map((s, i) => {
    const open = S.open === i
    const chips = [s.startSec != null ? `<span class="chip time">${I.play}<span>${range(s.startSec, s.endSec)}</span></span>` : '', s.timerSec ? `<span class="chip tmr">${I.timer}<span>${duration(s.timerSec)}</span></span>` : '', ...(s.equipment || []).map((e) => `<span class="chip">${esc(e)}</span>`)].join('')
    return `<div class="scard${open ? ' open' : ''}" data-step="${i}">
      <button class="sh" aria-expanded="${open}">
        <span class="th">${s.thumbUrl ? `<img src="${esc(s.thumbUrl)}" alt="" loading="lazy">` : ''}<i>${i + 1}</i></span>
        <span class="sb"><b>${esc(stepTitle(s))}</b><span class="flow">${chips}</span></span>
        <span class="chev">${I.down}</span>
      </button>
      <div class="sx"><div class="sxi">
        <hr>
        <div class="clip"><video muted playsinline loop preload="none"></video><button class="spk" aria-label="Unmute">${I.muted}</button><button class="exp" aria-label="Cook from this step">${I.expand}</button></div>
        <h4>Instructions</h4>
        <p>${highlight(s.text, R.ingredients)}</p>
      </div></div>
    </div>`
  }).join('')}</div>`
}
function tipsTab() {
  return `<div class="tips">${R.tips.map((t) => `<div class="tip"><i>${I.bulb}</i><div><p>${esc(t.text)}</p>${R.videoURL && t.atSec != null ? timeChip(t.atSec, null, `data-moment="${t.atSec}" data-title="Tip"`) : ''}</div></div>`).join('')}</div>`
}
function afterPane() {
  if (S.open >= 0) { const card = $(`.scard[data-step="${S.open}"]`, screens.detail); if (card) attachClip(card) }
}
/* One looping video per open step card. */
const players = new WeakMap()
function segment(video, s, { onProgress } = {}) {
  stopSegment(video)
  const useClip = !!s.clipUrl
  const src = useClip ? s.clipUrl : R.videoURL
  const start = useClip ? 0 : s.startSec || 0
  const end = useClip ? null : s.endSec
  if (video.dataset.src !== src) { video.src = src; video.dataset.src = src }
  const seek = () => { try { video.currentTime = start } catch {} }
  if (video.readyState >= 1) seek(); else video.addEventListener('loadedmetadata', seek, { once: true })
  video.loop = useClip
  video.play().catch(() => {})
  let raf
  const loop = () => {
    const t = video.currentTime
    const stop = end ?? video.duration
    if (end != null && t >= end - 0.06) seek()
    if (onProgress && stop) onProgress(Math.min(1, Math.max(0, (t - start) / (stop - start))))
    raf = requestAnimationFrame(loop)
  }
  raf = requestAnimationFrame(loop)
  players.set(video, () => cancelAnimationFrame(raf))
}
function stopSegment(video) { players.get(video)?.(); players.delete(video) }
function attachClip(card) {
  const v = $('video', card)
  segment(v, R.steps[+card.dataset.step])
}
screens.detail.addEventListener('click', (e) => {
  const t = e.target
  const gate = t.closest('[data-gate]')
  if (gate) { e.stopPropagation(); const f = gate.dataset.gate; toast({ favourite: 'Save favourites in the Nasi app', menu: 'More options are in the Nasi app', cookbook: 'Cookbooks live in the Nasi app', edit: 'Edit recipes in the Nasi app', ingredient_menu: 'Swap and edit ingredients in the app' }[f] || 'Available in the Nasi app', f); return }
  const tab = t.closest('[data-tab]')
  if (tab && tab.dataset.tab !== S.tab) { S.tab = tab.dataset.tab; $$('.dt-tabs button', screens.detail).forEach((b) => b.classList.toggle('on', b === tab)); moveUnderline(); renderPane(); track('detail_tab', { tab: S.tab }); return }
  const mo = t.closest('[data-moment]')
  if (mo) { e.stopPropagation(); moment(+mo.dataset.moment, mo.dataset.title); return }
  const sv2 = t.closest('[data-serv]')
  if (sv2) { S.serv = Math.min(24, Math.max(1, S.serv + +sv2.dataset.serv)); renderPane(false); track('servings_change', { servings: S.serv }); return }
  const ic = t.closest('.icard')
  if (ic) { const i = +ic.dataset.ing; S.checked.has(i) ? S.checked.delete(i) : S.checked.add(i); ic.classList.toggle('on'); return }
  if (t.closest('.tote')) { S.tote = !S.tote; renderPane(false); if (S.tote) toast('Shopping lists sync in the Nasi app', 'shopping_list'); return }
  const spk = t.closest('.spk')
  if (spk) { const v = $('video', spk.parentNode); v.muted = !v.muted; spk.innerHTML = v.muted ? I.muted : I.sound; return }
  const exp = t.closest('.exp')
  if (exp) { startCook(+exp.closest('.scard').dataset.step, 'video'); return }
  const sh = t.closest('.sh')
  if (sh) {
    const card = sh.closest('.scard'), i = +card.dataset.step
    const prev = $(`.scard.open`, screens.detail)
    if (prev) { prev.classList.remove('open'); prev.querySelector('.sh').setAttribute('aria-expanded', 'false'); const v = $('video', prev); stopSegment(v); v.pause() }
    if (prev === card) { S.open = -1; return }
    S.open = i; card.classList.add('open'); sh.setAttribute('aria-expanded', 'true'); attachClip(card)
    track('step_expand', { step: i + 1 })
    setTimeout(() => { const sc = $('.dt-scroll', screens.detail), top = card.offsetTop + $('.dt-body', screens.detail).offsetTop - 100; sc.scrollTo({ top, behavior: 'smooth' }) }, 300)
    return
  }
  if (t.closest('.dt-back')) { stopAll(); show('idle'); return }
  if (t.closest('.go-cook')) beginCooking()
})
screens.detail.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('.icard')) e.target.click() })
function stopAll() { for (const v of $$('video', phone)) { stopSegment(v); v.pause() } }

/* Video moment sheet for time chips. */
function moment(at, title) {
  const m = $('.ph-moment')
  m.querySelector('b').textContent = title
  m.hidden = false
  requestAnimationFrame(() => m.classList.add('on'))
  const v = $('video', m)
  segment(v, { startSec: Math.max(0, at - 0.5), endSec: at + 4.5 })
  track('video_moment', { at })
}
$('.ph-moment').addEventListener('click', (e) => {
  if (e.target.closest('.mv') && !e.target.closest('.mx')) return
  const m = e.currentTarget; m.classList.remove('on'); const v = $('video', m); stopSegment(v); v.pause(); setTimeout(() => (m.hidden = true), 320)
})

/* ---------- before cooking: notice + mode picker ---------- */
function sheet(name, on) {
  const el = $(`.ph-sheet[data-sheet="${name}"]`)
  if (on) { el.hidden = false; requestAnimationFrame(() => el.classList.add('on')) } else { el.classList.remove('on'); setTimeout(() => { if (!el.classList.contains('on')) el.hidden = true }, 380) }
}
function beginCooking() {
  track('start_cooking_tap')
  const vid = $('.ph-sheet[data-sheet="mode"] [data-mode="video"]')
  vid.classList.toggle('off', !hasBreakdown())
  $('small', vid).textContent = hasBreakdown() ? 'Each step loops its clip from the creator\'s video.' : 'This recipe has no step clips yet.'
  if (store.get('nasi_cook_notice')) return sheet('mode', true)
  const n = $('.ph-sheet[data-sheet="notice"]')
  $('.cn-est', n).hidden = !R.amountsEstimated
  sheet('notice', true)
}
let dontShow = false
$('.ph-sheet[data-sheet="notice"]').addEventListener('click', (e) => {
  if (e.target.closest('.cn-toggle')) { dontShow = !dontShow; e.target.closest('.cn-toggle').querySelector('i').innerHTML = dontShow ? I.circleOn : I.circle; e.target.closest('.cn-toggle').classList.toggle('on', dontShow); return }
  if (e.target.closest('.cn-start')) { if (dontShow) store.set('nasi_cook_notice', 1); sheet('notice', false); setTimeout(() => sheet('mode', true), 260); return }
  if (e.target.closest('.cn-cancel') || e.target === e.currentTarget) sheet('notice', false)
})
$('.ph-sheet[data-sheet="mode"]').addEventListener('click', (e) => {
  const o = e.target.closest('[data-mode]')
  if (o) { if (o.classList.contains('off')) return; sheet('mode', false); setTimeout(() => startCook(0, o.dataset.mode), 200); return }
  if (e.target === e.currentTarget) sheet('mode', false)
})

/* ---------- cook mode (CookModeView) ---------- */
const C = { i: 0, mode: 'video', timers: [], textOpen: false, checked: new Set(), rating: 0, started: 0 }
const cook = screens.cook
const cv = $('.ck-video video', cook)
let tick = null
function startCook(i, mode) {
  Object.assign(C, { i, mode: mode === 'instructions' || !hasBreakdown() ? 'instructions' : 'video', textOpen: false, rating: 0, started: Date.now() })
  cook.dataset.mode = C.mode
  cook.style.setProperty('--hue', screens.detail.style.getPropertyValue('--page') || '58, 40, 30')
  $$('.scard video', screens.detail).forEach((v) => { stopSegment(v); v.pause() })
  $('.ck-title', cook).textContent = R.title
  $('.ck-bars', cook).innerHTML = R.steps.map((_, k) => `<button aria-label="Step ${k + 1}"><i></i></button>`).join('')
  $('.ck-prog', cook).innerHTML = R.steps.map((_, k) => `<button aria-label="Step ${k + 1}"></button>`).join('')
  show('cook')
  ph('tool_cook_started', { mode: C.mode })
  renderStep(true)
  track('cook_started', { mode: C.mode, from_step: i + 1 })
  clearInterval(tick); tick = setInterval(renderTimers, 250)
}
function renderStep(first) {
  const s = R.steps[C.i], n = R.steps.length, last = C.i === n - 1
  $('.ck-count', cook).textContent = `${C.i + 1}/${n}`
  $('.ck-of', cook).textContent = `Step ${C.i + 1} of ${n}`
  $$('.ck-bars button', cook).forEach((b, k) => { b.className = k < C.i ? 'past' : k === C.i ? 'now' : ''; b.firstChild.style.width = k < C.i ? '100%' : k === C.i ? '4%' : '0' })
  $$('.ck-prog button', cook).forEach((b, k) => b.classList.toggle('on', k <= C.i))
  $('.ck-back', cook).disabled = C.i === 0
  $('.ck-next', cook).innerHTML = last ? `<span>Finish</span>${I.check}` : `<span>Next step</span>${I.next}`
  const secs = s.timerSec > 0 ? s.timerSec : 0
  const info = $('.ck-info', cook)
  const paint = () => {
    info.innerHTML = C.mode === 'video'
      ? `<div class="vi-top"><h3>${esc(stepTitle(s))}</h3><button class="ck-toggle${C.textOpen ? ' open' : ''}" aria-label="${C.textOpen ? 'Hide' : 'Show'} instructions">${I.up}</button></div>
         <div class="vi-text${C.textOpen ? ' on' : ''}"><div><div class="sent" style="--fs:${Math.min(22, displaySize(s.text))}px">${inlineRuns(s.text, R.ingredients)}</div></div></div>
         ${secs ? `<button class="vi-timer" data-timer="${secs}"><b>${bigNumber(secs)}</b><small>${bigUnit(secs)}</small><span>${I.timer}Start timer</span></button>` : ''}`
      : `<p class="in-n">STEP ${C.i + 1}</p><div class="sent" style="--fs:${displaySize(s.text)}px">${inlineRuns(s.text, R.ingredients)}</div>${secs ? `<button class="in-timer" data-timer="${secs}">${I.timer}<span>Start ${short(secs)} timer</span></button>` : ''}`
    info.classList.remove('out')
  }
  if (first) paint(); else { info.classList.add('out'); setTimeout(paint, 180) }
  if (C.mode === 'video') segment(cv, s, { onProgress: (p) => { const f = $('.ck-bars button.now i', cook); if (f) f.style.width = `${Math.max(4, p * 100)}%` } })
  track('cook_step', { step: C.i + 1, mode: C.mode })
  ph('tool_cook_step_viewed', { step_index: C.i })
}
function go(i) {
  if (i < 0) return
  if (i >= R.steps.length) return finish()
  if (i === C.i) return
  C.i = i; C.textOpen = false; renderStep()
}
function finish() {
  stopSegment(cv); cv.pause()
  const f = $('.ck-finish', cook)
  $('.fi-line', f).textContent = `Your first time cooking ${R.title}.`
  $$('.fi-stars button', f).forEach((b) => b.classList.remove('on'))
  f.hidden = false; requestAnimationFrame(() => f.classList.add('on'))
  track('cook_completed', { seconds: Math.round((Date.now() - C.started) / 1000), mode: C.mode })
}
function closeCook() {
  stopSegment(cv); cv.pause(); clearInterval(tick)
  const f = $('.ck-finish', cook); f.classList.remove('on'); f.hidden = true
  sheet('ings', false); sheet('timers', false)
  show('detail')
  track('cook_closed', { step: C.i + 1 })
}
cook.addEventListener('click', (e) => {
  const t = e.target
  if (t.closest('.ck-close')) return closeCook()
  if (t.closest('.ck-next')) return go(C.i + 1)
  if (t.closest('.ck-back')) return go(C.i - 1)
  const bar = t.closest('.ck-bars button, .ck-prog button')
  if (bar) return go([...bar.parentNode.children].indexOf(bar))
  if (t.closest('.ck-toggle')) { C.textOpen = !C.textOpen; t.closest('.ck-toggle').classList.toggle('open', C.textOpen); $('.vi-text', cook).classList.toggle('on', C.textOpen); return }
  const tm = t.closest('[data-timer]')
  if (tm) return addTimer(+tm.dataset.timer, C.i)
  if (t.closest('.ck-mute')) { cv.muted = !cv.muted; t.closest('.ck-mute').innerHTML = cv.muted ? I.muted : I.sound; return }
  if (t.closest('.ck-ings')) { renderCookIngs(); return sheet('ings', true) }
  if (t.closest('.ck-timers')) { renderTimerSheet(); return sheet('timers', true) }
  if (t.closest('.ck-mic')) return toast('Hands-free cooking works in the Nasi app', 'voice')
  if (t.closest('.ck-say')) { if ('speechSynthesis' in window) { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(R.steps[C.i].text)) } return }
  const chip = t.closest('.tc')
  if (chip) {
    const id = +chip.dataset.id
    if (t.closest('.tc-x')) { C.timers = C.timers.filter((x) => x.id !== id); return renderTimers(true) }
    const x = C.timers.find((y) => y.id === id)
    if (x && !x.done) { if (x.paused) { x.end = Date.now() + x.left; x.paused = false } else { x.left = x.end - Date.now(); x.paused = true } renderTimers(true) }
    return
  }
  const star = t.closest('.fi-stars button')
  if (star) { C.rating = +star.dataset.r; $$('.fi-stars button', cook).forEach((b) => b.classList.toggle('on', +b.dataset.r <= C.rating)); track('cook_rating', { rating: C.rating }); return }
  if (t.closest('.fi-done')) { closeCook(); setTimeout(() => toast('Keep it forever in the Nasi app'), 500); $('.imp-after')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return }
  if (t.closest('.fi-back')) { const f = $('.ck-finish', cook); f.classList.remove('on'); setTimeout(() => (f.hidden = true), 300); if (C.mode === 'video') segment(cv, R.steps[C.i]); return }
})
/* swipe like DragGesture(minimumDistance: 48), ±64pt */
let sx = null
cook.addEventListener('pointerdown', (e) => { if (e.target.closest('button, .ph-sheet, .ck-finish')) return; sx = { x: e.clientX, y: e.clientY } })
cook.addEventListener('pointerup', (e) => {
  if (!sx) return
  const dx = (e.clientX - sx.x) / scale(), dy = (e.clientY - sx.y) / scale(); sx = null
  if (Math.abs(dx) < 48 || Math.abs(dy) > Math.abs(dx)) return
  if (dx < -64) go(C.i + 1); else if (dx > 64) go(C.i - 1)
})
addEventListener('keydown', (e) => {
  if (current !== 'cook' || e.target.matches('input, textarea')) return
  if (e.key === 'ArrowRight') go(C.i + 1)
  if (e.key === 'ArrowLeft') go(C.i - 1)
  if (e.key === 'Escape') closeCook()
})
let tid = 0
function addTimer(secs, stepIdx) {
  C.timers.push({ id: ++tid, step: stepIdx + 1, label: short(secs), total: secs * 1000, end: Date.now() + secs * 1000, paused: false, left: 0, done: false })
  renderTimers(true)
  track('timer_started', { seconds: secs, step: stepIdx + 1 })
}
function beep() { try { const a = new (window.AudioContext || window.webkitAudioContext)(); [0, 0.35, 0.7].forEach((d) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.0001, a.currentTime + d); g.gain.exponentialRampToValueAtTime(0.2, a.currentTime + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + d + 0.25); o.connect(g).connect(a.destination); o.start(a.currentTime + d); o.stop(a.currentTime + d + 0.3) }) } catch {} }
function renderTimers(force) {
  const rail = $('.ck-rail', cook)
  if (!C.timers.length) { if (rail.innerHTML) rail.innerHTML = ''; rail.classList.remove('on'); return }
  rail.classList.add('on')
  const now = Date.now()
  for (const x of C.timers) if (!x.done && !x.paused && x.end <= now) { x.done = true; beep(); track('timer_done', { step: x.step }) }
  const html = C.timers.map((x) => {
    const left = x.done ? 0 : x.paused ? x.left : x.end - now
    const p = x.done ? 1 : 1 - left / x.total
    return `<div class="tc${x.done ? ' done' : ''}" data-id="${x.id}"><button class="tc-ring" aria-label="${x.paused ? 'Resume' : 'Pause'}"><svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="14.5" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="3"/><circle cx="16" cy="16" r="14.5" fill="none" stroke="${x.done ? '#FF6B6B' : '#3DDB6A'}" stroke-width="3" stroke-linecap="round" stroke-dasharray="${(p * 91.1).toFixed(2)} 91.1" transform="rotate(-90 16 16)"/></svg><i>${x.done ? I.bell : x.paused ? I.play : I.pause}</i></button><span><b>${x.done ? 'Time’s up' : countdown(left / 1000)}</b><small>Step ${x.step} · ${x.label}</small></span><button class="tc-x" aria-label="Dismiss">${I.x}</button></div>`
  }).join('')
  if (force || rail.dataset.h !== html) { rail.innerHTML = html; rail.dataset.h = html }
}
function renderCookIngs() {
  const el = $('.ph-sheet[data-sheet="ings"] .sh-body')
  const r = S.serv / (R.servings || 1)
  el.innerHTML = `<h3>Ingredients</h3><p class="sub">${S.serv} servings · tap to tick off</p>${R.ingredients.map((g, i) => {
    const a = amountFor(g, r)
    return `<button class="ci${C.checked.has(i) ? ' on' : ''}" data-ci="${i}"><span class="art"><i>${g.emoji}</i></span><span class="cn">${esc(g.name)}</span><em>${estimated(g) && a ? '~' : ''}${esc(a)}</em><span class="ck">${C.checked.has(i) ? I.circleOn : I.circle}</span></button>`
  }).join('')}`
}
$('.ph-sheet[data-sheet="ings"]').addEventListener('click', (e) => {
  const b = e.target.closest('[data-ci]')
  if (b) { const i = +b.dataset.ci; C.checked.has(i) ? C.checked.delete(i) : C.checked.add(i); renderCookIngs(); return }
  if (e.target === e.currentTarget || e.target.closest('.sh-x')) sheet('ings', false)
})
function renderTimerSheet() {
  const el = $('.ph-sheet[data-sheet="timers"] .sh-body')
  const list = R.steps.map((s, i) => [s, i]).filter(([s]) => s.timerSec > 0)
  el.innerHTML = `<h3>Timers</h3><p class="sub">Run as many as you need. They keep going between steps.</p>${list.length ? list.map(([s, i]) => `<button class="tsr" data-st="${i}"><span><b>${short(s.timerSec)}</b><small>Step ${i + 1} · ${esc(stepTitle(s))}</small></span><em>${I.play}Start</em></button>`).join('') : '<p class="sub">This recipe has no timed steps.</p>'}${[60, 300, 600].map((x) => `<button class="tsr" data-free="${x}"><span><b>${short(x)}</b><small>Quick timer</small></span><em>${I.play}Start</em></button>`).join('')}`
}
$('.ph-sheet[data-sheet="timers"]').addEventListener('click', (e) => {
  const b = e.target.closest('.tsr')
  if (b) { b.dataset.st ? addTimer(R.steps[+b.dataset.st].timerSec, +b.dataset.st) : addTimer(+b.dataset.free, C.i); sheet('timers', false); return }
  if (e.target === e.currentTarget || e.target.closest('.sh-x')) sheet('timers', false)
})

/* ---------- boot ---------- */
for (const k of Object.keys(I)) $$(`[data-i="${k}"]`).forEach((el) => (el.innerHTML = I[k]))
$$('[data-src-icon]').forEach((el) => (el.innerHTML = SRC_ICON[el.dataset.srcIcon] || ''))
fitPhone()
phone.classList.add('ready')
$('.imp-sample').addEventListener('click', async () => {
  track('sample_opened')
  const r = await fetch(asset('mock/recipe.json')).then((x) => x.json())
  const l = loading('TikTok'); await new Promise((res) => setTimeout(res, 1800)); await l.finish()
  openRecipe(normalize(r))
})
if (MOCK) root.classList.add('mock')
if (used()) {
  const saved = store.get('nasi_free_import')
  $('.imp-form').classList.add('spent')
  if (saved?.recipe) { openRecipe(saved.recipe); claimPanel(saved.recipe) }
}
track('import_page_view', { returning: used() })

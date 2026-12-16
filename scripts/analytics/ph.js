/* PostHog for every page of getnasi.app (homepage, blog, tools, /tools/import, /get/).
 * Built to dist/ph.js by scripts/build-analytics.mjs and loaded once per page. */
import posthog from 'posthog-js'

const KEY = 'phc_qTSmjdHVToZV4QwNL4s2aH4jdBZZkhJBxLsYiAQqTjPQ'

/* Claim codes travel in /get/?c=…; keep them out of page URLs sent to PostHog. */
function scrub(url) {
  if (typeof url !== 'string' || !url.includes('?')) return url
  try { const u = new URL(url); u.searchParams.delete('c'); return u.href } catch { return url }
}

if (typeof window !== 'undefined' && !window.__nasiPosthog) {
  window.__nasiPosthog = true
  posthog.init(KEY, {
    api_host: 'https://us.i.posthog.com',
    person_profiles: 'identified_only',
    capture_pageview: true,
    capture_pageleave: true,
    session_recording: { maskAllInputs: true },
    before_send: (event) => {
      if (event?.properties) for (const k of ['$current_url', '$referrer', '$initial_current_url']) if (k in event.properties) event.properties[k] = scrub(event.properties[k])
      return event
    }
  })
  posthog.register({ platform: 'web' })
  window.posthog = posthog

  /* App Store / Google Play taps anywhere on the site. Source comes from the nearest
   * data-store-source (hero, footer, tools_import, blog, get_page) or the nav button. */
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href]')
    if (!a) return
    const href = a.getAttribute('href') || ''
    const name = /apps\.apple\.com/.test(href) ? 'app_store_clicked' : /play\.google\.com/.test(href) ? 'play_store_clicked' : null
    if (!name) return
    const source = a.closest('[data-store-source]')?.dataset.storeSource
      || (a.closest('[data-getapp], .getapp') ? 'nav' : location.pathname.startsWith('/tools/import') ? 'tools_import' : 'other')
    posthog.capture(name, { source }, { transport: 'sendBeacon' })
  }, true)
}

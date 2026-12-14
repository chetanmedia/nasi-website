/* /get/: where the import page's QR code points. Sends Android to Google Play with the claim code
 * as the install referrer, and shows iPhone visitors their code (copied when they tap App Store). */
const m = document.querySelector('.getp')
const q = new URLSearchParams(location.search)
const code = (q.get('c') || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 12).toUpperCase()
const src = q.get('src') || 'direct'
const ua = navigator.userAgent
const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const android = /Android/i.test(ua)
const track = (name, p = {}) => { try { window.appsight?.track?.(name, p) } catch {} try { window.umami?.track?.(name, p) } catch {} }
if (src === 'qr') track('qr_scan', { os: ios ? 'ios' : android ? 'android' : 'other', has_code: !!code })
const play = m.dataset.play + (code ? `&referrer=${encodeURIComponent(`utm_source=web_import&claim=${code}`)}` : '')
m.querySelector('.gp-and').href = play
if (code) { const c = m.querySelector('.gp-code'); c.hidden = false; c.querySelector('b').textContent = code.length === 6 ? `${code.slice(0, 3)}-${code.slice(3)}` : code }
if (ios) m.querySelector('.gp-and').hidden = true
if (android) m.querySelector('.gp-ios').hidden = true
m.querySelector('.gp-ios').addEventListener('click', () => { track('store_tap', { store: 'app_store', place: 'get_page' }); if (code) navigator.clipboard?.writeText(`nasi:${code}`).catch(() => {}) })
m.querySelector('.gp-and').addEventListener('click', () => track('store_tap', { store: 'google_play', place: 'get_page' }))
if (android && src === 'qr') setTimeout(() => location.replace(play), 350)

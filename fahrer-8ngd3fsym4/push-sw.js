// 27.12. DELI Fahrer-Alarm: laeuft auf dem Handy des Fahrers, auch wenn die App zu ist.
// Kein fetch-Handler: die App selbst laeuft normal weiter.
const API = "https://script.google.com/macros/s/AKfycbw8h6RbL3cyvXoOIFztEQOfbBSB3BndKC71EQbp6shhCl18yr6h3wpDlS8mLthgotU/exec";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
async function load() {
  const sub = await self.registration.pushManager.getSubscription();
  if (!sub) return [];
  const c = new AbortController(), t = setTimeout(() => c.abort(), 15000);
  try {
    const r = await fetch(API, { method: "POST", credentials: "omit", signal: c.signal, headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ fn: "pushText", args: [sub.endpoint] }) });
    const d = await r.json();
    return d && d.ok && Array.isArray(d.r) ? d.r : [];
  } finally { clearTimeout(t); }
}
async function show() {
  let l = [], seen = 0, store = null;
  try { store = await caches.open("deli-fahrer"); const s = await store.match("/fahrer-seen"); seen = s ? Number(await s.text()) || 0 : 0; } catch (e) {}
  try { l = await load(); } catch (e) {}
  let neu = l.filter(m => m.at > seen);
  // Der Browser verlangt bei jedem Signal eine Anzeige: sonst die letzte nochmal, aber leise
  if (!neu.length && l.length) neu = [Object.assign({}, l[l.length - 1], { s: true })];
  if (!neu.length) neu = [{ at: 0, t: "DELI Fahrer", b: "Es gibt Neues. Bitte App öffnen.", g: "neu" }];
  // Zu derselben Lieferung nur das Neueste zeigen
  const last = new Map(); neu.forEach(m => last.set(m.g || "deli-" + m.at, m));
  for (const [tag, m] of last) await self.registration.showNotification(m.t, m.s
    ? { body: m.b, tag, icon: "/icons/fahrer-192.png", lang: "de", silent: true }
    : { body: m.b, tag, icon: "/icons/fahrer-192.png", lang: "de", renotify: true, requireInteraction: true, vibrate: [500, 200, 500, 200, 800] });
  const max = Math.max(seen, ...neu.map(m => m.at));
  if (store && max > seen) try { await store.put("/fahrer-seen", new Response(String(max))); } catch (e) {}
  // offene App sofort neu laden lassen
  (await self.clients.matchAll({ type: "window", includeUncontrolled: true })).forEach(c => { if (c.url.startsWith(self.registration.scope)) c.postMessage("neu"); });
}
let chain = Promise.resolve();
self.addEventListener("push", e => { chain = chain.then(show, show); e.waitUntil(chain); });
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil((async () => {
    const w = (await self.clients.matchAll({ type: "window", includeUncontrolled: true })).find(c => c.url.startsWith(self.registration.scope));
    if (w) return w.focus();
    // Der eigene Link des Fahrers wird von der App hier gemerkt
    let url = self.registration.scope;
    try { const s = await (await caches.open("deli-fahrer")).match("/fahrer-url"); if (s) url = await s.text(); } catch (x) {}
    return self.clients.openWindow(url);
  })());
});

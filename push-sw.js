// 25.12. DELI Live-Benachrichtigungen: laeuft auf dem Handy des Kunden, auch wenn die Seite zu ist.
// Kein fetch-Handler: die Seiten selbst laufen normal weiter.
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
  try { store = await caches.open("deli-push"); const s = await store.match("/seen"); seen = s ? Number(await s.text()) || 0 : 0; } catch (e) {}
  try { l = await load(); } catch (e) {}
  let neu = l.filter(m => m.at > seen);
  // Der Browser verlangt bei jedem Signal eine Anzeige: sonst die letzte nochmal (gleiches tag = ersetzt die alte still)
  if (!neu.length && l.length) neu = l.slice(-1);
  if (!neu.length) neu = [{ at: 0, t: "DELI Kebap", b: "Es gibt Neues zu deiner Bestellung. Tippen zum Ansehen. · News about your order." }];
  for (const m of neu) await self.registration.showNotification(m.t, { body: m.b, tag: "deli-" + m.at, icon: "/icons/kunde-192.png", lang: "de", data: { u: m.u === "/laden/" ? m.u : "/" } });
  const max = Math.max(seen, ...neu.map(m => m.at));
  if (store && max > seen) try { await store.put("/seen", new Response(String(max))); } catch (e) {}
}
let chain = Promise.resolve();
self.addEventListener("push", e => { chain = chain.then(show, show); e.waitUntil(chain); });
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const u = (e.notification.data && e.notification.data.u) || "/"; // Bestellung im Laden gehoert zu /laden/
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(l => {
    const w = l.find(c => new URL(c.url).pathname === u);
    return w ? w.focus() : self.clients.openWindow(u);
  }));
});

// Lets the app open fast and work offline. The page is always fetched fresh
// when online, so updates show up on the next open.
const CACHE = "exs-v13";
const CORE = ["./", "index.html", "config.js", "firebase.js", "manifest.webmanifest",
  "fonts/Nunito-012b61.woff2", "fonts/Nunito-798ec6.woff2",
  "icon-192.png", "icon-512.png", "apple-touch-icon.png"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const same = url.origin === location.origin;
  const staticCdn = /(^|\.)gstatic\.com$/.test(url.hostname);
  if (!same && !staticCdn) return; // Firestore and sign-in traffic go straight through
  const fresh = same && (req.mode === "navigate" || /\.(html|js|webmanifest)$/.test(url.pathname) || url.pathname.endsWith("/"));
  if (fresh) {
    // Fresh copy when the network is quick; if it takes over 1.5 seconds, open the saved copy
    // straight away (the fresh one still downloads in the background for next time).
    const net = fetch(req).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); } return r; });
    e.waitUntil(net.catch(() => {}));
    e.respondWith(new Promise(resolve => {
      let done = false;
      const fallback = () => caches.match(req).then(r => r || caches.match("index.html"));
      const t = setTimeout(() => fallback().then(r => { if (r && !done) { done = true; resolve(r); } }), 1500);
      net.then(r => { if (!done) { done = true; clearTimeout(t); resolve(r); } })
        .catch(() => fallback().then(r => { if (!done) { done = true; clearTimeout(t); resolve(r || Response.error()); } }));
    }));
  } else {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
      if (r.ok || r.type === "opaque") { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); }
      return r;
    })));
  }
});

// Tapping a notification opens the app (or brings it to the front) on the right page.
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "./";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    for (const c of list) {
      if (c.url.split("#")[0] === url.split("#")[0] && "focus" in c) { c.navigate ? c.navigate(url).catch(() => {}) : null; return c.focus(); }
    }
    return self.clients.openWindow ? self.clients.openWindow(url) : null;
  }));
});

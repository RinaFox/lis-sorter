/* Лисья сортировочная: офлайн-кэш и приём скриншотов через «Поделиться». */
const V = 'sorter-v4', EXT = 'sorter-ext';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== EXT).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

function openDB() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('lis-sorter', 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains('items')) d.createObjectStore('items', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('inbox')) d.createObjectStore('inbox', { keyPath: 'id' });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

async function handleShare(req) {
  let n = 0;
  try {
    const fd = await req.formData();
    const files = fd.getAll('shots').filter(f => f && f.type && f.type.startsWith('image/'));
    const db = await openDB();
    await new Promise((res, rej) => {
      const tx = db.transaction('inbox', 'readwrite');
      const st = tx.objectStore('inbox');
      files.forEach(f => {
        st.put({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), blob: f, name: f.name || '', ts: f.lastModified || Date.now() });
        n++;
      });
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
  } catch (err) { /* ignore */ }
  return Response.redirect(new URL('./?shared=' + n, self.registration.scope).href, 303);
}

self.addEventListener('fetch', e => {
  const r = e.request;
  const u = new URL(r.url);
  if (r.method === 'POST' && u.origin === location.origin && u.pathname.endsWith('/share')) {
    e.respondWith(handleShare(r));
    return;
  }
  if (r.method !== 'GET') return;
  if (u.origin === location.origin) {
    e.respondWith((async () => {
      const c = await caches.open(V);
      const hit = await c.match(r, { ignoreSearch: true }) || (r.mode === 'navigate' ? await c.match('index.html') : null);
      const net = fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }).catch(() => null);
      return hit || (await net) || new Response('Нет сети', { status: 503 });
    })());
  } else if (/(^|\.)(fonts\.googleapis\.com|fonts\.gstatic\.com|cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|tessdata\.projectnaptha\.com)$/.test(u.host)) {
    e.respondWith((async () => {
      const c = await caches.open(EXT);
      const hit = await c.match(r);
      const net = fetch(r).then(res => { if (res.ok || res.type === 'opaque') c.put(r, res.clone()); return res; }).catch(() => null);
      return hit || (await net) || Response.error();
    })());
  }
});

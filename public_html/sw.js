// يخزّن واجهة التطبيق والمحتوى المفتوح ليشتغل مع انقطاع النت.
const CACHE = 'ustaz-v20';
const SHELL = [
  './', 'index.html', 'assets/style.css',
  'assets/js/main.js', 'assets/js/core.js', 'assets/js/views.js', 'assets/js/question.js',
  'assets/js/progress.js', 'assets/js/chat.js', 'assets/js/generator.js',
  'assets/vendor/katex/katex.min.css', 'assets/vendor/katex/katex.min.js', 'assets/vendor/marked.min.js',
  'manifest.webmanifest', 'icons/icon-192.png',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const isContent = url.pathname.endsWith('/api/content.php');
  if (url.pathname.includes('/api/') && !isContent) return; // المحادثة والاشتراك دائماً من الخادم
  if (url.pathname.endsWith('admin.php')) return;
  // الشبكة أولاً، والنسخة المخزّنة عند انقطاع النت
  e.respondWith(
    fetch(e.request).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request).then((r) => r || (isContent ? Response.error() : caches.match('index.html'))))
  );
});

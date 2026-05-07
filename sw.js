// ═══ Service Worker — نظام الأعمال الذكي PWA ═══
const CACHE_NAME = 'business-pro-v138';
const STATIC_CACHE = 'static-v138';

// الملفات الأساسية للتخزين المؤقت
const CORE_FILES = [
  './',
  './index.html',
  './manifest.json',
];

// المكتبات الخارجية
const CDN_URLS = [
  'https://fonts.googleapis.com/css2?family=Tajawal:wght@300;400;500;700;900&family=IBM+Plex+Mono:wght@400;500&display=swap',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js',
  'https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js',
];

// ── تثبيت الـ Service Worker ──
self.addEventListener('install', (event) => {
  console.log('[SW] Installing v138...');
  event.waitUntil(
    (async () => {
      // تخزين الملفات الأساسية
      const coreCache = await caches.open(CACHE_NAME);
      try {
        await coreCache.addAll(CORE_FILES);
      } catch (e) {
        console.warn('[SW] Core files cache failed:', e);
      }

      // تخزين مكتبات CDN بشكل منفصل
      const staticCache = await caches.open(STATIC_CACHE);
      const cdnPromises = CDN_URLS.map(url =>
        fetch(url, { mode: 'cors' })
          .then(res => { if (res.ok) staticCache.put(url, res); })
          .catch(() => console.warn('[SW] Could not cache:', url))
      );
      await Promise.allSettled(cdnPromises);

      await self.skipWaiting();
      console.log('[SW] Installed ✅');
    })()
  );
});

// ── التفعيل وتنظيف الكاشات القديمة ──
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating...');
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter(key => key !== CACHE_NAME && key !== STATIC_CACHE)
          .map(key => caches.delete(key))
      );
      await self.clients.claim();
      console.log('[SW] Activated ✅');
    })()
  );
});

// ── استراتيجية الـ Fetch ──
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // تجاهل طلبات non-GET
  if (request.method !== 'GET') return;

  // تجاهل chrome-extension وغيره
  if (!['http:', 'https:'].includes(url.protocol)) return;

  event.respondWith(
    (async () => {
      // 1. هل الملف موجود في الكاش؟
      const cachedResponse = await caches.match(request);
      
      // 2. إذا offline وعندنا كاش — رجّع الكاش
      if (!navigator.onLine && cachedResponse) {
        return cachedResponse;
      }

      // 3. حاول جلب من الشبكة
      try {
        const networkResponse = await fetch(request);
        
        // خزّن الاستجابة الناجحة في الكاش
        if (networkResponse && networkResponse.status === 200) {
          const cache = await caches.open(
            url.hostname === location.hostname ? CACHE_NAME : STATIC_CACHE
          );
          cache.put(request, networkResponse.clone());
        }
        
        return networkResponse;
      } catch (err) {
        // الشبكة فشلت — استخدم الكاش إذا موجود
        if (cachedResponse) return cachedResponse;

        // للـ HTML pages — رجّع الصفحة الرئيسية
        if (request.destination === 'document') {
          const mainPage = await caches.match('./index.html');
          if (mainPage) return mainPage;
        }

        // لا يوجد شيء
        return new Response(
          `<!DOCTYPE html><html dir="rtl"><body style="font-family:Tajawal,sans-serif;text-align:center;padding:60px;background:#080d1a;color:#f1f5f9">
            <div style="font-size:60px">📵</div>
            <h2>لا يوجد اتصال بالإنترنت</h2>
            <p style="color:#94a3b8">تحقق من الاتصال وحاول مجدداً</p>
            <button onclick="location.reload()" style="background:#3b82f6;color:#fff;border:none;padding:12px 28px;border-radius:99px;font-family:Tajawal,sans-serif;font-size:16px;cursor:pointer;margin-top:20px">إعادة المحاولة</button>
          </body></html>`,
          { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
      }
    })()
  );
});

// ── Background Sync للبيانات المعلقة ──
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-data') {
    console.log('[SW] Background sync triggered');
  }
});

console.log('[SW] نظام الأعمال الذكي — Service Worker v138 جاهز');

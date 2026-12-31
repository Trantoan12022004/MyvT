/// <reference lib="webworker" />
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<{ url: string; revision: string | null }>;
};

interface PushNotificationPayload {
  title?: string;
  body?: string;
  url?: string;
  tag?: string;
}

// 1. Tự động kích hoạt phiên bản Service Worker mới ngay lập tức
self.addEventListener('install', () => {
  void self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// 2. Đăng ký lắng nghe Web Push ĐẦU TIÊN (trước Workbox) để không bao giờ bị lỗi cache chặn thông báo
self.addEventListener('push', (event) => {
  let payload: PushNotificationPayload = {
    title: 'ToanvMy — Có món hoặc điểm chơi mới!',
    body: 'Mở Túi thần kỳ xem ngay nhé!',
    url: '/',
  };

  if (event.data) {
    try {
      const parsed = event.data.json() as PushNotificationPayload;
      payload = { ...payload, ...parsed };
    } catch {
      payload.body = event.data.text();
    }
  }

  const options: NotificationOptions & { renotify?: boolean; vibrate?: number[] } = {
    body: payload.body || '',
    icon: '/assets/doraemon/pwa-icon-512.png',
    badge: '/assets/doraemon/golden-bell.png',
    tag: payload.tag || `myvt-${Date.now()}`,
    renotify: true,
    vibrate: [180, 80, 180],
    data: { url: payload.url || '/' },
  };

  event.waitUntil(self.registration.showNotification(payload.title || 'ToanvMy', options));
});

// 3. Bấm vào thông báo sẽ mở thẳng ứng dụng MyvT
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data as { url?: string } | undefined)?.url || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          return client.focus();
        }
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});

// 4. Khử trùng manifest theo URL & bọc try/catch an toàn để không bao giờ gây crash Service Worker
try {
  cleanupOutdatedCaches();
  const rawManifest = self.__WB_MANIFEST;
  const dedupedMap = new Map<string, { url: string; revision: string | null }>();
  for (const entry of rawManifest) {
    const existing = dedupedMap.get(entry.url);
    // Ưu tiên bản ghi có mã revision hash thay vì null
    if (!existing || (!existing.revision && entry.revision)) {
      dedupedMap.set(entry.url, entry);
    }
  }
  precacheAndRoute(Array.from(dedupedMap.values()));
} catch {
  // Bỏ qua lỗi precache để Web Push vẫn hoạt động ổn định 100%
}

/// <reference lib="webworker" />
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<{ url: string; revision: string | null }>;
};

// Tự động kích hoạt phiên bản Service Worker mới ngay lập tức
self.addEventListener('install', () => {
  void self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

interface PushNotificationPayload {
  title?: string;
  body?: string;
  url?: string;
  tag?: string;
}

// Lắng nghe sự kiện Web Push khi người kia thêm quán hoặc món ăn mới
self.addEventListener('push', (event) => {
  let payload: PushNotificationPayload = {
    title: 'MyvT — Có món ngon mới!',
    body: 'Vào Túi thần kỳ xem quán mới thêm ngay nhé!',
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

  event.waitUntil(
    self.registration.showNotification(payload.title || 'MyvT', {
      body: payload.body || '',
      icon: '/assets/doraemon/pwa-icon-512.png',
      badge: '/assets/doraemon/golden-bell.png',
      tag: payload.tag || 'myvt-new-spot',
      data: { url: payload.url || '/' },
    })
  );
});

// Bấm vào thông báo sẽ mở thẳng ứng dụng MyvT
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

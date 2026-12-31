// Client đăng ký & quản lý Web Push Notification miễn phí (hỗ trợ Android Chrome PWA & iOS 16.4+ PWA)

export type PushState = 'unsupported' | 'denied' | 'subscribed' | 'unsubscribed';

function base64UrlToUint8Array(base64Url: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const buffer = new ArrayBuffer(raw.length);
  const output = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i += 1) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

function uint8ArraysEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

// Đảm bảo Service Worker đã đăng ký, cập nhật bản mới nhất và không bị treo vô hạn
async function getActiveSwRegistration(): Promise<ServiceWorkerRegistration> {
  let reg = await navigator.serviceWorker.getRegistration('/');
  if (!reg) {
    reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  } else {
    void reg.update().catch(() => undefined);
  }

  const ready = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<ServiceWorkerRegistration>((_, reject) =>
      window.setTimeout(() => reject(new Error('Service Worker kích hoạt quá lâu')), 8000)
    ),
  ]);

  return ready;
}

export async function getPushState(): Promise<PushState> {
  if (!isWebPushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';

  try {
    const reg = await getActiveSwRegistration();
    const sub = await reg.pushManager.getSubscription();
    return sub ? 'subscribed' : 'unsubscribed';
  } catch {
    return 'unsubscribed';
  }
}

// Tự đồng bộ lại subscription hiện có lên D1 mỗi khi mở app (tránh mất kết nối sau khi đổi máy/cập nhật SW)
export async function syncExistingPushSubscription(userName: string): Promise<void> {
  if (!isWebPushSupported() || Notification.permission !== 'granted') return;
  try {
    const reg = await getActiveSwRegistration();
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return;
    const json = sub.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return;
    await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        endpoint: json.endpoint,
        keys: json.keys,
        userName,
      }),
    });
  } catch {
    // Bỏ qua lỗi mạng nền
  }
}

export async function enablePushNotifications(userName: string): Promise<PushState> {
  if (!isWebPushSupported()) return 'unsupported';

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return permission === 'denied' ? 'denied' : 'unsubscribed';
  }

  const keyRes = await fetch('/api/push/vapid-key');
  if (!keyRes.ok) {
    throw new Error('Máy chủ chưa bật khóa thông báo VAPID');
  }
  const { publicKey } = (await keyRes.json()) as { publicKey: string };
  const expectedKeyBytes = base64UrlToUint8Array(publicKey);

  const reg = await getActiveSwRegistration();
  let subscription = await reg.pushManager.getSubscription();

  // Nếu subscription cũ đang dùng khóa VAPID khác -> hủy và đăng ký mới
  if (subscription?.options?.applicationServerKey) {
    const currentKey = new Uint8Array(subscription.options.applicationServerKey);
    if (!uint8ArraysEqual(currentKey, expectedKeyBytes)) {
      await subscription.unsubscribe().catch(() => undefined);
      subscription = null;
    }
  }

  if (!subscription) {
    subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: expectedKeyBytes,
    });
  }

  const json = subscription.toJSON();
  const saveRes = await fetch('/api/push/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      endpoint: json.endpoint,
      keys: json.keys,
      userName,
    }),
  });

  if (!saveRes.ok) {
    throw new Error('Không thể lưu đăng ký thông báo lên máy chủ');
  }

  return 'subscribed';
}

export async function disablePushNotifications(): Promise<PushState> {
  if (!isWebPushSupported()) return 'unsupported';

  try {
    const reg = await getActiveSwRegistration();
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await fetch('/api/push/subscribe', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: sub.endpoint }),
      }).catch(() => undefined);
      await sub.unsubscribe();
    }
  } catch {
    // Bỏ qua lỗi khi đã hủy trước đó
  }

  return 'unsubscribed';
}

export async function sendTestPush(userName: string): Promise<{ sent: number; failed: number }> {
  // Đảm bảo thiết bị hiện tại đã đồng bộ subscription mới nhất trước khi gửi thử
  await syncExistingPushSubscription(userName);
  const res = await fetch('/api/push/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userName }),
  });
  if (!res.ok) {
    throw new Error('Không thể gửi thông báo thử lúc này');
  }
  const data = (await res.json()) as { sent?: number; failed?: number };
  return { sent: data.sent ?? 0, failed: data.failed ?? 0 };
}

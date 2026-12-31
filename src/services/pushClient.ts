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

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export async function getPushState(): Promise<PushState> {
  if (!isWebPushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';

  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    return sub ? 'subscribed' : 'unsubscribed';
  } catch {
    return 'unsubscribed';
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

  const reg = await navigator.serviceWorker.ready;
  let subscription = await reg.pushManager.getSubscription();
  if (!subscription) {
    subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: base64UrlToUint8Array(publicKey),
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
    const reg = await navigator.serviceWorker.ready;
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

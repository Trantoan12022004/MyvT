import { Env, errorResponse, jsonResponse } from '../_types';

interface SubscribeBody {
  endpoint?: string;
  keys?: {
    p256dh?: string;
    auth?: string;
  };
  userName?: string;
}

// POST /api/push/subscribe — Lưu đăng ký nhận thông báo của điện thoại vào Cloudflare D1
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  try {
    const body = (await request.json()) as SubscribeBody;
    const endpoint = body.endpoint?.trim() ?? '';
    const p256dh = body.keys?.p256dh?.trim() ?? '';
    const auth = body.keys?.auth?.trim() ?? '';
    const userName = body.userName?.trim() ?? '';

    if (!endpoint || !p256dh || !auth) {
      return errorResponse('Thiếu thông tin đăng ký Web Push hợp lệ', 400);
    }

    const now = Date.now();
    await env.DB.prepare(
      `INSERT INTO push_subscriptions (endpoint, p256dh, auth, user_name, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(endpoint) DO UPDATE SET
         p256dh = excluded.p256dh,
         auth = excluded.auth,
         user_name = excluded.user_name,
         updated_at = excluded.updated_at`
    )
      .bind(endpoint, p256dh, auth, userName, now, now)
      .run();

    return jsonResponse({ ok: true });
  } catch {
    return errorResponse('Không thể lưu đăng ký thông báo', 500);
  }
};

// DELETE /api/push/subscribe — Hủy đăng ký nhận thông báo cho thiết bị hiện tại
export const onRequestDelete: PagesFunction<Env> = async ({ request, env }) => {
  try {
    const body = (await request.json()) as { endpoint?: string };
    const endpoint = body.endpoint?.trim() ?? '';
    if (!endpoint) {
      return errorResponse('Thiếu endpoint cần hủy đăng ký', 400);
    }

    await env.DB.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?')
      .bind(endpoint)
      .run();

    return jsonResponse({ ok: true });
  } catch {
    return errorResponse('Không thể hủy đăng ký thông báo', 500);
  }
};

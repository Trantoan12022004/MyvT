import { Env, jsonResponse } from '../_types';
import { broadcastWebPush } from '../_webPush';

// POST /api/push/test — Gửi thông báo thử tới các điện thoại đã bật thông báo
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let sender = 'MyvT';
  try {
    const body = (await request.json()) as { userName?: string };
    if (body.userName?.trim()) sender = body.userName.trim();
  } catch {
    // Bỏ qua nếu không gửi body
  }

  const result = await broadcastWebPush(env, {
    title: `MyvT • Thông báo thử từ ${sender}!`,
    body: 'Chuông vàng Doraemon đã kết nối thành công — từ giờ có món mới sẽ báo ngay về máy 2 bạn!',
    url: '/',
    tag: 'myvt-test',
  });

  return jsonResponse({ ok: true, ...result });
};

import { Env, jsonResponse } from '../_types';
import { broadcastWebPush } from '../_webPush';

// POST /api/push/test — Gửi thông báo thử tới các điện thoại đã bật thông báo (dùng tag động để luôn kêu chuông & hiện banner)
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let sender = 'ToanvMy';
  try {
    const body = (await request.json()) as { userName?: string };
    if (body.userName?.trim()) sender = body.userName.trim();
  } catch {
    // Bỏ qua nếu không gửi body
  }

  const result = await broadcastWebPush(env, {
    title: `ToanvMy • Thông báo thử từ ${sender}`,
    body: 'Thông báo 2 máy đã kết nối thành công — từ giờ có quán ăn hoặc điểm đi chơi mới sẽ báo ngay!',
    url: '/',
    tag: `toanvmy-test-${Date.now()}`,
  });

  return jsonResponse({ ok: true, ...result });
};

import { Env, errorResponse, jsonResponse } from '../_types';

// GET /api/push/vapid-key — Trả khóa công khai VAPID để trình duyệt đăng ký nhận thông báo
export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const publicKey = env.VAPID_PUBLIC_KEY?.trim() ?? '';
  if (!publicKey) {
    return errorResponse('Chưa cấu hình VAPID_PUBLIC_KEY trên server', 503);
  }
  return jsonResponse({ publicKey });
};

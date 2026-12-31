import { Env, jsonResponse } from './_types';

// Endpoint xác thực nhanh mã phòng (đã được _middleware.ts kiểm tra trước khi vào đây)
export const onRequestGet: PagesFunction<Env> = async () => {
  return jsonResponse({ ok: true });
};

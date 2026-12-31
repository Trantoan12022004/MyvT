import { CORS_HEADERS, Env, errorResponse } from './_types';

// So sánh chuỗi hằng thời gian cơ bản cho mã phòng bí mật
function safeCompare(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

// Middleware kiểm tra CORS và xác thực header X-Room-Key cho toàn bộ /api/*
export const onRequest: PagesFunction<Env> = async (context) => {
  const { request, env, next } = context;

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const configuredKey = env.MYVT_ROOM_KEY?.trim();
  if (!configuredKey) {
    return errorResponse('Chưa cấu hình biến môi trường MYVT_ROOM_KEY trên server', 500);
  }

  const incomingKey = request.headers.get('X-Room-Key')?.trim() ?? '';
  if (!incomingKey || !safeCompare(incomingKey, configuredKey)) {
    return errorResponse('Mã phòng bí mật không chính xác', 401);
  }

  const response = await next();
  const nextHeaders = new Headers(response.headers);
  Object.entries(CORS_HEADERS).forEach(([key, value]) => {
    nextHeaders.set(key, value);
  });

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: nextHeaders,
  });
};

import { CORS_HEADERS, Env } from './_types';

// Middleware bật CORS cho toàn bộ /api/* (đã bỏ yêu cầu mã phòng theo yêu cầu người dùng)
export const onRequest: PagesFunction<Env> = async (context) => {
  const { request, next } = context;

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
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

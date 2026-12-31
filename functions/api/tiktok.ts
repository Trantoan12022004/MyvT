import { handleAnalyzeLinkRequest } from './analyze-link';
import { Env } from './_types';

// Giữ endpoint /api/tiktok tương thích ngược — chuyển thẳng qua bộ phân tích AI đa link mới
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  return handleAnalyzeLinkRequest(request, env);
};

import { buildUpsertSpotStatements, SpotPayload } from '../_spotMapper';
import { Env, errorResponse, jsonResponse } from '../_types';

// PUT /api/spots/:id — Cập nhật chi tiết quán ăn & danh sách món
export const onRequestPut: PagesFunction<Env> = async ({ params, request, env }) => {
  const spotId = String(params.id ?? '').trim();
  if (!spotId) {
    return errorResponse('Thiếu mã quán cần cập nhật', 400);
  }

  try {
    const body = (await request.json()) as Partial<SpotPayload>;
    if (!body.name?.trim()) {
      return errorResponse('Tên quán không được để trống', 400);
    }

    const nowMs = Date.now();
    const payload: SpotPayload = {
      ...body,
      id: spotId,
      name: body.name.trim(),
      updatedAt: body.updatedAt ?? nowMs,
    };

    const statements = buildUpsertSpotStatements(env.DB, payload, nowMs);
    await env.DB.batch(statements);

    return jsonResponse({ ok: true, id: spotId, updatedAt: payload.updatedAt });
  } catch {
    return errorResponse('Không thể cập nhật thông tin quán', 500);
  }
};

// DELETE /api/spots/:id — Xóa quán ăn (món ăn liên quan sẽ tự xóa theo CASCADE)
export const onRequestDelete: PagesFunction<Env> = async ({ params, env }) => {
  const spotId = String(params.id ?? '').trim();
  if (!spotId) {
    return errorResponse('Thiếu mã quán cần xóa', 400);
  }

  try {
    await env.DB.batch([
      env.DB.prepare('DELETE FROM dishes WHERE spot_id = ?').bind(spotId),
      env.DB.prepare('DELETE FROM spots WHERE id = ?').bind(spotId),
    ]);

    return jsonResponse({ ok: true, id: spotId });
  } catch {
    return errorResponse('Không thể xóa quán ăn này', 500);
  }
};

import { buildUpsertSpotStatements, SpotPayload } from '../_spotMapper';
import { Env, errorResponse, jsonResponse } from '../_types';
import { broadcastWebPush } from '../_webPush';

// PUT /api/spots/:id — Tạo mới hoặc cập nhật quán ăn & gửi Web Push nếu có quán mới / món mới
export const onRequestPut: PagesFunction<Env> = async ({ params, request, env, waitUntil }) => {
  const spotId = String(params.id ?? '').trim();
  if (!spotId) {
    return errorResponse('Thiếu mã quán cần cập nhật', 400);
  }

  try {
    const body = (await request.json()) as Partial<SpotPayload>;
    if (!body.name?.trim()) {
      return errorResponse('Tên quán không được để trống', 400);
    }

    // Kiểm tra quán cũ và số lượng món hiện có trước khi ghi để biết có phải quán mới / món mới không
    const existingSpot = await env.DB.prepare('SELECT id FROM spots WHERE id = ?')
      .bind(spotId)
      .first();
    const existingDishCountRow = (await env.DB.prepare(
      'SELECT COUNT(*) AS cnt FROM dishes WHERE spot_id = ?'
    )
      .bind(spotId)
      .first()) as { cnt?: number } | null;
    const prevDishCount = Number(existingDishCountRow?.cnt ?? 0);

    const nowMs = Date.now();
    const payload: SpotPayload = {
      ...body,
      id: spotId,
      name: body.name.trim(),
      updatedAt: body.updatedAt ?? nowMs,
    };

    const statements = buildUpsertSpotStatements(env.DB, payload, nowMs);
    await env.DB.batch(statements);

    const nextDishes = (payload.dishes ?? []).filter((d) => Boolean(d?.name?.trim()));
    const actor = payload.addedBy?.trim() || 'Túi thần kỳ';

    if (!existingSpot) {
      // Quán hoàn toàn mới -> gửi thông báo tới máy 2 người
      const firstDish = nextDishes[0]?.name?.trim();
      const bodyParts = [
        payload.name,
        firstDish ? `Món: ${firstDish}` : '',
        payload.address?.trim() || '',
      ].filter(Boolean);

      waitUntil(
        broadcastWebPush(env, {
          title: `MyvT • ${actor} vừa thêm quán mới!`,
          body: bodyParts.join(' • '),
          url: '/',
          tag: `spot-${spotId}`,
        })
      );
    } else if (nextDishes.length > prevDishCount) {
      // Vừa thêm món mới vào quán đã lưu -> gửi thông báo món mới
      const newestDish = nextDishes[nextDishes.length - 1]?.name?.trim() || '';
      waitUntil(
        broadcastWebPush(env, {
          title: `MyvT • Có món mới tại ${payload.name}!`,
          body: newestDish
            ? `${newestDish}${payload.address ? ` • ${payload.address}` : ''}`
            : payload.name,
          url: '/',
          tag: `dish-${spotId}`,
        })
      );
    }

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

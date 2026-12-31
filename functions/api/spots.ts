import {
  buildUpsertSpotStatements,
  DishRow,
  mapRowsToSpots,
  SpotPayload,
  SpotRow,
} from './_spotMapper';
import { Env, errorResponse, jsonResponse } from './_types';
import { broadcastWebPush } from './_webPush';

// GET /api/spots — Lấy toàn bộ danh sách quán kèm món ăn (mới cập nhật xếp trước)
export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  try {
    const [spotsResult, dishesResult] = await env.DB.batch([
      env.DB.prepare('SELECT * FROM spots ORDER BY updated_at DESC'),
      env.DB.prepare('SELECT * FROM dishes ORDER BY created_at ASC'),
    ]);

    const spotRows = (spotsResult.results ?? []) as unknown as SpotRow[];
    const dishRows = (dishesResult.results ?? []) as unknown as DishRow[];

    return jsonResponse({ spots: mapRowsToSpots(spotRows, dishRows) });
  } catch {
    return errorResponse('Không thể đọc danh sách quán từ cơ sở dữ liệu', 500);
  }
};

// POST /api/spots — Thêm mới quán ăn & tự động gửi thông báo Web Push tới máy 2 người
export const onRequestPost: PagesFunction<Env> = async ({ request, env, waitUntil }) => {
  try {
    const body = (await request.json()) as Partial<SpotPayload>;
    if (!body.name?.trim()) {
      return errorResponse('Tên quán không được để trống', 400);
    }

    const nowMs = Date.now();
    const payload: SpotPayload = {
      ...body,
      id: body.id?.trim() || crypto.randomUUID(),
      name: body.name.trim(),
      createdAt: body.createdAt ?? nowMs,
      updatedAt: body.updatedAt ?? nowMs,
    };

    const existing = await env.DB.prepare('SELECT id FROM spots WHERE id = ?')
      .bind(payload.id)
      .first();

    const statements = buildUpsertSpotStatements(env.DB, payload, nowMs);
    await env.DB.batch(statements);

    // Nếu là quán / điểm chơi mới thêm -> gửi Web Push trực tiếp (timeout an toàn 5s) tới máy 2 người
    let pushSent = 0;
    if (!existing) {
      const actor = payload.addedBy?.trim() || 'Túi thần kỳ';
      const isHangout = payload.domain === 'hangout';
      const firstItem = payload.dishes?.[0]?.name?.trim();
      const bodyParts = [
        payload.name,
        firstItem ? `${isHangout ? 'Hoạt động' : 'Món'}: ${firstItem}` : '',
        payload.address?.trim() || '',
      ].filter(Boolean);

      const pushPromise = broadcastWebPush(env, {
        title: isHangout
          ? `ToanvMy • ${actor} vừa lưu điểm đi chơi mới`
          : `ToanvMy • ${actor} vừa thêm quán ăn mới`,
        body: bodyParts.join(' • '),
        url: '/',
        tag: `spot-${payload.id}-${nowMs}`,
      });
      waitUntil(pushPromise);
      try {
        const res = await Promise.race([
          pushPromise,
          new Promise<{ sent: number; failed: number }>((resolve) =>
            setTimeout(() => resolve({ sent: 0, failed: 0 }), 4500)
          ),
        ]);
        pushSent = res.sent;
      } catch {
        // Không làm lỗi thao tác lưu quán
      }
    }

    return jsonResponse(
      { ok: true, id: payload.id, updatedAt: payload.updatedAt, pushSent },
      201
    );
  } catch {
    return errorResponse('Không thể lưu quán ăn vào cơ sở dữ liệu', 500);
  }
};

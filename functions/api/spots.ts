import {
  buildUpsertSpotStatements,
  DishRow,
  mapRowsToSpots,
  SpotPayload,
  SpotRow,
} from './_spotMapper';
import { Env, errorResponse, jsonResponse } from './_types';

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

// POST /api/spots — Thêm mới hoặc cập nhật quán ăn kèm danh sách món
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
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

    const statements = buildUpsertSpotStatements(env.DB, payload, nowMs);
    await env.DB.batch(statements);

    return jsonResponse({ ok: true, id: payload.id, updatedAt: payload.updatedAt }, 201);
  } catch {
    return errorResponse('Không thể lưu quán ăn vào cơ sở dữ liệu', 500);
  }
};

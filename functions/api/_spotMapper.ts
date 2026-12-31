// Bộ chuyển đổi dữ liệu giữa D1 SQLite (snake_case) và payload API (camelCase)

export interface SpotRow {
  id: string;
  name: string;
  address: string;
  lat: number | null;
  lng: number | null;
  domain?: string;
  source_platform?: string;
  category: string;
  status: string;
  price_range: string;
  tiktok_url: string;
  tiktok_author: string;
  tiktok_caption: string;
  tiktok_thumbnail: string;
  custom_photo: string;
  overall_rating: number;
  tags_json: string;
  added_by: string;
  last_eaten_at: number | null;
  created_at: number;
  updated_at: number;
}

export interface DishRow {
  id: string;
  spot_id: string;
  name: string;
  price_vnd: number | null;
  note: string;
  rating: number;
  tried: number;
  created_at: number;
}

export interface DishPayload {
  id: string;
  spotId?: string;
  name: string;
  priceVnd?: number;
  note?: string;
  rating?: number;
  tried?: boolean;
  createdAt?: number;
}

export interface SpotPayload {
  id: string;
  name: string;
  address?: string;
  lat?: number | null;
  lng?: number | null;
  domain?: string;
  sourcePlatform?: string;
  category?: string;
  status?: string;
  priceRange?: string;
  tiktokUrl?: string;
  tiktokAuthor?: string;
  tiktokCaption?: string;
  tiktokThumbnail?: string;
  customPhoto?: string;
  overallRating?: number;
  tags?: string[];
  addedBy?: string;
  lastEatenAt?: number | null;
  createdAt?: number;
  updatedAt?: number;
  dishes?: DishPayload[];
}

function parseTags(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

function inferPlatform(url: string, explicit?: string): string {
  if (explicit?.trim()) return explicit.trim();
  const u = (url || '').toLowerCase();
  if (!u) return 'manual';
  if (u.includes('tiktok.com')) return 'tiktok';
  if (u.includes('threads.com') || u.includes('threads.net')) return 'threads';
  if (u.includes('facebook.com') || u.includes('fb.watch') || u.includes('fb.com')) {
    return 'facebook';
  }
  if (u.includes('instagram.com')) return 'instagram';
  if (u.includes('google.com/maps') || u.includes('maps.app.goo.gl')) return 'maps';
  return /^https?:\/\//i.test(u) ? 'web' : 'manual';
}

export function mapRowsToSpots(spotRows: SpotRow[], dishRows: DishRow[]) {
  const dishesBySpot = new Map<string, DishPayload[]>();
  for (const dish of dishRows) {
    const list = dishesBySpot.get(dish.spot_id) ?? [];
    list.push({
      id: dish.id,
      spotId: dish.spot_id,
      name: dish.name,
      priceVnd: dish.price_vnd ?? undefined,
      note: dish.note ?? '',
      rating: dish.rating ?? 0,
      tried: Boolean(dish.tried),
      createdAt: dish.created_at,
    });
    dishesBySpot.set(dish.spot_id, list);
  }

  return spotRows.map((row) => ({
    id: row.id,
    name: row.name,
    address: row.address ?? '',
    lat: row.lat ?? null,
    lng: row.lng ?? null,
    domain: row.domain === 'hangout' ? 'hangout' : 'food',
    sourcePlatform: inferPlatform(row.tiktok_url ?? '', row.source_platform),
    category: row.category || 'other',
    status: row.status === 'visited' ? 'visited' : 'wishlist',
    priceRange: row.price_range ?? '',
    tiktokUrl: row.tiktok_url ?? '',
    tiktokAuthor: row.tiktok_author ?? '',
    tiktokCaption: row.tiktok_caption ?? '',
    tiktokThumbnail: row.tiktok_thumbnail ?? '',
    customPhoto: row.custom_photo ?? '',
    overallRating: row.overall_rating ?? 0,
    tags: parseTags(row.tags_json),
    addedBy: row.added_by ?? '',
    lastEatenAt: row.last_eaten_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    dishes: dishesBySpot.get(row.id) ?? [],
  }));
}

// Tạo tập câu lệnh batch để lưu nguyên tử quán/điểm chơi + danh sách món/hoạt động vào D1
export function buildUpsertSpotStatements(
  db: D1Database,
  payload: SpotPayload,
  nowMs: number
): D1PreparedStatement[] {
  const spotId = payload.id;
  const createdAt = payload.createdAt ?? nowMs;
  const updatedAt = payload.updatedAt ?? nowMs;
  const domain = payload.domain === 'hangout' ? 'hangout' : 'food';
  const sourcePlatform = inferPlatform(payload.tiktokUrl ?? '', payload.sourcePlatform);

  const upsertSpot = db
    .prepare(
      `INSERT INTO spots (
        id, name, address, lat, lng, domain, source_platform, category, status, price_range,
        tiktok_url, tiktok_author, tiktok_caption, tiktok_thumbnail, custom_photo,
        overall_rating, tags_json, added_by, last_eaten_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        address = excluded.address,
        lat = excluded.lat,
        lng = excluded.lng,
        domain = excluded.domain,
        source_platform = excluded.source_platform,
        category = excluded.category,
        status = excluded.status,
        price_range = excluded.price_range,
        tiktok_url = excluded.tiktok_url,
        tiktok_author = excluded.tiktok_author,
        tiktok_caption = excluded.tiktok_caption,
        tiktok_thumbnail = excluded.tiktok_thumbnail,
        custom_photo = excluded.custom_photo,
        overall_rating = excluded.overall_rating,
        tags_json = excluded.tags_json,
        added_by = excluded.added_by,
        last_eaten_at = excluded.last_eaten_at,
        updated_at = excluded.updated_at`
    )
    .bind(
      spotId,
      payload.name.trim(),
      payload.address?.trim() ?? '',
      payload.lat ?? null,
      payload.lng ?? null,
      domain,
      sourcePlatform,
      payload.category ?? 'other',
      payload.status === 'visited' ? 'visited' : 'wishlist',
      payload.priceRange?.trim() ?? '',
      payload.tiktokUrl?.trim() ?? '',
      payload.tiktokAuthor?.trim() ?? '',
      payload.tiktokCaption?.trim() ?? '',
      payload.tiktokThumbnail?.trim() ?? '',
      payload.customPhoto ?? '',
      payload.overallRating ?? 0,
      JSON.stringify(payload.tags ?? []),
      payload.addedBy?.trim() ?? '',
      payload.lastEatenAt ?? null,
      createdAt,
      updatedAt
    );

  const statements: D1PreparedStatement[] = [
    upsertSpot,
    db.prepare('DELETE FROM dishes WHERE spot_id = ?').bind(spotId),
  ];

  const dishes = Array.isArray(payload.dishes) ? payload.dishes : [];
  for (const dish of dishes) {
    if (!dish.name?.trim()) continue;
    statements.push(
      db
        .prepare(
          `INSERT INTO dishes (id, spot_id, name, price_vnd, note, rating, tried, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          dish.id || crypto.randomUUID(),
          spotId,
          dish.name.trim(),
          dish.priceVnd ?? null,
          dish.note?.trim() ?? '',
          dish.rating ?? 0,
          dish.tried ? 1 : 0,
          dish.createdAt ?? nowMs
        )
    );
  }

  return statements;
}

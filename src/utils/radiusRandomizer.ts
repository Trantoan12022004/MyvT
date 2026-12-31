import { Dish, FoodCategory, Spot, SpotStatus } from '@/types/models';

export interface GeoPoint {
  lat: number;
  lng: number;
}

export type RandomMode = 'dish' | 'spot';

export type PriceTier = 'all' | 'budget' | 'mid' | 'premium';

export interface RandomFilterCriteria {
  center: GeoPoint | null;
  radiusKm: number | null; // null = không giới hạn khoảng cách
  mode: RandomMode;
  status: SpotStatus | 'all';
  categories: FoodCategory[]; // rỗng = tất cả nhóm món
  priceTier?: PriceTier;
  avoidRecentDays: number; // mặc định 7 ngày (0 = tắt lọc chống lặp)
  nowMs?: number;
}

export interface RandomCandidate {
  spot: Spot;
  dish?: Dish;
  distanceKm: number | null;
}

const EARTH_RADIUS_KM = 6371;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Tính khoảng cách đường chim bay giữa 2 tọa độ bằng công thức Haversine (km)
export function haversineDistanceKm(a: GeoPoint, b: GeoPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);

  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;

  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

// Định dạng khoảng cách thân thiện (vd: "450 m" hoặc "2.4 km")
export function formatDistanceKm(distanceKm: number | null): string {
  if (distanceKm === null || !Number.isFinite(distanceKm)) return '';
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m`;
  }
  return `${distanceKm.toFixed(1)} km`;
}

// Tách tọa độ (lat, lng) từ đường dẫn Google Maps phổ biến
export function parseGoogleMapsCoords(input: string): GeoPoint | null {
  const text = input.trim();
  if (!text) return null;

  // Dạng @10.776889,106.700806 hoặc !3d10.776889!4d106.700806 hoặc q=10.776889,106.700806
  const patterns = [
    /@(-?\d+\.\d+),(-?\d+\.\d+)/,
    /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,
    /[?&](?:q|ll|query)=(-?\d+\.\d+)[,%20+]+(-?\d+\.\d+)/,
    /^(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)$/,
  ];

  for (const regex of patterns) {
    const match = text.match(regex);
    if (!match) continue;
    const lat = Number(match[1]);
    const lng = Number(match[2]);
    if (
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180
    ) {
      return { lat, lng };
    }
  }

  return null;
}

// Ước lượng mức giá trung bình (nghìn đồng) từ chuỗi priceRange (vd: "35k-55k" -> 45)
export function parseAveragePriceK(priceRange: string): number | null {
  const matches = priceRange.match(/\d+/g);
  if (!matches || matches.length === 0) return null;

  const numbers = matches
    .map((token) => Number(token))
    .filter((n) => Number.isFinite(n) && n > 0)
    .map((n) => (n >= 1000 ? n / 1000 : n));

  if (numbers.length === 0) return null;
  const sum = numbers.reduce((acc, val) => acc + val, 0);
  return sum / numbers.length;
}

function matchesPriceTier(priceRange: string, tier: PriceTier): boolean {
  if (tier === 'all') return true;
  const avgK = parseAveragePriceK(priceRange);
  if (avgK === null) return false;

  if (tier === 'budget') return avgK <= 50;
  if (tier === 'mid') return avgK > 50 && avgK <= 150;
  return avgK > 150;
}

// Lọc danh sách ứng viên (món ăn hoặc quán ăn) theo bán kính, trạng thái, nhóm món, tầm giá & chống lặp 7 ngày
export function filterRandomCandidates(
  spots: Spot[],
  criteria: RandomFilterCriteria
): RandomCandidate[] {
  const now = criteria.nowMs ?? Date.now();
  const cutoffMs =
    criteria.avoidRecentDays > 0 ? now - criteria.avoidRecentDays * MS_PER_DAY : null;
  const priceTier = criteria.priceTier ?? 'all';

  const candidates: RandomCandidate[] = [];

  for (const spot of spots) {
    // 1. Lọc trạng thái Muốn đi / Đã ăn
    if (criteria.status !== 'all' && spot.status !== criteria.status) continue;

    // 2. Lọc nhóm món
    if (criteria.categories.length > 0 && !criteria.categories.includes(spot.category)) {
      continue;
    }

    // 3. Lọc tầm giá
    if (!matchesPriceTier(spot.priceRange, priceTier)) {
      continue;
    }

    // 4. Tránh lặp quán mới ăn trong N ngày gần đây
    if (cutoffMs !== null && spot.lastEatenAt !== null && spot.lastEatenAt >= cutoffMs) {
      continue;
    }

    // 5. Tính khoảng cách và lọc theo bán kính
    let distanceKm: number | null = null;
    if (criteria.center && spot.lat !== null && spot.lng !== null) {
      distanceKm = haversineDistanceKm(criteria.center, { lat: spot.lat, lng: spot.lng });
    }

    if (criteria.radiusKm !== null) {
      if (distanceKm === null || distanceKm > criteria.radiusKm) continue;
    }

    // 6. Tách thành từng món nếu đang ở chế độ Random Món ăn
    if (criteria.mode === 'dish' && spot.dishes.length > 0) {
      for (const dish of spot.dishes) {
        candidates.push({ spot, dish, distanceKm });
      }
    } else {
      candidates.push({ spot, distanceKm });
    }
  }

  return candidates;
}

// Bốc ngẫu nhiên 1 ứng viên (hỗ trợ truyền rng để Unit Test tái lập chính xác)
export function pickRandomCandidate(
  candidates: RandomCandidate[],
  rng: () => number = Math.random
): RandomCandidate | null {
  if (candidates.length === 0) return null;
  const index = Math.floor(rng() * candidates.length);
  return candidates[Math.min(Math.max(0, index), candidates.length - 1)];
}

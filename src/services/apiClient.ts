import { FoodCategory, Spot } from '@/types/models';
import { GeoPoint } from '@/utils/radiusRandomizer';

export interface TikTokExtractResult {
  resolvedUrl: string;
  caption: string;
  authorName: string;
  thumbnailUrl: string;
  suggestedName: string;
  suggestedAddress: string;
  suggestedDishes: string[];
  suggestedPriceRange: string;
  suggestedCategory: FoodCategory;
  suggestedLat: number | null;
  suggestedLng: number | null;
}

export interface GeocodeResult {
  displayName: string;
  lat: number;
  lng: number;
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

const API_BASE_STORAGE_KEY = 'myvt_api_base_url_v1';

// Đọc/lưu địa chỉ server Cloudflare Pages (hữu ích cho bản Android APK)
export function getStoredApiBaseUrl(): string {
  try {
    return (window.localStorage.getItem(API_BASE_STORAGE_KEY) ?? '').trim();
  } catch {
    return '';
  }
}

export function setStoredApiBaseUrl(url: string): void {
  try {
    const cleaned = url.trim().replace(/\/+$/, '');
    if (cleaned) {
      window.localStorage.setItem(API_BASE_STORAGE_KEY, cleaned);
    } else {
      window.localStorage.removeItem(API_BASE_STORAGE_KEY);
    }
  } catch {
    // Bỏ qua lỗi storage nếu không khả dụng
  }
}

// Ưu tiên URL người dùng cấu hình trong app (cho APK) -> biến môi trường -> relative /api
export function getApiBaseUrl(): string {
  const runtimeUrl = getStoredApiBaseUrl();
  if (runtimeUrl) {
    return runtimeUrl.replace(/\/+$/, '');
  }
  const configured = import.meta.env.VITE_API_BASE_URL?.trim() ?? '';
  return configured.replace(/\/+$/, '');
}

async function requestJson<T>(
  path: string,
  roomKey: string,
  init: RequestInit = {}
): Promise<T> {
  const url = `${getApiBaseUrl()}${path}`;
  const headers = new Headers(init.headers);
  headers.set('X-Room-Key', roomKey);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, { ...init, headers });
  const text = await response.text();
  let parsed: unknown = null;

  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const serverMsg =
      typeof parsed === 'object' && parsed !== null && 'error' in parsed
        ? String((parsed as { error: unknown }).error)
        : `Lỗi máy chủ (${response.status})`;
    throw new ApiError(serverMsg, response.status);
  }

  return parsed as T;
}

// Bộ hàm gọi API Cloudflare Pages Functions có gắn sẵn mã phòng X-Room-Key
export const apiClient = {
  verifyRoom(roomKey: string) {
    return requestJson<{ ok: boolean }>('/api/verify-room', roomKey, { method: 'GET' });
  },

  fetchSpots(roomKey: string) {
    return requestJson<{ spots: Spot[] }>('/api/spots', roomKey, { method: 'GET' });
  },

  createSpot(roomKey: string, spot: Spot) {
    return requestJson<{ ok: boolean; id: string; updatedAt: number }>('/api/spots', roomKey, {
      method: 'POST',
      body: JSON.stringify(spot),
    });
  },

  updateSpot(roomKey: string, spot: Spot) {
    return requestJson<{ ok: boolean; id: string; updatedAt: number }>(
      `/api/spots/${encodeURIComponent(spot.id)}`,
      roomKey,
      {
        method: 'PUT',
        body: JSON.stringify(spot),
      }
    );
  },

  deleteSpot(roomKey: string, spotId: string) {
    return requestJson<{ ok: boolean; id: string }>(
      `/api/spots/${encodeURIComponent(spotId)}`,
      roomKey,
      { method: 'DELETE' }
    );
  },

  extractTikTok(roomKey: string, tiktokUrl: string, nearCoords?: GeoPoint | null) {
    const params = new URLSearchParams({ url: tiktokUrl });
    if (nearCoords) {
      params.set('lat', String(nearCoords.lat));
      params.set('lng', String(nearCoords.lng));
    }
    return requestJson<TikTokExtractResult>(`/api/tiktok?${params.toString()}`, roomKey, {
      method: 'GET',
    });
  },

  geocodeAddress(roomKey: string, query: string, nearCoords?: GeoPoint | null) {
    const params = new URLSearchParams({ q: query });
    if (nearCoords) {
      params.set('lat', String(nearCoords.lat));
      params.set('lng', String(nearCoords.lng));
    }
    return requestJson<{ results: GeocodeResult[] }>(`/api/geocode?${params.toString()}`, roomKey, {
      method: 'GET',
    });
  },

  reverseGeocode(roomKey: string, lat: number, lng: number) {
    const params = new URLSearchParams({
      reverse: '1',
      lat: String(lat),
      lng: String(lng),
    });
    return requestJson<{ label: string }>(`/api/geocode?${params.toString()}`, roomKey, {
      method: 'GET',
    });
  },
};

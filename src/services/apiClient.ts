import { SourcePlatform, Spot, SpotCategory, SpotDomain } from '@/types/models';
import { GeoPoint } from '@/utils/radiusRandomizer';

export interface SuggestedDishPayload {
  name: string;
  priceVnd?: number;
  note?: string;
}

export interface LinkAnalyzeResult {
  sourcePlatform: SourcePlatform;
  resolvedUrl: string;
  caption: string;
  authorName: string;
  thumbnailUrl: string;
  suggestedDomain: SpotDomain;
  suggestedName: string;
  suggestedAddress: string;
  suggestedDishes: SuggestedDishPayload[];
  suggestedPriceRange: string;
  suggestedCategory: SpotCategory;
  suggestedSummary?: string;
  suggestedLat: number | null;
  suggestedLng: number | null;
  aiUsed?: boolean;
  mediaMode?: 'video' | 'images' | 'text';
  analyzedImagesCount?: number;
}

export type TikTokExtractResult = LinkAnalyzeResult;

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

async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, { ...init, headers });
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

// Bộ hàm gọi API Cloudflare Pages Functions trực tiếp cùng domain PWA
export const apiClient = {
  fetchSpots() {
    return requestJson<{ spots: Spot[] }>('/api/spots', { method: 'GET' });
  },

  createSpot(spot: Spot) {
    return requestJson<{ ok: boolean; id: string; updatedAt: number }>('/api/spots', {
      method: 'POST',
      body: JSON.stringify(spot),
    });
  },

  updateSpot(spot: Spot) {
    return requestJson<{ ok: boolean; id: string; updatedAt: number }>(
      `/api/spots/${encodeURIComponent(spot.id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(spot),
      }
    );
  },

  deleteSpot(spotId: string) {
    return requestJson<{ ok: boolean; id: string }>(
      `/api/spots/${encodeURIComponent(spotId)}`,
      { method: 'DELETE' }
    );
  },

  // Phân tích mọi loại link (TikTok video/ảnh, Threads ảnh/video, FB/IG, Maps, Web) bằng Gemini AI
  analyzeLink(rawUrl: string, nearCoords?: GeoPoint | null) {
    const params = new URLSearchParams({ url: rawUrl });
    if (nearCoords) {
      params.set('lat', String(nearCoords.lat));
      params.set('lng', String(nearCoords.lng));
    }
    return requestJson<LinkAnalyzeResult>(`/api/analyze-link?${params.toString()}`, {
      method: 'GET',
    });
  },

  extractTikTok(tiktokUrl: string, nearCoords?: GeoPoint | null) {
    return apiClient.analyzeLink(tiktokUrl, nearCoords);
  },

  geocodeAddress(query: string, nearCoords?: GeoPoint | null) {
    const params = new URLSearchParams({ q: query });
    if (nearCoords) {
      params.set('lat', String(nearCoords.lat));
      params.set('lng', String(nearCoords.lng));
    }
    return requestJson<{ results: GeocodeResult[] }>(`/api/geocode?${params.toString()}`, {
      method: 'GET',
    });
  },

  reverseGeocode(lat: number, lng: number) {
    const params = new URLSearchParams({
      reverse: '1',
      lat: String(lat),
      lng: String(lng),
    });
    return requestJson<{ label: string }>(`/api/geocode?${params.toString()}`, {
      method: 'GET',
    });
  },
};

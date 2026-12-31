import { Env, errorResponse, jsonResponse } from './_types';

export interface GeocodePlace {
  displayName: string;
  lat: number;
  lng: number;
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    name?: string;
    housenumber?: string;
    street?: string;
    district?: string;
    locality?: string;
    city?: string;
    state?: string;
    country?: string;
  };
}

function formatPhotonAddress(props: PhotonFeature['properties']): string {
  if (!props) return '';
  const streetLine = [props.housenumber, props.street].filter(Boolean).join(' ');
  const parts = [props.name, streetLine, props.district || props.locality, props.city || props.state]
    .filter((v): v is string => Boolean(v && v.trim()));
  return parts.filter((val, idx) => parts.indexOf(val) === idx).join(', ');
}

// Hàm dùng chung để tra cứu tọa độ từ địa chỉ (ưu tiên quanh vị trí GPS hiện tại của người dùng)
export async function forwardGeocode(
  query: string,
  nearLat?: number | null,
  nearLng?: number | null
): Promise<GeocodePlace[]> {
  const results: GeocodePlace[] = [];

  // 1. Ưu tiên Photon Komoot kèm tham số lat/lon để trả đúng khu vực người dùng đang đứng
  const biasParams =
    nearLat !== null &&
    nearLat !== undefined &&
    nearLng !== null &&
    nearLng !== undefined &&
    Number.isFinite(nearLat) &&
    Number.isFinite(nearLng)
      ? `&lat=${nearLat}&lon=${nearLng}`
      : '';

  const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(
    `${query}, Vietnam`
  )}&limit=5${biasParams}`;

  try {
    const photonRes = await fetch(photonUrl, {
      headers: { 'User-Agent': 'MyvT-DoraemonFoodDiary/1.0' },
    });
    if (photonRes.ok) {
      const photonData = (await photonRes.json()) as { features?: PhotonFeature[] };
      for (const feature of photonData.features ?? []) {
        const coords = feature.geometry?.coordinates;
        if (!coords || coords.length < 2) continue;
        const displayName = formatPhotonAddress(feature.properties);
        if (!displayName) continue;
        results.push({
          displayName,
          lng: coords[0],
          lat: coords[1],
        });
      }
    }
  } catch {
    // Bỏ qua để thử Nominatim bên dưới
  }

  // 2. Fallback sang Nominatim OpenStreetMap (hỗ trợ tốt tên đường & hẻm Việt Nam)
  if (results.length === 0) {
    try {
      const nominatimUrl = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=vn&accept-language=vi&limit=5&q=${encodeURIComponent(
        query
      )}`;
      const nomRes = await fetch(nominatimUrl, {
        headers: { 'User-Agent': 'MyvT-DoraemonFoodDiary/1.0' },
      });
      if (nomRes.ok) {
        const nomData = (await nomRes.json()) as Array<{
          display_name?: string;
          lat?: string;
          lon?: string;
        }>;
        for (const item of nomData) {
          const lat = Number(item.lat);
          const lng = Number(item.lon);
          if (!Number.isFinite(lat) || !Number.isFinite(lng) || !item.display_name) continue;
          results.push({
            displayName: item.display_name,
            lat,
            lng,
          });
        }
      }
    } catch {
      // Bỏ qua
    }
  }

  return results;
}

// Đổi tọa độ GPS thật của người dùng thành tên Quận/Phường, Thành phố ngắn gọn
async function reverseGeocode(lat: number, lng: number): Promise<string> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=14&accept-language=vi`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'MyvT-DoraemonFoodDiary/1.0' },
    });
    if (res.ok) {
      const data = (await res.json()) as {
        address?: {
          suburb?: string;
          quarter?: string;
          city_district?: string;
          district?: string;
          county?: string;
          city?: string;
          town?: string;
          state?: string;
        };
      };
      const a = data.address;
      if (a) {
        const area = a.city_district || a.district || a.county || a.suburb || a.quarter || '';
        const city = a.city || a.town || a.state || '';
        const label = [area, city].filter(Boolean).filter((v, i, arr) => arr.indexOf(v) === i).join(', ');
        if (label) return label;
      }
    }
  } catch {
    // Fallback nếu Nominatim lỗi
  }
  return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}

// GET /api/geocode?q=...&lat=...&lng=... hoặc /api/geocode?reverse=1&lat=...&lng=...
export const onRequestGet: PagesFunction<Env> = async ({ request }) => {
  const url = new URL(request.url);
  const isReverse = url.searchParams.get('reverse') === '1';
  const latParam = url.searchParams.get('lat');
  const lngParam = url.searchParams.get('lng');
  const nearLat = latParam !== null ? Number(latParam) : null;
  const nearLng = lngParam !== null ? Number(lngParam) : null;

  if (isReverse) {
    if (
      nearLat === null ||
      nearLng === null ||
      !Number.isFinite(nearLat) ||
      !Number.isFinite(nearLng)
    ) {
      return errorResponse('Thiếu tọa độ lat/lng hợp lệ', 400);
    }
    const label = await reverseGeocode(nearLat, nearLng);
    return jsonResponse({ label });
  }

  const query = url.searchParams.get('q')?.trim() ?? '';
  if (query.length < 2) {
    return errorResponse('Vui lòng nhập địa chỉ tối thiểu 2 ký tự', 400);
  }

  try {
    const results = await forwardGeocode(query, nearLat, nearLng);
    return jsonResponse({ results });
  } catch {
    return errorResponse('Không thể tra cứu tọa độ lúc này', 502);
  }
};

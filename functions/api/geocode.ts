import { Env, errorResponse, jsonResponse } from './_types';

interface GeocodePlace {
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
    city?: string;
    state?: string;
    country?: string;
  };
}

function formatPhotonAddress(props: PhotonFeature['properties']): string {
  if (!props) return '';
  const streetLine = [props.housenumber, props.street].filter(Boolean).join(' ');
  const parts = [props.name, streetLine, props.district, props.city || props.state]
    .filter((v): v is string => Boolean(v && v.trim()));
  // Loại bỏ phần trùng nhau liên tiếp
  return parts.filter((val, idx) => parts.indexOf(val) === idx).join(', ');
}

// GET /api/geocode?q=... — Đổi địa chỉ thành tọa độ (lat, lng) miễn phí bằng Photon + Nominatim
export const onRequestGet: PagesFunction<Env> = async ({ request }) => {
  const query = new URL(request.url).searchParams.get('q')?.trim() ?? '';
  if (query.length < 2) {
    return errorResponse('Vui lòng nhập địa chỉ tối thiểu 2 ký tự', 400);
  }

  try {
    // Ưu tiên Photon Komoot (nhanh, miễn phí, không cần API key)
    const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(
      `${query}, Vietnam`
    )}&limit=5`;
    const photonRes = await fetch(photonUrl, {
      headers: { 'User-Agent': 'MyvT-DoraemonFoodDiary/1.0' },
    });

    const results: GeocodePlace[] = [];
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

    // Fallback sang Nominatim OpenStreetMap nếu Photon không trả kết quả
    if (results.length === 0) {
      const nominatimUrl = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=vn&limit=5&q=${encodeURIComponent(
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
    }

    return jsonResponse({ results });
  } catch {
    return errorResponse('Không thể tra cứu tọa độ lúc này', 502);
  }
};

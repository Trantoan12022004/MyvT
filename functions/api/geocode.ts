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

const GOOGLE_MAPS_LINK_REGEX =
  /^https?:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps|(?:www\.|maps\.)?google\.com\/maps)/i;

function formatPhotonAddress(props: PhotonFeature['properties']): string {
  if (!props) return '';
  const streetLine = [props.housenumber, props.street].filter(Boolean).join(' ');
  const parts = [props.name, streetLine, props.district || props.locality, props.city || props.state]
    .filter((v): v is string => Boolean(v && v.trim()));
  return parts.filter((val, idx) => parts.indexOf(val) === idx).join(', ');
}

// Tầng 1: Giải mã link Google Maps (kể cả link rút gọn maps.app.goo.gl / goo.gl/maps) -> tọa độ chính xác từng mét
export async function resolveGoogleMapsLink(rawUrl: string): Promise<GeocodePlace | null> {
  const trimmed = rawUrl.trim();
  if (!GOOGLE_MAPS_LINK_REGEX.test(trimmed)) return null;

  try {
    const res = await fetch(trimmed, {
      method: 'GET',
      redirect: 'follow',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      },
    });

    const finalUrl = res.url || trimmed;
    const match =
      finalUrl.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) ||
      finalUrl.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) ||
      finalUrl.match(/[?&](?:q|ll|query)=(-?\d+\.\d+)[,%20+]+(-?\d+\.\d+)/);

    if (!match) return null;
    const lat = Number(match[1]);
    const lng = Number(match[2]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

    const placeMatch = finalUrl.match(/\/maps\/place\/([^/@]+)/);
    const displayName = placeMatch?.[1]
      ? decodeURIComponent(placeMatch[1].replace(/\+/g, ' '))
      : `${lat.toFixed(5)}, ${lng.toFixed(5)}`;

    return { displayName, lat, lng };
  } catch {
    return null;
  }
}

// Tầng 2: Nếu có GOOGLE_MAPS_API_KEY thì gọi thẳng Google Maps Geocoding API chính chủ
async function geocodeWithGoogleApi(query: string, apiKey: string): Promise<GeocodePlace[]> {
  try {
    const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
      query
    )}&language=vi&region=vn&key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = (await res.json()) as {
      status?: string;
      results?: Array<{
        formatted_address?: string;
        geometry?: { location?: { lat?: number; lng?: number } };
      }>;
    };
    if (data.status !== 'OK' || !data.results) return [];
    return data.results
      .filter(
        (r) => r.geometry?.location?.lat !== undefined && r.geometry?.location?.lng !== undefined
      )
      .slice(0, 5)
      .map((r) => ({
        displayName: r.formatted_address || query,
        lat: r.geometry!.location!.lat!,
        lng: r.geometry!.location!.lng!,
      }));
  } catch {
    return [];
  }
}

// Tạo các biến thể rút gọn dần cho địa chỉ ngõ/hẻm Việt Nam để luôn tìm được tọa độ đúng con đường
function buildFallbackAddressQueries(rawQuery: string): string[] {
  const candidates: string[] = [];
  const pushUnique = (val: string) => {
    const cleaned = val
      .replace(/\s*,\s*/g, ', ')
      .replace(/,{2,}/g, ',')
      .replace(/^[,\s]+|[,\s]+$/g, '')
      .trim();
    if (cleaned.length >= 3 && !candidates.includes(cleaned)) {
      candidates.push(cleaned);
    }
  };

  pushUnique(rawQuery);

  // Rút gọn 1: Bỏ số nhà / ngõ / hẻm / ngách ở đầu (vd: "104 ngõ 4C Đặng Văn Ngữ, Đống Đa, Hà Nội" -> "Đặng Văn Ngữ, Đống Đa, Hà Nội")
  const withoutAlley = rawQuery.replace(
    /^(?:(?:số\s+)?\d+[A-Za-z]?(?:\/\d+)*\s+)?(?:(?:ngõ|hẻm|ngách|kiệt)\s+[A-Za-z0-9/-]+\s+)*(?:(?:phố|đường)\s+)?/iu,
    ''
  );
  pushUnique(withoutAlley);

  // Rút gọn 2: Nếu có nhiều hơn 2 cụm dấu phẩy (vd: "Đặng Văn Ngữ, Kim Liên, Đống Đa, Hà Nội") -> ghép tên đường + 2 cụm cuối ("Đặng Văn Ngữ, Đống Đa, Hà Nội")
  const parts = withoutAlley.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 4) {
    pushUnique([parts[0], parts[parts.length - 2], parts[parts.length - 1]].join(', '));
  }
  if (parts.length >= 3) {
    pushUnique([parts[0], parts[parts.length - 1]].join(', '));
  }

  return candidates;
}

async function queryOpenGeocodeOnce(
  query: string,
  nearLat?: number | null,
  nearLng?: number | null
): Promise<GeocodePlace[]> {
  const results: GeocodePlace[] = [];

  // 1. Photon Komoot (có bias quanh vị trí GPS người dùng)
  const biasParams =
    nearLat !== null &&
    nearLat !== undefined &&
    nearLng !== null &&
    nearLng !== undefined &&
    Number.isFinite(nearLat) &&
    Number.isFinite(nearLng)
      ? `&lat=${nearLat}&lon=${nearLng}`
      : '';

  try {
    const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(
      `${query}, Vietnam`
    )}&limit=5${biasParams}`;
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
        results.push({ displayName, lng: coords[0], lat: coords[1] });
      }
    }
  } catch {
    // Fallback sang Nominatim
  }

  if (results.length > 0) return results;

  // 2. Nominatim OpenStreetMap (tìm tốt tên đường Việt Nam)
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
        results.push({ displayName: item.display_name, lat, lng });
      }
    }
  } catch {
    // Bỏ qua
  }

  return results;
}

// Hàm dùng chung tra cứu tọa độ đa tầng (Link Google Maps -> Google Maps API nếu có -> Tìm thông minh rút gọn ngõ hẻm)
export async function forwardGeocode(
  query: string,
  nearLat?: number | null,
  nearLng?: number | null,
  googleApiKey?: string
): Promise<GeocodePlace[]> {
  // Tầng 1: Nếu là link Google Maps (kể cả link rút gọn maps.app.goo.gl)
  const fromLink = await resolveGoogleMapsLink(query);
  if (fromLink) return [fromLink];

  // Tầng 2: Nếu server có gắn GOOGLE_MAPS_API_KEY
  if (googleApiKey?.trim()) {
    const googleRes = await geocodeWithGoogleApi(query, googleApiKey.trim());
    if (googleRes.length > 0) return googleRes;
  }

  // Tầng 3: Tìm 0 đồng thông minh (tự rút gọn số nhà/ngõ xuống tên đường + quận nếu cần)
  const queries = buildFallbackAddressQueries(query);
  for (const candidate of queries) {
    const found = await queryOpenGeocodeOnce(candidate, nearLat, nearLng);
    if (found.length > 0) {
      return found;
    }
  }

  return [];
}

// Đổi tọa độ GPS thật của người dùng thành tên Quận/Phường, Thành phố ngắn gọn
async function reverseGeocode(lat: number, lng: number, googleApiKey?: string): Promise<string> {
  if (googleApiKey?.trim()) {
    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&language=vi&key=${encodeURIComponent(
        googleApiKey.trim()
      )}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = (await res.json()) as {
          results?: Array<{ formatted_address?: string }>;
        };
        const addr = data.results?.[0]?.formatted_address;
        if (addr) {
          const parts = addr.split(',').map((p) => p.trim());
          return parts.slice(-3, -1).join(', ') || addr;
        }
      }
    } catch {
      // Fallback sang Nominatim
    }
  }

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
        const label = [area, city]
          .filter(Boolean)
          .filter((v, i, arr) => arr.indexOf(v) === i)
          .join(', ');
        if (label) return label;
      }
    }
  } catch {
    // Fallback nếu Nominatim lỗi
  }
  return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}

// GET /api/geocode?q=...&lat=...&lng=... hoặc /api/geocode?reverse=1&lat=...&lng=...
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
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
    const label = await reverseGeocode(nearLat, nearLng, env.GOOGLE_MAPS_API_KEY);
    return jsonResponse({ label });
  }

  const query = url.searchParams.get('q')?.trim() ?? '';
  if (query.length < 2) {
    return errorResponse('Vui lòng nhập địa chỉ tối thiểu 2 ký tự', 400);
  }

  try {
    const results = await forwardGeocode(query, nearLat, nearLng, env.GOOGLE_MAPS_API_KEY);
    return jsonResponse({ results });
  } catch {
    return errorResponse('Không thể tra cứu tọa độ lúc này', 502);
  }
};

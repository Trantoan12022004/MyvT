import { parseVietnameseFoodInfo, TikTokPoiInfo } from '../../src/utils/tiktokParser';
import { forwardGeocode } from './geocode';
import { Env, errorResponse, jsonResponse } from './_types';

const ALLOWED_TIKTOK_HOSTS = [
  'tiktok.com',
  'www.tiktok.com',
  'vt.tiktok.com',
  'vm.tiktok.com',
  'm.tiktok.com',
];

function isValidTikTokUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      ALLOWED_TIKTOK_HOSTS.some(
        (host) => parsed.hostname === host || parsed.hostname.endsWith(`.${host}`)
      )
    );
  } catch {
    return false;
  }
}

// Quét nhanh thẻ vị trí (POI) và mô tả đầy đủ từ HTML trang video TikTok nếu có
function extractPoiAndDescFromHtml(html: string): { poi?: TikTokPoiInfo; desc?: string } {
  const result: { poi?: TikTokPoiInfo; desc?: string } = {};

  // Tìm block JSON "poi":{...} gắn trên video TikTok
  const poiBlock = html.match(/"poi"\s*:\s*\{([^}]{10,800})\}/);
  if (poiBlock?.[1]) {
    const block = poiBlock[1];
    const readField = (field: string) => {
      const m = block.match(new RegExp(`"${field}"\\s*:\\s*"([^"]*)"`));
      if (!m?.[1]) return '';
      try {
        return JSON.parse(`"${m[1]}"`) as string;
      } catch {
        return m[1];
      }
    };
    const name = readField('name');
    const address = readField('address');
    const city = readField('city');
    if (name || address || city) {
      result.poi = { name, address, city };
    }
  }

  // Tìm mô tả đầy đủ trong thẻ meta description nếu oEmbed bị ngắn
  const descMatch = html.match(/"desc"\s*:\s*"((?:[^"\\]|\\.)*)"/);
  if (descMatch?.[1]) {
    try {
      result.desc = JSON.parse(`"${descMatch[1]}"`) as string;
    } catch {
      result.desc = descMatch[1];
    }
  }

  return result;
}

// GET /api/tiktok?url=...&lat=...&lng=...
// Giải mã link rút gọn vt.tiktok.com -> đọc oEmbed + POI -> tách món ăn, địa chỉ & tự động geocode tọa độ
export const onRequestGet: PagesFunction<Env> = async ({ request }) => {
  const reqUrl = new URL(request.url);
  const urlParam = reqUrl.searchParams.get('url')?.trim() ?? '';
  const latParam = reqUrl.searchParams.get('lat');
  const lngParam = reqUrl.searchParams.get('lng');
  const nearLat = latParam !== null ? Number(latParam) : null;
  const nearLng = lngParam !== null ? Number(lngParam) : null;

  if (!urlParam || !isValidTikTokUrl(urlParam)) {
    return errorResponse('Đường dẫn TikTok không hợp lệ', 400);
  }

  try {
    // Bước 1: Giải mã link rút gọn vt.tiktok.com -> URL đầy đủ & đọc HTML trang để săn thẻ POI
    let resolvedUrl = urlParam;
    let htmlMeta: { poi?: TikTokPoiInfo; desc?: string } = {};

    const pageRes = await fetch(urlParam, {
      method: 'GET',
      redirect: 'follow',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
        'Accept-Language': 'vi-VN,vi;q=0.9',
      },
    });

    if (pageRes.url && isValidTikTokUrl(pageRes.url)) {
      resolvedUrl = pageRes.url.split('?')[0];
    }

    try {
      const html = await pageRes.text();
      if (html && html.length > 200) {
        htmlMeta = extractPoiAndDescFromHtml(html);
      }
    } catch {
      // Bỏ qua nếu không đọc được HTML
    }

    // Bước 2: Gọi API oEmbed công khai của TikTok lấy ảnh bìa, caption, tác giả
    const oembedUrl = `https://www.tiktok.com/oembed?url=${encodeURIComponent(resolvedUrl)}`;
    const oembedRes = await fetch(oembedUrl);
    let oembedData: { title?: string; author_name?: string; thumbnail_url?: string } = {};
    if (oembedRes.ok) {
      oembedData = (await oembedRes.json()) as {
        title?: string;
        author_name?: string;
        thumbnail_url?: string;
      };
    }

    const caption = (oembedData.title?.trim() || htmlMeta.desc?.trim() || '').trim();
    if (!caption && !oembedData.thumbnail_url && !htmlMeta.poi) {
      return errorResponse('Không thể đọc thông tin video TikTok này', 502);
    }

    // Bước 3: Phân tích thông minh món ăn, tên quán, địa chỉ, tầm giá, nhóm món
    const parsed = parseVietnameseFoodInfo(caption, htmlMeta.poi);

    // Bước 4: Tự động chuyển địa chỉ (hoặc tên POI) thành tọa độ lat/lng quanh vị trí hiện tại
    let suggestedLat: number | null = null;
    let suggestedLng: number | null = null;
    const geocodeQuery = parsed.suggestedAddress || htmlMeta.poi?.name || '';
    if (geocodeQuery.length >= 4) {
      const geoResults = await forwardGeocode(geocodeQuery, nearLat, nearLng);
      if (geoResults.length > 0) {
        suggestedLat = geoResults[0].lat;
        suggestedLng = geoResults[0].lng;
      }
    }

    return jsonResponse({
      resolvedUrl,
      caption,
      authorName: oembedData.author_name?.trim() ?? '',
      thumbnailUrl: oembedData.thumbnail_url?.trim() ?? '',
      suggestedName: parsed.suggestedName,
      suggestedAddress: parsed.suggestedAddress,
      suggestedDishes: parsed.suggestedDishes,
      suggestedPriceRange: parsed.suggestedPriceRange,
      suggestedCategory: parsed.suggestedCategory,
      suggestedLat,
      suggestedLng,
    });
  } catch {
    return errorResponse('Lỗi kết nối tới TikTok, vui lòng thử lại', 502);
  }
};

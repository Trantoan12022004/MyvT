import {
  normalizeAddressForMaps,
  parseVietnameseFoodInfo,
  TikTokPoiInfo,
} from '../../src/utils/tiktokParser';
import { forwardGeocode } from './geocode';
import { Env, errorResponse, jsonResponse } from './_types';

const ALLOWED_TIKTOK_HOSTS = [
  'tiktok.com',
  'www.tiktok.com',
  'vt.tiktok.com',
  'vm.tiktok.com',
  'm.tiktok.com',
];

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const VALID_CATEGORIES = new Set(['noodle', 'drink', 'rice', 'hotpot', 'snack', 'other']);

interface SuggestedDish {
  name: string;
  priceVnd?: number;
  note?: string;
}

interface GeminiFoodResult {
  spotName?: string;
  address?: string;
  locationHint?: string;
  category?: string;
  priceRange?: string;
  dishes?: Array<{ name?: string; priceVnd?: number; note?: string }>;
  summary?: string;
}

interface TikWmResponse {
  code?: number;
  data?: {
    title?: string;
    cover?: string;
    origin_cover?: string;
    play?: string;
    wmplay?: string;
    author?: { nickname?: string; unique_id?: string };
  };
}

interface TiklyDownResponse {
  title?: string;
  author?: { name?: string };
  video?: { noWatermark?: string; watermark?: string; cover?: string };
}

const GEMINI_SYSTEM_PROMPT = `Bạn là trợ lý chuyên phân tích video TikTok review quán ăn ở Việt Nam.
Hãy XEM KỸ mọi chữ/biển hiệu/địa chỉ hiện trên màn hình video, NGHE KỸ toàn bộ giọng nói review tiếng Việt, và ĐỌC KỸ caption + hashtag đính kèm.

Quy tắc bắt buộc:
1. Tên quán (spotName): Ghi đúng tên quán xuất hiện trong video/biển hiệu/caption. Nếu là quán vỉa hè không tên, đặt tên ngắn gọn theo món chính + tên đường.
2. Địa chỉ chuẩn Google Maps (address): Trích xuất địa chỉ SẠCH, ĐẦY ĐỦ NHẤT để dán thẳng vào Google Maps tìm ra đúng chỗ (số nhà, ngõ/hẻm, tên đường, phường/quận, thành phố).
   - QUAN TRỌNG VỀ ĐỊA CHỈ TƯƠNG ĐỐI: Nếu video nói "đối diện 120 Xã Đàn", "nằm cạnh số 45 Cầu Giấy", "bên cạnh Circle K 88 Lê Lợi", "đầu ngõ 4C Đặng Văn Ngữ", "trước cổng trường Đại học Bách Khoa":
     + Trong trường "address": BỎ các chữ "đối diện", "nằm cạnh", "bên cạnh", "gần", "sát vách", "đầu ngõ", KHÔNG ghi mã Plus Code lạ (như 2R6J5HC) — chỉ ghi địa chỉ mốc chuẩn Google Maps tìm được ngay (vd: "120 Xã Đàn, Đống Đa, Hà Nội" hoặc "45 Cầu Giấy, Cầu Giấy, Hà Nội" hoặc "Ngõ 4C Đặng Văn Ngữ, Đống Đa, Hà Nội").
     + Trong trường "locationHint": Giữ lại ghi chú hướng dẫn gốc (vd: "Quán nằm đối diện số 120 Xã Đàn") để người đi ăn tới gần dễ nhận ra quán.
   - RẤT QUAN TRỌNG VỀ THÀNH PHỐ: Nếu trong video thiếu tên Quận/Thành phố, hãy xem hashtag (vd #reviewhanoi, #hanoiangi -> Hà Nội; #saigon, #tphcm -> TP.HCM; #danang -> Đà Nẵng) hoặc kiến thức địa lý Việt Nam để TỰ BỔ SUNG ĐẦY ĐỦ Quận và Thành phố.
3. Danh sách món (dishes): Liệt kê tất cả các món ăn cụ thể được review hoặc hiển thị giá trong video, kèm giá VNĐ dạng số nguyên (vd 39000, nếu không rõ để 0) và ghi chú ngắn gọn đặc điểm ngon/topping.
4. Nhóm món (category): Chọn đúng 1 trong 6 giá trị: "noodle" (bún/phở/mì/hủ tiếu), "drink" (trà sữa/cà phê/đồ uống), "rice" (cơm/bánh mì/xôi/đồ mặn), "hotpot" (lẩu/nướng/ốc/hải sản), "snack" (ăn vặt/chè/kem/bánh tráng/tráng miệng), "other".
5. Trả về DUY NHẤT 1 JSON hợp lệ theo schema:
{
  "spotName": "",
  "address": "",
  "locationHint": "",
  "category": "noodle|drink|rice|hotpot|snack|other",
  "priceRange": "",
  "dishes": [{ "name": "", "priceVnd": 0, "note": "" }],
  "summary": ""
}`;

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

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractPoiAndDescFromHtml(html: string): {
  poi?: TikTokPoiInfo;
  desc?: string;
  cover?: string;
  author?: string;
} {
  const result: { poi?: TikTokPoiInfo; desc?: string; cover?: string; author?: string } = {};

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

  const readJsonString = (regex: RegExp) => {
    const m = html.match(regex);
    if (!m?.[1]) return '';
    try {
      return JSON.parse(`"${m[1]}"`) as string;
    } catch {
      return m[1];
    }
  };

  const desc = readJsonString(/"desc"\s*:\s*"((?:[^"\\]|\\.)*)"/);
  if (desc) result.desc = desc;

  const cover =
    readJsonString(/"originCover"\s*:\s*"((?:[^"\\]|\\.)*)"/) ||
    readJsonString(/"cover"\s*:\s*"((?:[^"\\]|\\.)*)"/);
  if (cover && cover.startsWith('http')) result.cover = cover;

  const author = readJsonString(/"nickname"\s*:\s*"((?:[^"\\]|\\.)*)"/);
  if (author) result.author = author;

  return result;
}

// Tải video MP4 từ TikTok CDN và upload lên Gemini Files API (hỗ trợ cả video dài)
async function uploadVideoToGemini(
  apiKey: string,
  videoUrl: string
): Promise<{ fileUri: string; fileName: string } | null> {
  try {
    const videoRes = await fetch(videoUrl, {
      headers: {
        'User-Agent': BROWSER_UA,
        Accept: '*/*',
        Referer: 'https://www.tiktok.com/',
      },
    });
    if (!videoRes.ok) return null;

    const contentLengthHeader = Number(videoRes.headers.get('content-length') ?? '0');
    const useStreaming = contentLengthHeader > 30 * 1024 * 1024;

    const uploadHeaders: Record<string, string> = {
      'Content-Type': 'video/mp4',
    };

    let uploadBody: BodyInit;
    if (useStreaming && videoRes.body) {
      uploadHeaders['Content-Length'] = String(contentLengthHeader);
      uploadBody = videoRes.body;
    } else {
      const buf = await videoRes.arrayBuffer();
      if (buf.byteLength === 0) return null;
      uploadHeaders['Content-Length'] = String(buf.byteLength);
      uploadBody = buf;
    }

    const uploadRes = await fetch(
      `https://generativelanguage.googleapis.com/upload/v1beta/files?uploadType=media&key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
        headers: uploadHeaders,
        body: uploadBody,
      }
    );

    if (!uploadRes.ok) return null;
    const uploaded = (await uploadRes.json()) as {
      file?: { uri?: string; name?: string; state?: string };
    };
    const fileUri = uploaded.file?.uri ?? '';
    const fileName = uploaded.file?.name ?? '';
    if (!fileUri || !fileName) return null;

    // Poll trạng thái xử lý video trên Gemini cho tới khi ACTIVE
    for (let i = 0; i < 25; i += 1) {
      const stateRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/${fileName}?key=${encodeURIComponent(
          apiKey
        )}`
      );
      if (stateRes.ok) {
        const stateData = (await stateRes.json()) as { state?: string };
        if (stateData.state === 'ACTIVE') {
          return { fileUri, fileName };
        }
        if (stateData.state === 'FAILED') {
          return null;
        }
      }
      await sleep(1500);
    }

    return null;
  } catch {
    return null;
  }
}

// Gọi AI Gemini 3.5 Flash-Lite xem & nghe video TikTok trích xuất tên quán, địa chỉ và từng món
async function analyzeWithGemini(
  apiKey: string,
  videoUrl: string,
  coverUrl: string,
  caption: string,
  authorName: string,
  poi?: TikTokPoiInfo
): Promise<GeminiFoodResult | null> {
  let uploadedFile: { fileUri: string; fileName: string } | null = null;

  try {
    if (videoUrl) {
      uploadedFile = await uploadVideoToGemini(apiKey, videoUrl);
    }

    const parts: Array<Record<string, unknown>> = [];

    if (uploadedFile) {
      parts.push({
        file_data: {
          mime_type: 'video/mp4',
          file_uri: uploadedFile.fileUri,
        },
      });
    } else if (coverUrl) {
      try {
        const imgRes = await fetch(coverUrl, { headers: { 'User-Agent': BROWSER_UA } });
        if (imgRes.ok) {
          const buf = await imgRes.arrayBuffer();
          const bytes = new Uint8Array(buf);
          let binary = '';
          for (let i = 0; i < bytes.length; i += 1) {
            binary += String.fromCharCode(bytes[i]);
          }
          parts.push({
            inline_data: {
              mime_type: imgRes.headers.get('content-type') || 'image/jpeg',
              data: btoa(binary),
            },
          });
        }
      } catch {
        // Bỏ qua nếu không tải được cover
      }
    }

    parts.push({
      text: `${GEMINI_SYSTEM_PROMPT}\n\nCaption gốc: ${caption || '(trống)'}\nKênh review: ${
        authorName || '(không rõ)'
      }\nThẻ vị trí TikTok (POI): ${JSON.stringify(poi ?? {})}`,
    });

    const genRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.1,
          },
        }),
      }
    );

    if (!genRes.ok) return null;
    const data = (await genRes.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';
    if (!rawText) return null;

    const cleanedJson = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    return JSON.parse(cleanedJson) as GeminiFoodResult;
  } catch {
    return null;
  } finally {
    if (uploadedFile?.fileName) {
      void fetch(
        `https://generativelanguage.googleapis.com/v1beta/${uploadedFile.fileName}?key=${encodeURIComponent(
          apiKey
        )}`,
        { method: 'DELETE' }
      ).catch(() => undefined);
    }
  }
}

function hasCityInAddress(address: string): boolean {
  return /(?:hà\s*nội|hồ\s*chí\s*minh|tp\.?\s*hcm|sài\s*gòn|đà\s*nẵng|hải\s*phòng|cần\s*thơ|huế|nha\s*trang|đà\s*lạt|vũng\s*tàu|bình\s*dương|đồng\s*nai)/i.test(
    address
  );
}

// GET /api/tiktok?url=...&lat=...&lng=...
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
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
    let resolvedUrl = urlParam.split('?')[0];
    let videoPlayUrl = '';
    let caption = '';
    let authorName = '';
    let thumbnailUrl = '';
    let poi: TikTokPoiInfo | undefined;

    // Provider 1: TikWM POST với header trình duyệt chuẩn (lấy link MP4 + caption + ảnh bìa)
    try {
      const formBody = new URLSearchParams({ url: urlParam, hd: '0' });
      const tikwmRes = await fetch('https://www.tikwm.com/api/', {
        method: 'POST',
        headers: {
          'User-Agent': BROWSER_UA,
          Accept: 'application/json, text/plain, */*',
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          Origin: 'https://www.tikwm.com',
          Referer: 'https://www.tikwm.com/',
        },
        body: formBody.toString(),
      });
      if (tikwmRes.ok) {
        const tikwm = (await tikwmRes.json()) as TikWmResponse;
        if (tikwm.code === 0 && tikwm.data) {
          videoPlayUrl = tikwm.data.play || tikwm.data.wmplay || '';
          caption = tikwm.data.title?.trim() ?? '';
          authorName = tikwm.data.author?.nickname?.trim() ?? '';
          thumbnailUrl = tikwm.data.cover || tikwm.data.origin_cover || '';
        }
      }
    } catch {
      // Chuyển sang Provider 2
    }

    // Provider 2 (dự phòng): TiklyDown API công khai miễn phí
    if (!videoPlayUrl) {
      try {
        const tdRes = await fetch(
          `https://api.tiklydown.eu.org/api/download?url=${encodeURIComponent(urlParam)}`,
          { headers: { 'User-Agent': BROWSER_UA, Accept: 'application/json' } }
        );
        if (tdRes.ok) {
          const td = (await tdRes.json()) as TiklyDownResponse;
          if (td.video?.noWatermark || td.video?.watermark) {
            videoPlayUrl = td.video.noWatermark || td.video.watermark || '';
          }
          if (!caption && td.title) caption = td.title.trim();
          if (!authorName && td.author?.name) authorName = td.author.name.trim();
          if (!thumbnailUrl && td.video?.cover) thumbnailUrl = td.video.cover;
        }
      } catch {
        // Chuyển sang Provider 3
      }
    }

    // Provider 3 (dự phòng): Giải mã redirect + HTML + oEmbed độc lập
    if (!caption || !thumbnailUrl) {
      try {
        const pageRes = await fetch(urlParam, {
          method: 'GET',
          redirect: 'follow',
          headers: { 'User-Agent': BROWSER_UA, 'Accept-Language': 'vi-VN,vi;q=0.9' },
        });
        if (pageRes.url && isValidTikTokUrl(pageRes.url)) {
          resolvedUrl = pageRes.url.split('?')[0];
        }
        const html = await pageRes.text();
        if (html) {
          const parsedHtml = extractPoiAndDescFromHtml(html);
          poi = parsedHtml.poi;
          if (!caption && parsedHtml.desc) caption = parsedHtml.desc.trim();
          if (!thumbnailUrl && parsedHtml.cover) thumbnailUrl = parsedHtml.cover.trim();
          if (!authorName && parsedHtml.author) authorName = parsedHtml.author.trim();
        }
      } catch {
        // Bỏ qua
      }

      try {
        const oembedRes = await fetch(
          `https://www.tiktok.com/oembed?url=${encodeURIComponent(resolvedUrl)}`,
          { headers: { 'User-Agent': BROWSER_UA } }
        );
        if (oembedRes.ok) {
          const oembedData = (await oembedRes.json()) as {
            title?: string;
            author_name?: string;
            thumbnail_url?: string;
          };
          if (!caption && oembedData.title) caption = oembedData.title.trim();
          if (!authorName && oembedData.author_name) authorName = oembedData.author_name.trim();
          if (!thumbnailUrl && oembedData.thumbnail_url) {
            thumbnailUrl = oembedData.thumbnail_url.trim();
          }
        }
      } catch {
        // Bỏ qua
      }
    }

    if (!caption && !thumbnailUrl && !videoPlayUrl) {
      return errorResponse('Không thể đọc thông tin từ video TikTok này', 502);
    }

    // Phân tích bằng bộ quy tắc tiếng Việt làm nền & dự phòng
    const fallbackParsed = parseVietnameseFoodInfo(caption, poi);

    // Gọi AI Gemini 3.5 Flash-Lite xem & nghe trực tiếp nội dung video
    const geminiKey = env.GEMINI_API_KEY?.trim() ?? '';
    const aiResult = geminiKey
      ? await analyzeWithGemini(geminiKey, videoPlayUrl, thumbnailUrl, caption, authorName, poi)
      : null;

    const suggestedName =
      aiResult?.spotName?.trim() || fallbackParsed.suggestedName || '';
    let suggestedAddress = normalizeAddressForMaps(
      aiResult?.address?.trim() || fallbackParsed.suggestedAddress || ''
    );
    const suggestedPriceRange =
      aiResult?.priceRange?.trim() || fallbackParsed.suggestedPriceRange || '';
    const suggestedCategory =
      aiResult?.category && VALID_CATEGORIES.has(aiResult.category)
        ? aiResult.category
        : fallbackParsed.suggestedCategory;
    const locationHint = aiResult?.locationHint?.trim() ?? '';
    const baseSummary = aiResult?.summary?.trim() ?? '';
    const suggestedSummary = [locationHint, baseSummary].filter(Boolean).join(' • ');

    // Bù tên thành phố từ hashtag nếu địa chỉ chưa có tên thành phố
    if (
      suggestedAddress &&
      !hasCityInAddress(suggestedAddress) &&
      fallbackParsed.suggestedAddress &&
      hasCityInAddress(fallbackParsed.suggestedAddress)
    ) {
      const cityPart = fallbackParsed.suggestedAddress.split(',').pop()?.trim();
      if (cityPart) {
        suggestedAddress = `${suggestedAddress}, ${cityPart}`;
      }
    }

    // Hợp nhất danh sách món ăn chi tiết (kèm giá & ghi chú từ AI)
    let suggestedDishes: SuggestedDish[] = [];
    if (aiResult?.dishes && Array.isArray(aiResult.dishes) && aiResult.dishes.length > 0) {
      suggestedDishes = aiResult.dishes
        .filter((d) => Boolean(d?.name?.trim()))
        .map((d) => ({
          name: String(d.name).trim(),
          priceVnd:
            typeof d.priceVnd === 'number' && Number.isFinite(d.priceVnd) && d.priceVnd > 0
              ? Math.round(d.priceVnd)
              : undefined,
          note: d.note?.trim() ?? '',
        }))
        .slice(0, 8);
    } else if (fallbackParsed.suggestedDishes.length > 0) {
      suggestedDishes = fallbackParsed.suggestedDishes.map((dishName) => ({
        name: dishName,
      }));
    }

    // Tự động tìm tọa độ (lat, lng) và bổ sung tên thành phố nếu địa chỉ còn thiếu
    let suggestedLat: number | null = null;
    let suggestedLng: number | null = null;
    const geoQuery = suggestedAddress || suggestedName;
    if (geoQuery.length >= 4) {
      const geoResults = await forwardGeocode(
        geoQuery,
        nearLat,
        nearLng,
        env.GOOGLE_MAPS_API_KEY
      );
      if (geoResults.length > 0) {
        suggestedLat = geoResults[0].lat;
        suggestedLng = geoResults[0].lng;
        if (suggestedAddress && !hasCityInAddress(suggestedAddress)) {
          const geoParts = geoResults[0].displayName.split(',').map((p) => p.trim());
          const tailCity = geoParts[geoParts.length - 1];
          if (tailCity && tailCity.length >= 3) {
            suggestedAddress = `${suggestedAddress}, ${tailCity}`;
          }
        }
      }
    }

    return jsonResponse({
      resolvedUrl,
      caption: suggestedSummary ? `${suggestedSummary}\n${caption}`.trim() : caption,
      authorName,
      thumbnailUrl,
      suggestedName,
      suggestedAddress,
      suggestedDishes,
      suggestedPriceRange,
      suggestedCategory,
      suggestedSummary,
      suggestedLat,
      suggestedLng,
      aiUsed: Boolean(aiResult),
    });
  } catch {
    return errorResponse('Lỗi kết nối khi phân tích video TikTok, vui lòng thử lại', 502);
  }
};

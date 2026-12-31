import {
  normalizeAddressForMaps,
  parseVietnameseFoodInfo,
  TikTokPoiInfo,
} from '../../src/utils/tiktokParser';
import { forwardGeocode } from './geocode';
import { Env, errorResponse, jsonResponse } from './_types';

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const META_CRAWLER_UA =
  'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)';

const VALID_FOOD_CATEGORIES = new Set(['noodle', 'drink', 'rice', 'hotpot', 'snack', 'other']);
const VALID_HANGOUT_CATEGORIES = new Set([
  'camping',
  'park',
  'cafe_view',
  'entertainment',
  'checkin',
  'other',
]);

export type DetectedPlatform =
  | 'tiktok'
  | 'threads'
  | 'facebook'
  | 'instagram'
  | 'maps'
  | 'web';

interface SuggestedItem {
  name: string;
  priceVnd?: number;
  note?: string;
}

interface GeminiUniversalResult {
  domain?: 'food' | 'hangout';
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
    images?: string[];
    author?: { nickname?: string; unique_id?: string };
  };
}

interface TiklyDownResponse {
  title?: string;
  author?: { name?: string };
  images?: Array<{ url?: string } | string>;
  video?: { noWatermark?: string; watermark?: string; cover?: string };
}

interface ExtractedSourceContent {
  platform: DetectedPlatform;
  resolvedUrl: string;
  caption: string;
  authorName: string;
  thumbnailUrl: string;
  videoUrl: string;
  imageUrls: string[];
  extraText: string;
  poi?: TikTokPoiInfo;
}

const GEMINI_UNIVERSAL_PROMPT = `Bạn là trợ lý AI thông minh chuyên phân tích bài viết ảnh, video, và liên kết (TikTok, Threads, Facebook, Instagram, Web, Maps) về QUÁN ĂN và ĐỊA ĐIỂM ĐI CHƠI tại Việt Nam.

Hãy QUAN SÁT THẬT KỸ MỌI HÌNH ẢNH / KHUNG HÌNH VIDEO (biển hiệu quán, thực đơn, bảng giá, phụ đề chèn trên ảnh/video, không gian), NGHE KỸ giọng nói tiếng Việt (nếu có video), và ĐỌC KỸ caption + hashtag + văn bản đính kèm.

Quy tắc bắt buộc:
1. Phân loại lĩnh vực (domain):
   - "food": Quán ăn, nhà hàng, bún/phở/cơm/bánh mì, lẩu/nướng/ốc, ăn vặt/chè/kem, trà sữa/cà phê chủ yếu để ăn uống.
   - "hangout": Khu du lịch, điểm trải nghiệm, cắm trại/glamping, công viên, khu vui chơi/trò chơi, homestay/resort dã ngoại, bảo tàng/triển lãm, điểm check-in ngắm cảnh, workshop/giải trí đi chơi cuối tuần.
2. Tên quán / địa điểm (spotName): Ghi chính xác tên quán hoặc tên khu vui chơi/địa điểm xuất hiện trong biển hiệu, ảnh, giọng nói hoặc caption. Nếu không ghi tên quán cụ thể (vd bài ảnh đồ ăn kèm giá trên Threads), đặt tên ngắn gọn, rõ ràng theo món ăn/hoạt động nổi bật + tên đường/khu vực (nếu thấy).
3. Địa chỉ chuẩn Google Maps (address): Trích xuất địa chỉ SẠCH, ĐẦY ĐỦ NHẤT để dán thẳng vào Google Maps tìm ra đúng vị trí (số nhà, ngõ/hẻm, đường, phường/xã, quận/huyện, tỉnh/thành phố).
   - XỬ LÝ ĐỊA CHỈ TƯƠNG ĐỐI: Nếu nội dung nói "đối diện 120 Xã Đàn", "nằm cạnh 45 Cầu Giấy", "sát vách...", "gần cổng...", KHÔNG ghi các từ "đối diện/cạnh/gần" hay mã Plus Code lạ vào "address" — chỉ ghi mốc địa chỉ chuẩn (vd "120 Xã Đàn, Đống Đa, Hà Nội"). Giữ ghi chú gốc vào "locationHint".
   - TỰ BỔ SUNG QUẬN/THÀNH PHỐ: Dựa vào hashtag, tên xã/huyện/đường hoặc kiến thức địa lý Việt Nam để bổ sung đầy đủ Quận/Huyện và Tỉnh/Thành phố (vd "Hà Nội", "TP.HCM", "Sóc Sơn, Hà Nội"...). Nếu hoàn toàn không có địa chỉ cụ thể nhưng biết thành phố (vd Hà Nội), chỉ ghi thành phố đó.
4. Danh mục (category):
   - Nếu domain = "food": CHỈ chọn 1 trong: "noodle", "drink", "rice", "hotpot", "snack", "other".
   - Nếu domain = "hangout": CHỈ chọn 1 trong: "camping", "park", "cafe_view", "entertainment", "checkin", "other".
5. Danh sách món ăn hoặc hoạt động/vé (dishes):
   - Nếu là "food": liệt kê từng món ăn/đồ uống thấy trong ảnh/menu/video kèm giá VNĐ dạng số nguyên (vd 40000, nếu không rõ để 0) và ghi chú ngắn gọn.
   - Nếu là "hangout": liệt kê các trò chơi, hoạt động trải nghiệm, gói cắm trại/BBQ, hoặc giá vé vào cổng kèm giá VNĐ (nếu có) và ghi chú.
6. Tầm giá (priceRange): Ghi ngắn gọn (vd "25k - 45k", "150k/vé", "Miễn phí", hoặc "" nếu không đề cập).
7. Trả về DUY NHẤT 1 JSON hợp lệ (không markdown):
{
  "domain": "food|hangout",
  "spotName": "",
  "address": "",
  "locationHint": "",
  "category": "",
  "priceRange": "",
  "dishes": [{ "name": "", "priceVnd": 0, "note": "" }],
  "summary": ""
}`;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function detectPlatform(rawUrl: string): DetectedPlatform | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase();
    // Chặn các địa chỉ nội bộ (SSRF protection)
    if (
      host === 'localhost' ||
      host.startsWith('127.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host === '0.0.0.0' ||
      host.endsWith('.local')
    ) {
      return null;
    }
    if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) return 'tiktok';
    if (
      host === 'threads.com' ||
      host.endsWith('.threads.com') ||
      host === 'threads.net' ||
      host.endsWith('.threads.net')
    ) {
      return 'threads';
    }
    if (
      host === 'facebook.com' ||
      host.endsWith('.facebook.com') ||
      host === 'fb.watch' ||
      host === 'fb.com' ||
      host.endsWith('.fb.com')
    ) {
      return 'facebook';
    }
    if (host === 'instagram.com' || host.endsWith('.instagram.com')) return 'instagram';
    if (
      host === 'maps.app.goo.gl' ||
      (host === 'goo.gl' && parsed.pathname.startsWith('/maps')) ||
      ((host === 'google.com' || host.endsWith('.google.com')) &&
        parsed.pathname.includes('/maps'))
    ) {
      return 'maps';
    }
    return 'web';
  } catch {
    return null;
  }
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      try {
        return String.fromCodePoint(parseInt(hex, 16));
      } catch {
        return '';
      }
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      try {
        return String.fromCodePoint(parseInt(dec, 10));
      } catch {
        return '';
      }
    })
    .replace(/\\u([0-9a-f]{4})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\\//g, '/');
}

function extractMetaContent(html: string, key: string): string {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patterns = [
    new RegExp(
      `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
      'i'
    ),
    new RegExp(
      `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`,
      'i'
    ),
  ];
  for (const regex of patterns) {
    const m = html.match(regex);
    if (m?.[1]) return decodeHtmlEntities(m[1]).trim();
  }
  return '';
}

function extractPoiAndDescFromTikTokHtml(html: string): {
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
    if (name || address || city) result.poi = { name, address, city };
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

// 1. Trích xuất dữ liệu từ TikTok (hỗ trợ cả video MP4 lẫn bài viết nhiều ảnh Photo Mode)
async function extractTikTokSource(urlParam: string): Promise<ExtractedSourceContent> {
  let resolvedUrl = urlParam.split('?')[0];
  let videoUrl = '';
  let caption = '';
  let authorName = '';
  let thumbnailUrl = '';
  const imageUrls: string[] = [];
  let poi: TikTokPoiInfo | undefined;

  // Provider 1: TikWM POST (lấy video MP4 hoặc mảng images[] của bài viết ảnh TikTok)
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
        caption = tikwm.data.title?.trim() ?? '';
        authorName = tikwm.data.author?.nickname?.trim() ?? '';
        thumbnailUrl = tikwm.data.cover || tikwm.data.origin_cover || '';
        if (Array.isArray(tikwm.data.images) && tikwm.data.images.length > 0) {
          for (const img of tikwm.data.images) {
            if (typeof img === 'string' && img.startsWith('http')) {
              imageUrls.push(img);
            }
          }
          if (!thumbnailUrl && imageUrls[0]) thumbnailUrl = imageUrls[0];
        } else {
          videoUrl = tikwm.data.play || tikwm.data.wmplay || '';
        }
      }
    }
  } catch {
    // Chuyển sang Provider 2
  }

  // Provider 2: TiklyDown (dự phòng)
  if (!videoUrl && imageUrls.length === 0) {
    try {
      const tdRes = await fetch(
        `https://api.tiklydown.eu.org/api/download?url=${encodeURIComponent(urlParam)}`,
        { headers: { 'User-Agent': BROWSER_UA, Accept: 'application/json' } }
      );
      if (tdRes.ok) {
        const td = (await tdRes.json()) as TiklyDownResponse;
        if (Array.isArray(td.images) && td.images.length > 0) {
          for (const item of td.images) {
            const u = typeof item === 'string' ? item : item?.url;
            if (u && u.startsWith('http')) imageUrls.push(u);
          }
        } else if (td.video?.noWatermark || td.video?.watermark) {
          videoUrl = td.video.noWatermark || td.video.watermark || '';
        }
        if (!caption && td.title) caption = td.title.trim();
        if (!authorName && td.author?.name) authorName = td.author.name.trim();
        if (!thumbnailUrl && td.video?.cover) thumbnailUrl = td.video.cover;
      }
    } catch {
      // Chuyển sang Provider 3
    }
  }

  // Provider 3: HTML redirect + POI + oEmbed
  if (!caption || !thumbnailUrl || !poi) {
    try {
      const pageRes = await fetch(urlParam, {
        method: 'GET',
        redirect: 'follow',
        headers: { 'User-Agent': BROWSER_UA, 'Accept-Language': 'vi-VN,vi;q=0.9' },
      });
      if (pageRes.url && detectPlatform(pageRes.url) === 'tiktok') {
        resolvedUrl = pageRes.url.split('?')[0];
      }
      const html = await pageRes.text();
      if (html) {
        const parsed = extractPoiAndDescFromTikTokHtml(html);
        poi = parsed.poi;
        if (!caption && parsed.desc) caption = parsed.desc.trim();
        if (!thumbnailUrl && parsed.cover) thumbnailUrl = parsed.cover.trim();
        if (!authorName && parsed.author) authorName = parsed.author.trim();
      }
    } catch {
      // Bỏ qua
    }

    if (!caption || !thumbnailUrl) {
      try {
        const oembedRes = await fetch(
          `https://www.tiktok.com/oembed?url=${encodeURIComponent(resolvedUrl)}`,
          { headers: { 'User-Agent': BROWSER_UA } }
        );
        if (oembedRes.ok) {
          const oembed = (await oembedRes.json()) as {
            title?: string;
            author_name?: string;
            thumbnail_url?: string;
          };
          if (!caption && oembed.title) caption = oembed.title.trim();
          if (!authorName && oembed.author_name) authorName = oembed.author_name.trim();
          if (!thumbnailUrl && oembed.thumbnail_url) thumbnailUrl = oembed.thumbnail_url.trim();
        }
      } catch {
        // Bỏ qua
      }
    }
  }

  return {
    platform: 'tiktok',
    resolvedUrl,
    caption,
    authorName,
    thumbnailUrl,
    videoUrl,
    imageUrls: Array.from(new Set(imageUrls)).slice(0, 4),
    extraText: '',
    poi,
  };
}

// 2. Trích xuất dữ liệu từ Threads (bài viết ảnh nhiều tấm, bài chữ, hoặc bài video)
async function extractThreadsSource(urlParam: string): Promise<ExtractedSourceContent> {
  const cleanUrl = urlParam.split('?')[0];
  let authorName = '';
  const handleMatch = cleanUrl.match(/threads\.(?:com|net)\/@([^/]+)/i);
  if (handleMatch?.[1]) authorName = `@${handleMatch[1]}`;

  let caption = '';
  let thumbnailUrl = '';
  let videoUrl = '';
  const imageSet = new Set<string>();
  const extraParts: string[] = [];

  try {
    const res = await fetch(urlParam, {
      redirect: 'follow',
      headers: {
        'User-Agent': META_CRAWLER_UA,
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.8',
      },
    });
    if (res.ok) {
      const html = await res.text();
      const ogTitle = extractMetaContent(html, 'og:title');
      const ogDesc = extractMetaContent(html, 'og:description');
      const ogImage = extractMetaContent(html, 'og:image');
      const ogVideo =
        extractMetaContent(html, 'og:video') || extractMetaContent(html, 'og:video:secure_url');

      if (ogTitle) {
        extraParts.push(ogTitle);
        if (!authorName) {
          const titleAuthor = ogTitle.split('(')[0]?.trim();
          if (titleAuthor) authorName = titleAuthor;
        }
      }
      if (ogDesc) caption = ogDesc;
      if (ogImage && ogImage.startsWith('http')) {
        thumbnailUrl = ogImage;
        imageSet.add(ogImage);
      }
      if (ogVideo && ogVideo.startsWith('http')) {
        videoUrl = ogVideo;
      }

      // Tìm thêm các ảnh bài viết độ phân giải cao trong HTML/JSON của Threads (tránh avatar nhỏ 150x150)
      const imgRegex = /https:(?:\\\/\\\/|\/\/)scontent[^"'\s<>\\]+/gi;
      const foundImgs = html.match(imgRegex) ?? [];
      for (const raw of foundImgs) {
        const decoded = decodeHtmlEntities(raw);
        if (
          !decoded.startsWith('http') ||
          /s150x150|p150x150|150x150|profile_pic|dst-jpg_s150/i.test(decoded) ||
          !/\.(?:jpg|jpeg|png|webp)|dst-jpg|dst-webp|stp=/i.test(decoded)
        ) {
          continue;
        }
        // Ưu tiên ảnh lớn (không trùng path chính)
        const basePath = decoded.split('?')[0];
        const alreadyHasBase = Array.from(imageSet).some((u) => u.split('?')[0] === basePath);
        if (!alreadyHasBase) {
          imageSet.add(decoded);
          if (!thumbnailUrl) thumbnailUrl = decoded;
        }
        if (imageSet.size >= 4) break;
      }

      // Tìm thêm các đoạn text caption/comment dài trong payload JSON nếu og:description bị rút gọn
      const textMatches = html.match(/"text"\s*:\s*"((?:[^"\\]|\\.){12,500})"/g) ?? [];
      for (const rawMatch of textMatches.slice(0, 6)) {
        const m = rawMatch.match(/"text"\s*:\s*"((?:[^"\\]|\\.)*)"/);
        if (!m?.[1]) continue;
        try {
          const parsed = JSON.parse(`"${m[1]}"`) as string;
          if (parsed && !parsed.startsWith('http') && !extraParts.includes(parsed)) {
            extraParts.push(parsed);
          }
        } catch {
          // Bỏ qua
        }
      }
    }
  } catch {
    // Bỏ qua
  }

  return {
    platform: 'threads',
    resolvedUrl: cleanUrl,
    caption: caption || extraParts[0] || '',
    authorName,
    thumbnailUrl,
    videoUrl,
    imageUrls: Array.from(imageSet).slice(0, 4),
    extraText: extraParts.join('\n').slice(0, 2000),
  };
}

// 3. Trích xuất dữ liệu từ Facebook, Instagram, Web hoặc Google Maps
async function extractGenericWebSource(
  urlParam: string,
  platform: DetectedPlatform
): Promise<ExtractedSourceContent> {
  let resolvedUrl = urlParam;
  let caption = '';
  let authorName = '';
  let thumbnailUrl = '';
  let videoUrl = '';
  const imageUrls: string[] = [];
  let extraText = '';

  const ua = platform === 'facebook' || platform === 'instagram' ? META_CRAWLER_UA : BROWSER_UA;

  try {
    const res = await fetch(urlParam, {
      redirect: 'follow',
      headers: {
        'User-Agent': ua,
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.8',
      },
    });
    if (res.url) resolvedUrl = res.url;

    if (res.ok) {
      const html = (await res.text()).slice(0, 250000);
      const ogTitle = extractMetaContent(html, 'og:title');
      const ogDesc =
        extractMetaContent(html, 'og:description') || extractMetaContent(html, 'description');
      const ogImage = extractMetaContent(html, 'og:image');
      const ogSite = extractMetaContent(html, 'og:site_name');
      const ogVideo = extractMetaContent(html, 'og:video');
      const titleMatch = html.match(/<title[^>]*>([^<]{2,180})<\/title>/i);
      const docTitle = titleMatch?.[1] ? decodeHtmlEntities(titleMatch[1]).trim() : '';

      caption = [ogTitle || docTitle, ogDesc].filter(Boolean).join('\n');
      authorName = ogSite || new URL(resolvedUrl).hostname.replace(/^www\./, '');
      if (ogImage && ogImage.startsWith('http')) {
        thumbnailUrl = ogImage;
        imageUrls.push(ogImage);
      }
      if (ogVideo && ogVideo.startsWith('http')) videoUrl = ogVideo;

      // Trích xuất JSON-LD nếu trang web có schema địa điểm/nhà hàng
      const ldMatches = html.match(
        /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]{10,8000}?)<\/script>/gi
      );
      if (ldMatches) {
        extraText += ldMatches.slice(0, 2).join('\n').slice(0, 2200);
      } else {
        const plain = html
          .replace(/<script[\s\S]*?<\/script>/gi, ' ')
          .replace(/<style[\s\S]*?<\/style>/gi, ' ')
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        extraText = plain.slice(0, 1800);
      }
    }
  } catch {
    // Bỏ qua
  }

  return {
    platform,
    resolvedUrl,
    caption,
    authorName,
    thumbnailUrl,
    videoUrl,
    imageUrls,
    extraText,
  };
}

// Upload video MP4 lên Gemini Files API (dùng streaming khi > 15MB để an toàn cho video dài ~34MB)
async function uploadVideoToGemini(
  apiKey: string,
  videoUrl: string,
  referer: string
): Promise<{ fileUri: string; fileName: string } | null> {
  try {
    const videoRes = await fetch(videoUrl, {
      headers: {
        'User-Agent': BROWSER_UA,
        Accept: '*/*',
        Referer: referer,
      },
    });
    if (!videoRes.ok) return null;

    const contentLengthHeader = Number(videoRes.headers.get('content-length') ?? '0');
    if (contentLengthHeader > 95 * 1024 * 1024) return null; // Tránh video quá khổng lồ

    const uploadHeaders: Record<string, string> = {
      'Content-Type': 'video/mp4',
    };

    let uploadBody: BodyInit;
    if (contentLengthHeader > 15 * 1024 * 1024 && videoRes.body) {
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

    for (let i = 0; i < 28; i += 1) {
      const stateRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/${fileName}?key=${encodeURIComponent(
          apiKey
        )}`
      );
      if (stateRes.ok) {
        const stateData = (await stateRes.json()) as { state?: string };
        if (stateData.state === 'ACTIVE') return { fileUri, fileName };
        if (stateData.state === 'FAILED') return null;
      }
      await sleep(1500);
    }
    return null;
  } catch {
    return null;
  }
}

// Tải 1 ảnh về base64 inline_data cho Gemini đọc chữ/món/không gian trong ảnh
async function fetchImageInlinePart(
  imgUrl: string
): Promise<{ inline_data: { mime_type: string; data: string } } | null> {
  try {
    const res = await fetch(imgUrl, { headers: { 'User-Agent': BROWSER_UA } });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) return null;

    const buf = await res.arrayBuffer();
    if (buf.byteLength < 1024 || buf.byteLength > 8 * 1024 * 1024) return null;

    const bytes = new Uint8Array(buf);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }

    return {
      inline_data: {
        mime_type: contentType.split(';')[0].trim(),
        data: btoa(binary),
      },
    };
  } catch {
    return null;
  }
}

// Phân tích đa phương thức với Gemini 3.5 Flash-Lite (đọc cả video MP4 & bài viết nhiều ảnh!)
async function analyzeMultimodalWithGemini(
  apiKey: string,
  source: ExtractedSourceContent
): Promise<{
  result: GeminiUniversalResult | null;
  mediaMode: 'video' | 'images' | 'text';
  analyzedImagesCount: number;
}> {
  let uploadedFile: { fileUri: string; fileName: string } | null = null;
  let mediaMode: 'video' | 'images' | 'text' = 'text';
  let analyzedImagesCount = 0;

  try {
    const parts: Array<Record<string, unknown>> = [];

    // Ưu tiên 1: Upload video MP4 nếu bài viết là video
    if (source.videoUrl) {
      const referer =
        source.platform === 'tiktok' ? 'https://www.tiktok.com/' : source.resolvedUrl;
      uploadedFile = await uploadVideoToGemini(apiKey, source.videoUrl, referer);
      if (uploadedFile) {
        parts.push({
          file_data: {
            mime_type: 'video/mp4',
            file_uri: uploadedFile.fileUri,
          },
        });
        mediaMode = 'video';
      }
    }

    // Ưu tiên 2: Nếu là bài ảnh (Threads, TikTok photo mode, FB/IG) hoặc upload video thất bại -> tải tối đa 4 ảnh gửi thẳng cho Gemini
    if (!uploadedFile) {
      const candidateImgs =
        source.imageUrls.length > 0
          ? source.imageUrls
          : source.thumbnailUrl
          ? [source.thumbnailUrl]
          : [];
      const inlineParts = await Promise.all(
        candidateImgs.slice(0, 4).map((u) => fetchImageInlinePart(u))
      );
      for (const p of inlineParts) {
        if (p) {
          parts.push(p);
          analyzedImagesCount += 1;
        }
      }
      if (analyzedImagesCount > 0) {
        mediaMode = 'images';
      }
    }

    parts.push({
      text: `${GEMINI_UNIVERSAL_PROMPT}\n\nNền tảng: ${source.platform}\nĐường dẫn: ${
        source.resolvedUrl
      }\nKênh / Tác giả: ${source.authorName || '(không rõ)'}\nCaption gốc: ${
        source.caption || '(trống)'
      }\nThẻ vị trí (POI): ${JSON.stringify(source.poi ?? {})}\nThông tin bổ sung: ${
        source.extraText || '(không có)'
      }`,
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

    if (!genRes.ok) {
      return { result: null, mediaMode, analyzedImagesCount };
    }
    const data = (await genRes.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';
    if (!rawText) {
      return { result: null, mediaMode, analyzedImagesCount };
    }

    const cleanedJson = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleanedJson) as GeminiUniversalResult;
    return { result: parsed, mediaMode, analyzedImagesCount };
  } catch {
    return { result: null, mediaMode, analyzedImagesCount };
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
  return /(?:hà\s*nội|hồ\s*chí\s*minh|tp\.?\s*hcm|sài\s*gòn|đà\s*nẵng|hải\s*phòng|cần\s*thơ|huế|nha\s*trang|đà\s*lạt|vũng\s*tàu|bình\s*dương|đồng\s*nai|sóc\s*sơn|ba\s*vì|ninh\s*bình|hạ\s*long|quảng\s*ninh|lào\s*cai|sa\s*pa)/i.test(
    address
  );
}

function fallbackDetectDomain(text: string): 'food' | 'hangout' {
  const lower = text.toLowerCase();
  const hangoutKeywords = [
    'khu du lịch',
    'cắm trại',
    'camping',
    'glamping',
    'trò chơi',
    'vui chơi',
    'công viên',
    'khu sinh thái',
    'dã ngoại',
    'homestay',
    'resort',
    'check-in',
    'bảo tàng',
    'workshop',
    'vườn thú',
    'thủy cung',
  ];
  return hangoutKeywords.some((kw) => lower.includes(kw)) ? 'hangout' : 'food';
}

export async function handleAnalyzeLinkRequest(
  request: Request,
  env: Env
): Promise<Response> {
  const reqUrl = new URL(request.url);
  const urlParam = reqUrl.searchParams.get('url')?.trim() ?? '';
  const latParam = reqUrl.searchParams.get('lat');
  const lngParam = reqUrl.searchParams.get('lng');
  const nearLat = latParam !== null ? Number(latParam) : null;
  const nearLng = lngParam !== null ? Number(lngParam) : null;

  const platform = detectPlatform(urlParam);
  if (!urlParam || !platform) {
    return errorResponse(
      'Đường dẫn không hợp lệ. Vui lòng dán link TikTok, Threads, Facebook, Maps hoặc Web bắt đầu bằng https://',
      400
    );
  }

  try {
    let source: ExtractedSourceContent;
    if (platform === 'tiktok') {
      source = await extractTikTokSource(urlParam);
    } else if (platform === 'threads') {
      source = await extractThreadsSource(urlParam);
    } else {
      source = await extractGenericWebSource(urlParam, platform);
    }

    if (
      !source.caption &&
      !source.thumbnailUrl &&
      !source.videoUrl &&
      source.imageUrls.length === 0 &&
      !source.extraText
    ) {
      return errorResponse(
        'Không thể đọc nội dung tự động từ đường dẫn này — bạn vẫn có thể điền tay bình thường nhé!',
        502
      );
    }

    const fallbackParsed = parseVietnameseFoodInfo(source.caption, source.poi);

    const geminiKey = env.GEMINI_API_KEY?.trim() ?? '';
    const {
      result: aiResult,
      mediaMode,
      analyzedImagesCount,
    } = geminiKey
      ? await analyzeMultimodalWithGemini(geminiKey, source)
      : { result: null, mediaMode: 'text' as const, analyzedImagesCount: 0 };

    const suggestedDomain: 'food' | 'hangout' =
      aiResult?.domain === 'hangout' || aiResult?.domain === 'food'
        ? aiResult.domain
        : fallbackDetectDomain(`${source.caption} ${source.extraText}`);

    const suggestedName = aiResult?.spotName?.trim() || fallbackParsed.suggestedName || '';
    let suggestedAddress = normalizeAddressForMaps(
      aiResult?.address?.trim() || fallbackParsed.suggestedAddress || ''
    );
    const suggestedPriceRange =
      aiResult?.priceRange?.trim() || fallbackParsed.suggestedPriceRange || '';

    // Chuẩn hóa category theo đúng lĩnh vực (food hoặc hangout)
    let suggestedCategory = 'other';
    if (suggestedDomain === 'hangout') {
      suggestedCategory =
        aiResult?.category && VALID_HANGOUT_CATEGORIES.has(aiResult.category)
          ? aiResult.category
          : 'park';
    } else {
      suggestedCategory =
        aiResult?.category && VALID_FOOD_CATEGORIES.has(aiResult.category)
          ? aiResult.category
          : fallbackParsed.suggestedCategory;
    }

    const locationHint = aiResult?.locationHint?.trim() ?? '';
    const baseSummary = aiResult?.summary?.trim() ?? '';
    const suggestedSummary = [locationHint, baseSummary].filter(Boolean).join(' • ');

    if (
      suggestedAddress &&
      !hasCityInAddress(suggestedAddress) &&
      fallbackParsed.suggestedAddress &&
      hasCityInAddress(fallbackParsed.suggestedAddress)
    ) {
      const cityPart = fallbackParsed.suggestedAddress.split(',').pop()?.trim();
      if (cityPart) suggestedAddress = `${suggestedAddress}, ${cityPart}`;
    }

    let suggestedDishes: SuggestedItem[] = [];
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
        .slice(0, 10);
    } else if (fallbackParsed.suggestedDishes.length > 0) {
      suggestedDishes = fallbackParsed.suggestedDishes.map((dishName) => ({ name: dishName }));
    }

    // Tự động tìm tọa độ (lat, lng) để tính khoảng cách km
    let suggestedLat: number | null = null;
    let suggestedLng: number | null = null;
    const geoQuery =
      suggestedAddress && suggestedAddress.length >= 6
        ? suggestedAddress
        : [suggestedName, suggestedAddress].filter(Boolean).join(', ');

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
      sourcePlatform: source.platform,
      resolvedUrl: source.resolvedUrl,
      caption: suggestedSummary
        ? `${suggestedSummary}\n${source.caption}`.trim()
        : source.caption,
      authorName: source.authorName,
      thumbnailUrl: source.thumbnailUrl || source.imageUrls[0] || '',
      suggestedDomain,
      suggestedName,
      suggestedAddress,
      suggestedDishes,
      suggestedPriceRange,
      suggestedCategory,
      suggestedSummary,
      suggestedLat,
      suggestedLng,
      aiUsed: Boolean(aiResult),
      mediaMode,
      analyzedImagesCount,
    });
  } catch {
    return errorResponse('Lỗi kết nối khi phân tích đường dẫn, vui lòng thử lại', 502);
  }
}

// GET /api/analyze-link?url=...&lat=...&lng=...
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  return handleAnalyzeLinkRequest(request, env);
};

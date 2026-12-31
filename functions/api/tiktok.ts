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

// Gợi ý nhanh tầm giá và tên quán từ caption video TikTok
function extractHintsFromCaption(caption: string) {
  const cleanCaption = caption
    .replace(/#[^\s#]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const priceMatch = cleanCaption.match(/(\d{2,3}\s?[kK](?:\s?[-–~]\s?\d{2,3}\s?[kK])?)/);
  const suggestedPriceRange = priceMatch ? priceMatch[1].replace(/\s+/g, '').toLowerCase() : '';

  const firstClause = cleanCaption.split(/[|\n.!?•-]/)[0]?.trim() ?? '';
  const suggestedName = firstClause.slice(0, 60);

  return { suggestedName, suggestedPriceRange };
}

// GET /api/tiktok?url=... — Giải mã link rút gọn vt.tiktok.com và đọc metadata từ TikTok oEmbed
export const onRequestGet: PagesFunction<Env> = async ({ request }) => {
  const urlParam = new URL(request.url).searchParams.get('url')?.trim() ?? '';
  if (!urlParam || !isValidTikTokUrl(urlParam)) {
    return errorResponse('Đường dẫn TikTok không hợp lệ', 400);
  }

  try {
    let resolvedUrl = urlParam;
    const redirectRes = await fetch(urlParam, {
      method: 'GET',
      redirect: 'follow',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      },
    });
    if (redirectRes.url && isValidTikTokUrl(redirectRes.url)) {
      resolvedUrl = redirectRes.url.split('?')[0];
    }

    const oembedUrl = `https://www.tiktok.com/oembed?url=${encodeURIComponent(resolvedUrl)}`;
    const oembedRes = await fetch(oembedUrl);
    if (!oembedRes.ok) {
      return errorResponse('Không thể lấy thông tin từ video TikTok này', 502);
    }

    const data = (await oembedRes.json()) as {
      title?: string;
      author_name?: string;
      thumbnail_url?: string;
    };

    const caption = data.title?.trim() ?? '';
    const { suggestedName, suggestedPriceRange } = extractHintsFromCaption(caption);

    return jsonResponse({
      resolvedUrl,
      caption,
      authorName: data.author_name?.trim() ?? '',
      thumbnailUrl: data.thumbnail_url?.trim() ?? '',
      suggestedName,
      suggestedPriceRange,
    });
  } catch {
    return errorResponse('Lỗi kết nối tới TikTok, vui lòng thử lại', 502);
  }
};

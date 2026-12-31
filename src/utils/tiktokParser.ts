// Bộ phân tích caption & thẻ vị trí (POI) TikTok tiếng Việt để tách tên quán, món ăn, địa chỉ và giá

export interface TikTokPoiInfo {
  name?: string;
  address?: string;
  city?: string;
}

export interface ParsedFoodInfo {
  suggestedName: string;
  suggestedAddress: string;
  suggestedDishes: string[];
  suggestedPriceRange: string;
  suggestedCategory: 'noodle' | 'drink' | 'rice' | 'hotpot' | 'snack' | 'other';
}

// Danh sách mẫu nhận diện món ăn phổ biến tại Việt Nam (ưu tiên cụm từ đầy đủ trước)
const VIETNAMESE_DISH_PATTERNS: RegExp[] = [
  /bún\s+bò(?:\s+huế)?/gi,
  /bún\s+đậu(?:\s+mắm\s+tôm)?/gi,
  /bún\s+chả(?:\s+hà\s+nội|\s+cá)?/gi,
  /bún\s+riêu(?:\s+cua)?/gi,
  /bún\s+thịt\s+nướng/gi,
  /bún\s+mắm/gi,
  /bún\s+thái/gi,
  /bún\s+ốc/gi,
  /phở\s+(?:bò|gà|cuốn|trộn|khô|tái\s+lăn)/gi,
  /hủ\s+tiếu(?:\s+nam\s+vang|\s+gõ|\s+mực|\s+xào)?/gi,
  /bánh\s+canh(?:\s+cua|\s+ghẹ|\s+cá\s+lóc)?/gi,
  /mì\s+(?:cay|quảng|vịt\s+tiềm|trộn|vằn\s+thắn|kéo|tương\s+đen|ý)/gi,
  /bánh\s+mì(?:\s+chảo|\s+thịt\s+nướng|\s+heo\s+quay|\s+xíu\s+mại|\s+pate|\s+dân\s+tổ)?/gi,
  /cơm\s+(?:tấm(?:\s+sườn(?:\s+bì\s+chả)?)?|gà(?:\s+xối\s+mỡ)?|niêu|cháy|thố|trộn|bò\s+lúc\s+lắc|sườn)/gi,
  /xôi\s+(?:mặn|xéo|gà|khúc|sầu\s+riêng)/gi,
  /lẩu\s+(?:gà\s+lá\s+é|thái|bò(?:\s+nhúng\s+dấm)?|hải\s+sản|cá\s+kèo|riêu\s+cua|ếch|nướng|tứ\s+xuyên|mắm|tokbokki)/gi,
  /nướng\s+(?:ngói|than\s+hoa|hàn\s+quốc|bbq|lụi|bò\s+tảng)/gi,
  /bò\s+(?:né|bít\s+tết|tơ|kho|nhúng\s+dấm)/gi,
  /gà\s+(?:rán|nướng|ủ\s+muối|sốt\s+cay|rút\s+xương)/gi,
  /ốc\s+(?:hương|len|mỡ|bươu|nhồi\s+thịt)/gi,
  /trà\s+(?:sữa(?:\s+trân\s+châu|\s+nướng|\s+ô\s+long|\s+kem\s+cheese)?|đào(?:\s+cam\s+sả)?|vải|mãng\s+cầu|trái\s+cây|chanh\s+giã\s+tay|tắc)/gi,
  /(?:cà\s+phê(?:\s+muối|\s+trứng|\s+sữa\s+đá|\s+cốt\s+dừa)?|matcha\s+latte|bạc\s+xỉu|sinh\s+tố)/gi,
  /chè\s+(?:thái|khúc\s+bạch|bưởi|dừa\s+dầm|sầu\s+riêng|bơ|thập\s+cẩm|đậu\s+đỏ)/gi,
  /bánh\s+(?:tráng\s+(?:nướng|trộn|cuốn|phơi\s+sương)|xèo|cuốn|khọt|bèo|nậm|lọc|đúc\s+nóng|flan|bông\s+lan\s+trứng\s+muối|su\s+kem|gối|giò|tôm)/gi,
  /(?:nem\s+nướng(?:\s+nha\s+trang)?|nem\s+chua\s+rán|chân\s+gà\s+sả\s+tắc|tàu\s+hũ|kem\s+bơ|kem\s+xôi|dimsum|sushi|ramen|udon|tokbokki|kimbap|pizza|pasta|steak)/gi,
];

// Ánh xạ hashtag địa danh phổ biến (khi caption chỉ gắn hashtag khu vực)
const HASHTAG_LOCATION_MAP: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /#(?:quan1|q1)\b/i, label: 'Quận 1, TP.HCM' },
  { pattern: /#(?:quan2|q2|thaodien)\b/i, label: 'Thảo Điền, TP. Thủ Đức, TP.HCM' },
  { pattern: /#(?:quan3|q3)\b/i, label: 'Quận 3, TP.HCM' },
  { pattern: /#(?:quan4|q4)\b/i, label: 'Quận 4, TP.HCM' },
  { pattern: /#(?:quan5|q5)\b/i, label: 'Quận 5, TP.HCM' },
  { pattern: /#(?:quan7|q7)\b/i, label: 'Quận 7, TP.HCM' },
  { pattern: /#(?:quan10|q10)\b/i, label: 'Quận 10, TP.HCM' },
  { pattern: /#(?:binhthanh)\b/i, label: 'Quận Bình Thạnh, TP.HCM' },
  { pattern: /#(?:phunhuan)\b/i, label: 'Quận Phú Nhuận, TP.HCM' },
  { pattern: /#(?:tanbinh)\b/i, label: 'Quận Tân Bình, TP.HCM' },
  { pattern: /#(?:govap)\b/i, label: 'Quận Gò Vấp, TP.HCM' },
  { pattern: /#(?:thuduc)\b/i, label: 'TP. Thủ Đức, TP.HCM' },
  { pattern: /#(?:caugiay)\b/i, label: 'Quận Cầu Giấy, Hà Nội' },
  { pattern: /#(?:dongda)\b/i, label: 'Quận Đống Đa, Hà Nội' },
  { pattern: /#(?:hoankiem|phoco)\b/i, label: 'Quận Hoàn Kiếm, Hà Nội' },
  { pattern: /#(?:haibatrung)\b/i, label: 'Quận Hai Bà Trưng, Hà Nội' },
  { pattern: /#(?:badinh)\b/i, label: 'Quận Ba Đình, Hà Nội' },
  { pattern: /#(?:thanhxuan)\b/i, label: 'Quận Thanh Xuân, Hà Nội' },
  { pattern: /#(?:tayho)\b/i, label: 'Quận Tây Hồ, Hà Nội' },
  { pattern: /#(?:hadong)\b/i, label: 'Quận Hà Đông, Hà Nội' },
  { pattern: /#(?:longbien)\b/i, label: 'Quận Long Biên, Hà Nội' },
  { pattern: /#[a-z0-9_]*danang[a-z0-9_]*/i, label: 'Đà Nẵng' },
  { pattern: /#[a-z0-9_]*hanoi[a-z0-9_]*|#hn\b/i, label: 'Hà Nội' },
  { pattern: /#[a-z0-9_]*(?:saigon|tphcm|hcm)[a-z0-9_]*/i, label: 'TP.HCM' },
];

function stripAccents(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

function capitalizeDish(raw: string): string {
  const clean = raw.trim().replace(/\s+/g, ' ');
  if (!clean) return '';
  return clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase();
}

function detectCategoryFromText(text: string): ParsedFoodInfo['suggestedCategory'] {
  const ascii = stripAccents(text);
  const rules: Array<{ cat: ParsedFoodInfo['suggestedCategory']; words: string[] }> = [
    { cat: 'rice', words: ['banh mi', 'com ', 'xoi', 'banh xeo', 'banh cuon', 'ga ran', 'steak', 'sushi', 'kimbap', 'bo ne', 'nem nuong'] },
    { cat: 'hotpot', words: ['lau', 'nuong', 'bbq', 'buffet', 'oc ', 'hai san', 'dimsum', 'tokbokki'] },
    { cat: 'drink', words: ['tra sua', 'ca phe', 'cafe', 'coffee', 'matcha', 'tra dao', 'tra chanh', 'tra vai', 'tra tac', 'bac xiu', 'sinh to'] },
    { cat: 'snack', words: ['an vat', 'che ', 'kem ', 'banh trang', 'tau hu', 'banh flan', 'banh bong lan', 'dorayaki', 'chan ga'] },
    { cat: 'noodle', words: ['bun ', 'pho ', 'hu tieu', 'banh canh', 'mi cay', 'mi quang', 'mi tron', 'mi vit', 'ramen', 'udon', 'mien '] },
  ];

  for (const rule of rules) {
    if (rule.words.some((w) => ascii.includes(w))) {
      return rule.cat;
    }
  }
  return 'other';
}

// Tách địa chỉ từ POI hoặc caption TikTok (hỗ trợ nhiều kiểu viết review Việt Nam)
function extractAddress(caption: string, poi?: TikTokPoiInfo): string {
  const poiAddress = [poi?.address?.trim(), poi?.city?.trim()]
    .filter((v): v is string => Boolean(v))
    .filter((val, idx, arr) => arr.indexOf(val) === idx)
    .join(', ');
  if (poiAddress.length >= 4) return poiAddress;

  // Mẫu 1: Có biểu tượng hoặc tiền tố rõ ràng (📍, 🏠, Địa chỉ:, Đ/c:, CS1:, Ở tại...)
  const explicitPatterns = [
    /(?:📍|🏠|🗺️|📌)\s*([^\n#|]{5,120})/i,
    /(?:địa\s*chỉ|đ\/c|đc|address|cơ\s*sở\s*\d*|cs\s*\d*)\s*[:：-]?\s*([^\n#|]{5,120})/i,
  ];
  for (const regex of explicitPatterns) {
    const match = caption.match(regex);
    if (match?.[1]) {
      const cleaned = match[1].trim().replace(/[.,;•-]+$/, '').trim();
      if (cleaned.length >= 5) return cleaned;
    }
  }

  // Mẫu 2: Dạng số nhà + tên đường + quận/phường/thành phố (vd: "123 Nguyễn Trãi, Q.5, TP.HCM" hoặc "45 ngõ 12 Cầu Giấy, Hà Nội")
  const streetPattern =
    /(\b(?:số\s+)?\d{1,4}[A-Za-z]?(?:\/\d{1,4})*\s+(?:ngõ\s+\d+\s+|hẻm\s+\d+\s+)?(?:đường\s+|phố\s+)?[\p{L}\d\s]{2,40}(?:,\s*(?:p\.?\s*|phường\s+|q\.?\s*|quận\s+|tp\.?\s*|hà\s*nội|hcm|tp\.?\s*hcm|sài\s*gòn|đà\s*nẵng|thủ\s*đức|bình\s*thạnh|cầu\s*giấy|đống\s*đa|hoàn\s*kiếm|tân\s*bình|phú\s*nhuận|gò\s*vấp)[\p{L}\d\s.]*){0,3})/iu;
  const streetMatch = caption.match(streetPattern);
  if (streetMatch?.[1]) {
    const cleaned = streetMatch[1].trim().replace(/[.,;•-]+$/, '').trim();
    if (cleaned.length >= 8) return cleaned;
  }

  // Mẫu 3: Fallback từ hashtag khu vực (#quan3, #caugiay, #hanoi...)
  for (const item of HASHTAG_LOCATION_MAP) {
    if (item.pattern.test(caption)) {
      return item.label;
    }
  }

  return '';
}

// Tách tên quán/tiêu đề sạch (bỏ emoji, hashtag, phần địa chỉ/giá thừa)
function extractSpotName(caption: string, dishes: string[], poi?: TikTokPoiInfo): string {
  if (poi?.name?.trim()) {
    return poi.name.trim().slice(0, 70);
  }

  // Ưu tiên cụm có chữ "Quán / Tiệm / Nhà hàng / Bếp..."
  const namedShopMatch = caption.match(
    /((?:quán|tiệm|nhà\s+hàng|bếp|lẩu|bún|phở|cơm|bánh\s+mì|trà\s+sữa)\s+[\p{L}\d\s&'-]{2,36})/iu
  );
  if (namedShopMatch?.[1]) {
    const candidate = namedShopMatch[1]
      .split(/(?:📍|🏠|địa\s*chỉ|giá|chỉ\s+\d|ở\s+\d|#|\n|[,.!?|])/i)[0]
      .trim();
    if (candidate.length >= 4) {
      return candidate.slice(0, 65);
    }
  }

  // Lấy dòng/câu đầu đã dọn sạch hashtag và ký hiệu đặc biệt
  const cleaned = caption
    .replace(/#[^\s#]+/g, '')
    .replace(/(?:📍|🏠|🗺️|📌)[^\n|]*/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const firstClause = cleaned.split(/[\n|•!?]/)[0]?.trim() ?? '';
  if (firstClause.length >= 3) {
    return firstClause.slice(0, 65);
  }

  return dishes[0] ?? '';
}

// Hàm chính: phân tích caption + POI TikTok thành dữ liệu gợi ý đầy đủ cho form Thêm quán
export function parseVietnameseFoodInfo(
  caption: string,
  poi?: TikTokPoiInfo
): ParsedFoodInfo {
  const safeCaption = caption ?? '';

  // 1. Tách tầm giá (vd: "35k-55k", "45k", "25K - 40K")
  const priceMatch = safeCaption.match(/(\d{2,3}\s?[kK](?:\s?[-–~]\s?\d{2,3}\s?[kK])?)/);
  const suggestedPriceRange = priceMatch
    ? priceMatch[1].replace(/\s+/g, '').toLowerCase()
    : '';

  // 2. Tách danh sách món ăn cụ thể từ caption
  const dishMap = new Map<string, string>();
  const combinedForDish = `${poi?.name ?? ''} ${safeCaption}`;
  for (const regex of VIETNAMESE_DISH_PATTERNS) {
    const matches = combinedForDish.match(regex);
    if (!matches) continue;
    for (const raw of matches) {
      const normalizedKey = stripAccents(raw.trim().replace(/\s+/g, ' '));
      if (!dishMap.has(normalizedKey)) {
        dishMap.set(normalizedKey, capitalizeDish(raw));
      }
    }
  }
  const suggestedDishes = Array.from(dishMap.values()).slice(0, 5);

  // 3. Tách địa chỉ
  const suggestedAddress = extractAddress(safeCaption, poi);

  // 4. Tách tên quán
  const suggestedName = extractSpotName(safeCaption, suggestedDishes, poi);

  // 5. Nhận diện nhóm món ăn
  const suggestedCategory = detectCategoryFromText(
    `${suggestedName} ${suggestedDishes.join(' ')} ${safeCaption}`
  );

  return {
    suggestedName,
    suggestedAddress: normalizeAddressForMaps(suggestedAddress),
    suggestedDishes,
    suggestedPriceRange,
    suggestedCategory,
  };
}

// Chuẩn hóa địa chỉ để Google Maps tìm chính xác (lọc mã Plus Code lạ & cụm định hướng "đối diện / nằm cạnh / gần...")
export function normalizeAddressForMaps(rawAddress: string): string {
  let clean = (rawAddress ?? '').trim();
  if (!clean) return '';

  // 1. Xóa mã Plus Code kiểu "2R6J5HC," hoặc "2R6J+5HC," ở đầu địa chỉ
  clean = clean.replace(/^[A-Z0-9]{4,8}(?:\+[A-Z0-9]{2,4})?\s*[,\-–]?\s*/i, '');

  // 2. Xóa các cụm từ chỉ vị trí tương đối ở đầu để Google Maps định vị đúng số nhà/địa điểm mốc
  clean = clean.replace(
    /^(?:quán\s+)?(?:nằm\s+)?(?:ở\s+)?(?:ngay\s+)?(?:đối\s+diện|bên\s+cạnh|nằm\s+cạnh|sát\s+cạnh|sát\s+vách|cạnh\s+bên|cạnh|kế\s+bên|kế|gần\s+ngay|gần|đầu|cuối|trong|trước\s+cửa|trước\s+cổng|sau\s+lưng|vỉa\s+hè|ngã\s+tư\s+gần)\s+(?:số\s+nhà\s+|số\s+)?/iu,
    ''
  );

  // 3. Xóa phần chú thích trong ngoặc đơn thừa kiểu "(gửi xe bên cạnh)"
  clean = clean.replace(/\([^)]{3,60}\)/g, ' ');

  // 4. Chuẩn hóa dấu phẩy và khoảng trắng
  clean = clean
    .replace(/\s*,\s*/g, ', ')
    .replace(/,{2,}/g, ',')
    .replace(/\s+/g, ' ')
    .replace(/^[,\s-]+|[,\s-]+$/g, '')
    .trim();

  return clean;
}

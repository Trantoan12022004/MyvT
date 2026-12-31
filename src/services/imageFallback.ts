import { FoodCategory, Spot } from '@/types/models';
import { FOOD_CATEGORIES, getCategoryMeta } from '@/values/categories';

// Bỏ dấu tiếng Việt để tăng độ chính xác khi nhận diện từ khóa không dấu
function stripVietnameseAccents(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Kiểm tra khớp từ khóa theo ranh giới từ (tránh khớp nhầm "mì" trong "minh" hoặc "dimsum")
function matchesWholePhrase(haystack: string, phrase: string): boolean {
  const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegex(phrase)}($|[^a-z0-9])`, 'i');
  return pattern.test(haystack);
}

// Tự động đoán nhóm món dựa vào tên quán, tên món hoặc caption TikTok
// Ưu tiên cụm từ dài hơn (ví dụ "bánh mì" -> rice thay vì khớp nhầm "mì" -> noodle)
export function detectFoodCategory(text: string): FoodCategory {
  const normalized = stripVietnameseAccents(text);
  if (!normalized) return 'other';

  let bestCategory: FoodCategory = 'other';
  let bestLength = 0;

  for (const category of FOOD_CATEGORIES) {
    if (category.id === 'other') continue;
    for (const keyword of category.keywords) {
      const kwAscii = stripVietnameseAccents(keyword);
      if (kwAscii.length > bestLength && matchesWholePhrase(normalized, kwAscii)) {
        bestLength = kwAscii.length;
        bestCategory = category.id;
      }
    }
  }

  return bestCategory;
}

export interface ResolvedSpotImage {
  src: string;
  tier: 'custom' | 'tiktok' | 'anime_fallback';
}

// Cơ chế chọn ảnh 3 tầng: Ảnh chụp WebP -> Ảnh bìa TikTok -> Ảnh anime 2D offline
export function resolveSpotImage(
  spot: Pick<Spot, 'customPhoto' | 'tiktokThumbnail' | 'category'>
): ResolvedSpotImage {
  if (spot.customPhoto?.trim()) {
    return {
      src: spot.customPhoto.trim(),
      tier: 'custom',
    };
  }

  if (spot.tiktokThumbnail?.trim()) {
    return {
      src: spot.tiktokThumbnail.trim(),
      tier: 'tiktok',
    };
  }

  return {
    src: getCategoryMeta(spot.category).fallbackImage,
    tier: 'anime_fallback',
  };
}

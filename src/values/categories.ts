import { FoodCategory, HangoutCategory, SpotCategory, SpotDomain } from '@/types/models';
import { DORAEMON_ASSETS } from './theme';
import { STRINGS } from './strings';

export interface CategoryMeta {
  id: SpotCategory;
  domain: SpotDomain;
  label: string;
  fallbackImage: string;
  keywords: string[];
}

// Danh mục 6 nhóm món ăn (Tab 1 · Túi thần kỳ)
export const FOOD_CATEGORIES: Array<CategoryMeta & { id: FoodCategory }> = [
  {
    id: 'noodle',
    domain: 'food',
    label: STRINGS.categories.noodle,
    fallbackImage: DORAEMON_ASSETS.food.noodle,
    keywords: [
      'bún',
      'phở',
      'hủ tiếu',
      'mì',
      'mỳ',
      'bánh canh',
      'miến',
      'ramen',
      'udon',
      'bánh đa',
      'cao lầu',
    ],
  },
  {
    id: 'drink',
    domain: 'food',
    label: STRINGS.categories.drink,
    fallbackImage: DORAEMON_ASSETS.food.drink,
    keywords: [
      'trà sữa',
      'cà phê',
      'cafe',
      'coffee',
      'matcha',
      'trà trái cây',
      'trà đào',
      'nước ép',
      'sinh tố',
      'latte',
    ],
  },
  {
    id: 'rice',
    domain: 'food',
    label: STRINGS.categories.rice,
    fallbackImage: DORAEMON_ASSETS.food.rice,
    keywords: [
      'cơm',
      'bánh mì',
      'xôi',
      'bánh xèo',
      'bánh cuốn',
      'gà rán',
      'steak',
      'sushi',
      'kimbap',
      'cháo',
    ],
  },
  {
    id: 'hotpot',
    domain: 'food',
    label: STRINGS.categories.hotpot,
    fallbackImage: DORAEMON_ASSETS.food.hotpot,
    keywords: ['lẩu', 'nướng', 'bbq', 'buffet', 'ốc', 'hải sản', 'dimsum', 'tokbokki'],
  },
  {
    id: 'snack',
    domain: 'food',
    label: STRINGS.categories.snack,
    fallbackImage: DORAEMON_ASSETS.food.snack,
    keywords: [
      'ăn vặt',
      'chè',
      'kem',
      'bánh tráng',
      'tàu hũ',
      'bánh ngọt',
      'tráng miệng',
      'dorayaki',
      'bánh flan',
      'bánh bông lan',
    ],
  },
  {
    id: 'other',
    domain: 'food',
    label: STRINGS.categories.other,
    fallbackImage: DORAEMON_ASSETS.food.other,
    keywords: [],
  },
];

// Danh mục 6 nhóm địa điểm đi chơi (Tab 2 · Cánh cửa thần kỳ)
export const HANGOUT_CATEGORIES: Array<CategoryMeta & { id: HangoutCategory }> = [
  {
    id: 'camping',
    domain: 'hangout',
    label: STRINGS.hangoutCategories.camping,
    fallbackImage: DORAEMON_ASSETS.food.other,
    keywords: ['cắm trại', 'camping', 'glamping', 'lều', 'dã ngoại', 'picnic', 'homestay', 'resort'],
  },
  {
    id: 'park',
    domain: 'hangout',
    label: STRINGS.hangoutCategories.park,
    fallbackImage: DORAEMON_ASSETS.food.snack,
    keywords: [
      'khu du lịch',
      'công viên',
      'sinh thái',
      'vườn thú',
      'thủy cung',
      'biển',
      'hồ',
      'núi',
      'trải nghiệm',
    ],
  },
  {
    id: 'entertainment',
    domain: 'hangout',
    label: STRINGS.hangoutCategories.entertainment,
    fallbackImage: DORAEMON_ASSETS.food.hotpot,
    keywords: [
      'trò chơi',
      'vui chơi',
      'bowling',
      'bắn cung',
      'board game',
      'workshop',
      'tô tượng',
      'làm gốm',
      'rạp phim',
      'karaoke',
      'bi-a',
    ],
  },
  {
    id: 'cafe_view',
    domain: 'hangout',
    label: STRINGS.hangoutCategories.cafe_view,
    fallbackImage: DORAEMON_ASSETS.food.drink,
    keywords: ['sống ảo', 'view đẹp', 'rooftop', 'sân thượng', 'ngắm hoàng hôn', 'cafe view'],
  },
  {
    id: 'checkin',
    domain: 'hangout',
    label: STRINGS.hangoutCategories.checkin,
    fallbackImage: DORAEMON_ASSETS.food.rice,
    keywords: ['check-in', 'checkin', 'chụp ảnh', 'bảo tàng', 'triển lãm', 'phố đi bộ', 'di tích'],
  },
  {
    id: 'other',
    domain: 'hangout',
    label: STRINGS.hangoutCategories.other,
    fallbackImage: DORAEMON_ASSETS.food.other,
    keywords: [],
  },
];

export function getCategoriesByDomain(domain: SpotDomain): CategoryMeta[] {
  return domain === 'hangout' ? HANGOUT_CATEGORIES : FOOD_CATEGORIES;
}

// Tra cứu nhanh metadata của 1 nhóm theo mã category & domain
export function getCategoryMeta(category: SpotCategory, domain?: SpotDomain): CategoryMeta {
  if (domain === 'hangout') {
    return (
      HANGOUT_CATEGORIES.find((item) => item.id === category) ??
      HANGOUT_CATEGORIES[HANGOUT_CATEGORIES.length - 1]
    );
  }
  const foodMatch = FOOD_CATEGORIES.find((item) => item.id === category);
  if (foodMatch) return foodMatch;
  const hangoutMatch = HANGOUT_CATEGORIES.find((item) => item.id === category);
  if (hangoutMatch) return hangoutMatch;
  return FOOD_CATEGORIES[FOOD_CATEGORIES.length - 1];
}

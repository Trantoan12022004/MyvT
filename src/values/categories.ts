import { FoodCategory } from '@/types/models';
import { DORAEMON_ASSETS } from './theme';
import { STRINGS } from './strings';

export interface CategoryMeta {
  id: FoodCategory;
  label: string;
  fallbackImage: string;
  keywords: string[];
}

// Danh mục 6 nhóm món ăn kèm ảnh fallback offline và từ khóa tự nhận diện
export const FOOD_CATEGORIES: CategoryMeta[] = [
  {
    id: 'noodle',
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
    label: STRINGS.categories.hotpot,
    fallbackImage: DORAEMON_ASSETS.food.hotpot,
    keywords: ['lẩu', 'nướng', 'bbq', 'buffet', 'ốc', 'hải sản', 'dimsum', 'tokbokki'],
  },
  {
    id: 'snack',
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
    label: STRINGS.categories.other,
    fallbackImage: DORAEMON_ASSETS.food.other,
    keywords: [],
  },
];

// Tra cứu nhanh metadata của 1 nhóm món theo mã category
export function getCategoryMeta(category: FoodCategory): CategoryMeta {
  return FOOD_CATEGORIES.find((item) => item.id === category) ?? FOOD_CATEGORIES[FOOD_CATEGORIES.length - 1];
}

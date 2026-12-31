// Các kiểu dữ liệu dùng chung xuyên suốt ứng dụng MyvT

export type FoodCategory = 'noodle' | 'drink' | 'rice' | 'hotpot' | 'snack' | 'other';

export type SpotStatus = 'wishlist' | 'visited';

export type TabKey = 'home' | 'random' | 'map' | 'diary';

export type AvatarKey = 'doraemon' | 'bell' | 'dorayaki';

// Thông tin người dùng hiện tại (lưu trong localStorage — không cần mã phòng)
export interface UserSession {
  displayName: string;
  avatar: AvatarKey;
}

// Chi tiết từng món ăn trong một quán
export interface Dish {
  id: string;
  spotId: string;
  name: string;
  priceVnd?: number;
  note: string;
  rating: number;
  tried: boolean;
  createdAt: number;
}

// Thông tin quán ăn / địa điểm ẩm thực
export interface Spot {
  id: string;
  name: string;
  address: string;
  lat: number | null;
  lng: number | null;
  category: FoodCategory;
  status: SpotStatus;
  priceRange: string;
  tiktokUrl: string;
  tiktokAuthor: string;
  tiktokCaption: string;
  tiktokThumbnail: string;
  customPhoto: string;
  overallRating: number;
  tags: string[];
  addedBy: string;
  lastEatenAt: number | null;
  createdAt: number;
  updatedAt: number;
  dishes: Dish[];
}

// Các kiểu dữ liệu dùng chung xuyên suốt ứng dụng MyvT v2 (Ăn uống & Đi chơi)

export type SpotDomain = 'food' | 'hangout';

export type SourcePlatform =
  | 'tiktok'
  | 'threads'
  | 'facebook'
  | 'instagram'
  | 'maps'
  | 'web'
  | 'manual';

export type FoodCategory = 'noodle' | 'drink' | 'rice' | 'hotpot' | 'snack' | 'other';

export type HangoutCategory =
  | 'camping'
  | 'park'
  | 'cafe_view'
  | 'entertainment'
  | 'checkin'
  | 'other';

export type SpotCategory = FoodCategory | HangoutCategory;

export type SpotStatus = 'wishlist' | 'visited';

export type TabKey = 'home' | 'random' | 'map' | 'diary';

export type AvatarKey = 'toan' | 'my' | 'doraemon' | 'bell' | 'dorayaki';

// Thông tin người dùng hiện tại (lưu trong localStorage — không cần mã phòng)
export interface UserSession {
  displayName: string;
  avatar: AvatarKey;
}

// Chi tiết từng món ăn (nếu là quán ăn) hoặc trò chơi / hoạt động / vé (nếu là điểm đi chơi)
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

// Thông tin quán ăn / địa điểm đi chơi
export interface Spot {
  id: string;
  name: string;
  address: string;
  lat: number | null;
  lng: number | null;
  domain?: SpotDomain; // Mặc định 'food' để tương thích 100% dữ liệu cũ
  sourcePlatform?: SourcePlatform;
  category: SpotCategory;
  status: SpotStatus;
  priceRange: string;
  tiktokUrl: string; // Giữ tên trường để tương thích ngược — lưu mọi loại link nguồn (TikTok/Threads/FB/Web)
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

// Chuẩn hóa lĩnh vực mặc định là 'food' cho các bản ghi v1 cũ
export function getSpotDomain(spot: Pick<Spot, 'domain'>): SpotDomain {
  return spot.domain === 'hangout' ? 'hangout' : 'food';
}

// Nhận diện nền tảng nguồn từ đường dẫn lưu trữ
export function detectSourcePlatformFromUrl(url: string): SourcePlatform {
  const clean = (url || '').trim().toLowerCase();
  if (!clean) return 'manual';
  if (clean.includes('tiktok.com')) return 'tiktok';
  if (clean.includes('threads.com') || clean.includes('threads.net')) return 'threads';
  if (clean.includes('facebook.com') || clean.includes('fb.watch') || clean.includes('fb.com')) {
    return 'facebook';
  }
  if (clean.includes('instagram.com')) return 'instagram';
  if (
    clean.includes('maps.app.goo.gl') ||
    clean.includes('goo.gl/maps') ||
    clean.includes('google.com/maps')
  ) {
    return 'maps';
  }
  return /^https?:\/\//i.test(clean) ? 'web' : 'manual';
}

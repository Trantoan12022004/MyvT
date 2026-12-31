import { AvatarKey, FoodCategory } from '@/types/models';

// Bảng màu khớp 100% Design Tokens trên Figma MyvT
export const THEME_COLORS = {
  doraemonBlue: '#0096E6',
  doraemonBlueDark: '#0077B8',
  doraemonBlueSoft: '#E6F5FE',
  collarRed: '#E53935',
  bellYellow: '#FFD54F',
  anywherePink: '#FF6B9D',
  dorayaki: '#B45309',
  bambooGreen: '#16A34A',
  comicCream: '#FFFDF7',
  inkNavy: '#1D3557',
  tiktokDark: '#161823',
} as const;

// Đường dẫn cố định tới bộ icon đã tách nền trong suốt & ảnh món ăn tối ưu trong public/assets/doraemon/
export const DORAEMON_ASSETS = {
  mascot: '/assets/doraemon/doraemon-mascot.png',
  pwaIcon: '/assets/doraemon/pwa-icon-512.png',
  avatarToan: '/assets/doraemon/avatar-toan.png',
  avatarMy: '/assets/doraemon/avatar-my.png',
  anywhereDoor: '/assets/doraemon/anywhere-door.png',
  pocket4d: '/assets/doraemon/pocket-4d.png',
  takeCopter: '/assets/doraemon/take-copter.png',
  goldenBell: '/assets/doraemon/golden-bell.png',
  dorayaki: '/assets/doraemon/dorayaki.png',
  nobitaDiary: '/assets/doraemon/nobita-diary.png',
  food: {
    noodle: '/assets/doraemon/bun-bo-hue.png',
    drink: '/assets/doraemon/tra-sua.png',
    rice: '/assets/doraemon/banh-mi-chao.png',
    hotpot: '/assets/doraemon/lau-ga-la-e.png',
    snack: '/assets/doraemon/an-vat-che.png',
    other: '/assets/doraemon/default-doraemon.png',
  } satisfies Record<FoodCategory, string>,
} as const;

// Biểu tượng đại diện chính (Toàn & My) kèm tương thích ngược với tài khoản cũ
export const AVATAR_ASSETS: Record<AvatarKey, string> = {
  toan: DORAEMON_ASSETS.avatarToan,
  my: DORAEMON_ASSETS.avatarMy,
  doraemon: DORAEMON_ASSETS.mascot,
  bell: DORAEMON_ASSETS.goldenBell,
  dorayaki: DORAEMON_ASSETS.dorayaki,
};

PRAGMA foreign_keys = ON;

-- Bảng lưu danh sách quán ăn & địa điểm đi chơi của 2 người dùng
CREATE TABLE IF NOT EXISTS spots (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  address TEXT DEFAULT '',
  lat REAL,
  lng REAL,
  domain TEXT NOT NULL DEFAULT 'food',
  source_platform TEXT DEFAULT '',
  category TEXT NOT NULL DEFAULT 'other',
  status TEXT NOT NULL DEFAULT 'wishlist',
  price_range TEXT DEFAULT '',
  tiktok_url TEXT DEFAULT '',
  tiktok_author TEXT DEFAULT '',
  tiktok_caption TEXT DEFAULT '',
  tiktok_thumbnail TEXT DEFAULT '',
  custom_photo TEXT DEFAULT '',
  overall_rating REAL DEFAULT 0,
  tags_json TEXT DEFAULT '[]',
  added_by TEXT DEFAULT '',
  last_eaten_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Bảng lưu từng món ăn chi tiết thuộc mỗi quán
CREATE TABLE IF NOT EXISTS dishes (
  id TEXT PRIMARY KEY,
  spot_id TEXT NOT NULL,
  name TEXT NOT NULL,
  price_vnd INTEGER,
  note TEXT DEFAULT '',
  rating REAL DEFAULT 0,
  tried INTEGER DEFAULT 0,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (spot_id) REFERENCES spots(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_spots_updated ON spots(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_dishes_spot ON dishes(spot_id);

-- Bảng lưu đăng ký nhận Web Push Notification miễn phí của điện thoại 2 người
CREATE TABLE IF NOT EXISTS push_subscriptions (
  endpoint TEXT PRIMARY KEY,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_name TEXT DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

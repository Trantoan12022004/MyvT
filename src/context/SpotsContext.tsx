import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Spot } from '@/types/models';
import {
  deleteSpotOptimistic,
  getLocalSpots,
  importSpotsLocal,
  syncWithServer,
  upsertSpotOptimistic,
} from '@/services/syncEngine';
import { useSession } from './SessionContext';

interface SpotsContextValue {
  spots: Spot[];
  isSyncing: boolean;
  pendingCount: number;
  lastSyncedAt: number | null;
  refreshNow: () => Promise<void>;
  saveSpot: (spot: Spot) => Promise<Spot>;
  removeSpot: (spotId: string) => Promise<void>;
  importBackup: (items: Spot[]) => Promise<void>;
  seedSampleSpots: () => Promise<void>;
}

const SpotsContext = createContext<SpotsContextValue | undefined>(undefined);

// 3 quán mẫu để người dùng trải nghiệm nhanh toàn bộ tính năng khi mới mở lần đầu
function buildSampleSpots(addedBy: string): Spot[] {
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  return [
    {
      id: 'sample-bun-bo-o-xuan',
      name: 'Bún Bò Huế O Xuân',
      address: '22 Nguyễn Hữu Cầu, Quận 1, TP.HCM',
      lat: 10.7892,
      lng: 106.6897,
      category: 'noodle',
      status: 'wishlist',
      priceRange: '45k-65k',
      tiktokUrl: 'https://www.tiktok.com/@foodreview',
      tiktokAuthor: 'Food Review SG',
      tiktokCaption: 'Bún bò Huế chuẩn vị chả cua siêu to ngay trung tâm Quận 1!',
      tiktokThumbnail: '',
      customPhoto: '',
      overallRating: 0,
      tags: ['bún bò', 'ăn trưa', 'ngon rẻ'],
      addedBy,
      lastEatenAt: null,
      createdAt: now - 2 * day,
      updatedAt: now - 2 * day,
      dishes: [
        {
          id: 'sample-dish-1',
          spotId: 'sample-bun-bo-o-xuan',
          name: 'Bún bò đặc biệt chả cua',
          priceVnd: 58000,
          note: 'Nước lèo thơm sả, nhớ gọi thêm quẩy',
          rating: 0,
          tried: false,
          createdAt: now - 2 * day,
        },
      ],
    },
    {
      id: 'sample-lau-ga-la-e',
      name: 'Lẩu Gà Lá É Tao Ngộ',
      address: '47c Trần Hưng Đạo, Quận 1, TP.HCM',
      lat: 10.7689,
      lng: 106.6951,
      category: 'hotpot',
      status: 'visited',
      priceRange: '120k-250k',
      tiktokUrl: 'https://www.tiktok.com/@saigonanngon',
      tiktokAuthor: 'Sài Gòn Ăn Ngon',
      tiktokCaption: 'Trời mưa đi ăn nồi lẩu gà lá é 2 người ấm bụng hết sẩy',
      tiktokThumbnail: '',
      customPhoto: '',
      overallRating: 5,
      tags: ['hẹn hò', 'trời mưa', 'lẩu'],
      addedBy,
      lastEatenAt: now - 10 * day,
      createdAt: now - 14 * day,
      updatedAt: now - 10 * day,
      dishes: [
        {
          id: 'sample-dish-3',
          spotId: 'sample-lau-ga-la-e',
          name: 'Nồi lẩu gà lá é nhỏ (2 người)',
          priceVnd: 220000,
          note: 'Măng giòn, nước thanh ngọt',
          rating: 5,
          tried: true,
          createdAt: now - 14 * day,
        },
      ],
    },
    {
      id: 'sample-the-canteen',
      name: 'The Canteen',
      address: '104 ngõ 4C Đặng Văn Ngữ, Đống Đa, Hà Nội',
      lat: 21.0102,
      lng: 105.8332,
      domain: 'food',
      sourcePlatform: 'tiktok',
      category: 'noodle',
      status: 'wishlist',
      priceRange: '39k-49k',
      tiktokUrl: '',
      tiktokAuthor: '',
      tiktokCaption: 'Tổ hợp ăn uống món Thái, Hàn, Nhật giá rẻ tại ngõ 4C Đặng Văn Ngữ',
      tiktokThumbnail: '',
      customPhoto: '',
      overallRating: 0,
      tags: ['món thái', 'ăn trưa'],
      addedBy,
      lastEatenAt: null,
      createdAt: now - day,
      updatedAt: now - day,
      dishes: [
        {
          id: 'sample-dish-4',
          spotId: 'sample-the-canteen',
          name: 'Mỳ tomyum chua cay',
          priceVnd: 39000,
          note: 'Bò, viên, trứng, rau',
          rating: 0,
          tried: false,
          createdAt: now - day,
        },
      ],
    },
    {
      id: 'sample-kdl-hai-dang',
      name: 'Khu Du Lịch Trải Nghiệm Hải Đăng',
      address: 'Xã Minh Phú, Huyện Sóc Sơn, Hà Nội',
      lat: 21.2698,
      lng: 105.8214,
      domain: 'hangout',
      sourcePlatform: 'tiktok',
      category: 'camping',
      status: 'wishlist',
      priceRange: '150k - 350k',
      tiktokUrl: 'https://www.tiktok.com/@haorongchoi/video/7673735007592123655',
      tiktokAuthor: 'haorongchoi',
      tiktokCaption: 'Khu du lịch trải nghiệm hơn 20 trò chơi, cắm trại & BBQ qua đêm gần Hà Nội',
      tiktokThumbnail: '',
      customPhoto: '',
      overallRating: 0,
      tags: ['cắm trại', 'cuối tuần', 'bbq'],
      addedBy,
      lastEatenAt: null,
      createdAt: now - day,
      updatedAt: now - day,
      dishes: [
        {
          id: 'sample-act-1',
          spotId: 'sample-kdl-hai-dang',
          name: 'Combo 20+ trò chơi & Cắm trại BBQ tối',
          priceVnd: 250000,
          note: 'Đi cuối tuần cùng nhau cực chill',
          rating: 0,
          tried: false,
          createdAt: now - day,
        },
      ],
    },
  ];
}

export const SpotsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { session } = useSession();
  const [spots, setSpots] = useState<Spot[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);

  const refreshNow = useCallback(async () => {
    setIsSyncing(true);
    try {
      const result = await syncWithServer();
      setSpots(result.spots);
      setPendingCount(result.pendingCount);
      setLastSyncedAt(result.syncedAt);
    } finally {
      setIsSyncing(false);
    }
  }, []);

  // Bước 1: Load 0ms từ IndexedDB -> Bước 2: Đồng bộ ngầm với Cloudflare D1
  useEffect(() => {
    let cancelled = false;
    void getLocalSpots().then((localItems) => {
      if (!cancelled) {
        setSpots(localItems);
      }
    });
    void refreshNow();

    const handleOnline = () => {
      void refreshNow();
    };
    window.addEventListener('online', handleOnline);

    return () => {
      cancelled = true;
      window.removeEventListener('online', handleOnline);
    };
  }, [refreshNow]);

  const saveSpot = useCallback(async (spot: Spot) => {
    const saved = await upsertSpotOptimistic(spot);
    setSpots((prev) => [saved, ...prev.filter((item) => item.id !== saved.id)]);
    return saved;
  }, []);

  const removeSpot = useCallback(async (spotId: string) => {
    setSpots((prev) => prev.filter((item) => item.id !== spotId));
    await deleteSpotOptimistic(spotId);
  }, []);

  const importBackup = useCallback(async (items: Spot[]) => {
    await importSpotsLocal(items);
    const localItems = await getLocalSpots();
    setSpots(localItems);
  }, []);

  const seedSampleSpots = useCallback(async () => {
    const samples = buildSampleSpots(session?.displayName || 'Doraemon');
    await importBackup(samples);
  }, [session?.displayName, importBackup]);

  return (
    <SpotsContext.Provider
      value={{
        spots,
        isSyncing,
        pendingCount,
        lastSyncedAt,
        refreshNow,
        saveSpot,
        removeSpot,
        importBackup,
        seedSampleSpots,
      }}
    >
      {children}
    </SpotsContext.Provider>
  );
};

// Hook truy cập toàn bộ danh sách quán và thao tác CRUD Local-First
export function useSpots(): SpotsContextValue {
  const ctx = useContext(SpotsContext);
  if (!ctx) {
    throw new Error('useSpots must be used inside SpotsProvider');
  }
  return ctx;
}

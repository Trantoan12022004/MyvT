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
  authError: boolean;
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
      address: '22 Nguyễn Hữu Cầu, Q.1, TP.HCM',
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
        {
          id: 'sample-dish-2',
          spotId: 'sample-bun-bo-o-xuan',
          name: 'Trà tắc xí muội',
          priceVnd: 15000,
          note: 'Mát lạnh giải ngấy',
          rating: 0,
          tried: false,
          createdAt: now - 2 * day,
        },
      ],
    },
    {
      id: 'sample-lau-ga-la-e',
      name: 'Lẩu Gà Lá É Tao Ngộ',
      address: '47c Trần Hưng Đạo, Q.1, TP.HCM',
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
      id: 'sample-tra-sua-matcha',
      name: 'Tiệm Trà Sữa Dora Matcha',
      address: '118 Võ Văn Tần, Q.3, TP.HCM',
      lat: 10.7745,
      lng: 106.6884,
      category: 'drink',
      status: 'wishlist',
      priceRange: '35k-55k',
      tiktokUrl: '',
      tiktokAuthor: '',
      tiktokCaption: '',
      tiktokThumbnail: '',
      customPhoto: '',
      overallRating: 0,
      tags: ['trà sữa', 'chill'],
      addedBy,
      lastEatenAt: null,
      createdAt: now - day,
      updatedAt: now - day,
      dishes: [
        {
          id: 'sample-dish-4',
          spotId: 'sample-tra-sua-matcha',
          name: 'Matcha Latte kem cheese',
          priceVnd: 48000,
          note: 'Chọn 50% đường vừa miệng',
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
  const [authError, setAuthError] = useState(false);

  const refreshNow = useCallback(async () => {
    if (!session?.roomKey) return;
    setIsSyncing(true);
    try {
      const result = await syncWithServer(session.roomKey);
      setSpots(result.spots);
      setPendingCount(result.pendingCount);
      setLastSyncedAt(result.syncedAt);
      setAuthError(Boolean(result.authError));
    } finally {
      setIsSyncing(false);
    }
  }, [session?.roomKey]);

  // Bước 1: Load 0ms từ IndexedDB -> Bước 2: Đồng bộ ngầm với Cloudflare D1
  useEffect(() => {
    if (!session?.roomKey) {
      setSpots([]);
      return;
    }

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
  }, [session?.roomKey, refreshNow]);

  const saveSpot = useCallback(
    async (spot: Spot) => {
      if (!session?.roomKey) return spot;
      const saved = await upsertSpotOptimistic(spot, session.roomKey);
      setSpots((prev) => [saved, ...prev.filter((item) => item.id !== saved.id)]);
      return saved;
    },
    [session?.roomKey]
  );

  const removeSpot = useCallback(
    async (spotId: string) => {
      if (!session?.roomKey) return;
      setSpots((prev) => prev.filter((item) => item.id !== spotId));
      await deleteSpotOptimistic(spotId, session.roomKey);
    },
    [session?.roomKey]
  );

  const importBackup = useCallback(
    async (items: Spot[]) => {
      if (!session?.roomKey) return;
      await importSpotsLocal(items, session.roomKey);
      const localItems = await getLocalSpots();
      setSpots(localItems);
    },
    [session?.roomKey]
  );

  const seedSampleSpots = useCallback(async () => {
    if (!session?.roomKey) return;
    const samples = buildSampleSpots(session.displayName);
    await importBackup(samples);
  }, [session?.roomKey, session?.displayName, importBackup]);

  return (
    <SpotsContext.Provider
      value={{
        spots,
        isSyncing,
        pendingCount,
        lastSyncedAt,
        authError,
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

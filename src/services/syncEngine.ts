import { Spot } from '@/types/models';
import { apiClient } from './apiClient';
import { localDb } from './db';

export interface SyncResult {
  spots: Spot[];
  syncedAt: number;
  pendingCount: number;
}

// Đọc ngay toàn bộ quán ăn từ IndexedDB (0-5ms, không chờ mạng)
export async function getLocalSpots(): Promise<Spot[]> {
  return localDb.spots.orderBy('updatedAt').reverse().toArray();
}

// Xếp hàng đợi thao tác khi ngoại tuyến (giữ thao tác mới nhất cho cùng 1 spotId)
async function enqueueMutation(spotId: string, type: 'upsert' | 'delete', payload?: Spot) {
  await localDb.transaction('rw', localDb.pendingMutations, async () => {
    await localDb.pendingMutations.where('spotId').equals(spotId).delete();
    await localDb.pendingMutations.add({
      spotId,
      type,
      payload,
      createdAt: Date.now(),
    });
  });
}

// Đẩy các thao tác đang chờ trong hàng đợi offline lên Cloudflare D1
export async function flushPendingMutations(): Promise<number> {
  const queue = await localDb.pendingMutations.orderBy('createdAt').toArray();
  let remaining = queue.length;

  for (const item of queue) {
    try {
      if (item.type === 'upsert' && item.payload) {
        await apiClient.updateSpot(item.payload);
      } else if (item.type === 'delete') {
        await apiClient.deleteSpot(item.spotId);
      }
      if (item.id !== undefined) {
        await localDb.pendingMutations.delete(item.id);
      }
      remaining -= 1;
    } catch {
      break;
    }
  }

  return remaining;
}

// Đồng bộ Stale-While-Revalidate giữa IndexedDB và Cloudflare D1
export async function syncWithServer(): Promise<SyncResult> {
  try {
    const pendingCount = await flushPendingMutations();
    const { spots: remoteSpots } = await apiClient.fetchSpots();

    const pendingList = await localDb.pendingMutations.toArray();
    const pendingIds = new Set(pendingList.map((m) => m.spotId));

    await localDb.transaction('rw', localDb.spots, async () => {
      const localSpots = await localDb.spots.toArray();
      const remoteIds = new Set(remoteSpots.map((s) => s.id));

      for (const local of localSpots) {
        if (!remoteIds.has(local.id) && !pendingIds.has(local.id)) {
          await localDb.spots.delete(local.id);
        }
      }

      const toPut = remoteSpots.filter((spot) => !pendingIds.has(spot.id));
      if (toPut.length > 0) {
        await localDb.spots.bulkPut(toPut);
      }
    });

    const merged = await getLocalSpots();
    return {
      spots: merged,
      syncedAt: Date.now(),
      pendingCount,
    };
  } catch {
    const localSpots = await getLocalSpots();
    const pendingCount = await localDb.pendingMutations.count();
    return {
      spots: localSpots,
      syncedAt: Date.now(),
      pendingCount,
    };
  }
}

// Optimistic Upsert: ghi vào IndexedDB ngay (0ms), rồi đẩy lên server ngầm
export async function upsertSpotOptimistic(spot: Spot): Promise<Spot> {
  const normalized: Spot = {
    ...spot,
    updatedAt: Date.now(),
  };

  await localDb.spots.put(normalized);

  try {
    await apiClient.updateSpot(normalized);
    await localDb.pendingMutations.where('spotId').equals(normalized.id).delete();
  } catch {
    await enqueueMutation(normalized.id, 'upsert', normalized);
  }

  return normalized;
}

// Optimistic Delete: xóa khỏi IndexedDB ngay (0ms), rồi xóa trên server ngầm
export async function deleteSpotOptimistic(spotId: string): Promise<void> {
  await localDb.spots.delete(spotId);

  try {
    await apiClient.deleteSpot(spotId);
    await localDb.pendingMutations.where('spotId').equals(spotId).delete();
  } catch {
    await enqueueMutation(spotId, 'delete');
  }
}

// Nhập dữ liệu sao lưu JSON vào IndexedDB
export async function importSpotsLocal(spots: Spot[]): Promise<void> {
  await localDb.spots.bulkPut(spots);
  for (const spot of spots) {
    try {
      await apiClient.updateSpot(spot);
    } catch {
      await enqueueMutation(spot.id, 'upsert', spot);
    }
  }
}

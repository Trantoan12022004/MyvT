import { Spot } from '@/types/models';
import { ApiError, apiClient } from './apiClient';
import { localDb } from './db';

export interface SyncResult {
  spots: Spot[];
  syncedAt: number;
  pendingCount: number;
  authError?: boolean;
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
export async function flushPendingMutations(roomKey: string): Promise<number> {
  const queue = await localDb.pendingMutations.orderBy('createdAt').toArray();
  let remaining = queue.length;

  for (const item of queue) {
    try {
      if (item.type === 'upsert' && item.payload) {
        await apiClient.updateSpot(roomKey, item.payload);
      } else if (item.type === 'delete') {
        await apiClient.deleteSpot(roomKey, item.spotId);
      }
      if (item.id !== undefined) {
        await localDb.pendingMutations.delete(item.id);
      }
      remaining -= 1;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        throw error;
      }
      // Dừng đẩy nếu mạng vẫn chưa ổn định, giữ nguyên các thao tác còn lại
      break;
    }
  }

  return remaining;
}

// Đồng bộ Stale-While-Revalidate giữa IndexedDB và Cloudflare D1
export async function syncWithServer(roomKey: string): Promise<SyncResult> {
  try {
    const pendingCount = await flushPendingMutations(roomKey);
    const { spots: remoteSpots } = await apiClient.fetchSpots(roomKey);

    // Lấy danh sách spotId còn đang kẹt offline để không ghi đè mất sửa đổi chưa đẩy
    const pendingList = await localDb.pendingMutations.toArray();
    const pendingIds = new Set(pendingList.map((m) => m.spotId));

    await localDb.transaction('rw', localDb.spots, async () => {
      const localSpots = await localDb.spots.toArray();
      const remoteIds = new Set(remoteSpots.map((s) => s.id));

      // Xóa các bản ghi local đã bị máy kia xóa (trừ bản ghi đang chờ đồng bộ)
      for (const local of localSpots) {
        if (!remoteIds.has(local.id) && !pendingIds.has(local.id)) {
          await localDb.spots.delete(local.id);
        }
      }

      // Cập nhật bản ghi từ server (bỏ qua nếu local đang có mutation chưa đẩy)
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
  } catch (error) {
    const localSpots = await getLocalSpots();
    const pendingCount = await localDb.pendingMutations.count();

    if (error instanceof ApiError && error.status === 401) {
      return {
        spots: localSpots,
        syncedAt: Date.now(),
        pendingCount,
        authError: true,
      };
    }

    return {
      spots: localSpots,
      syncedAt: Date.now(),
      pendingCount,
    };
  }
}

// Optimistic Upsert: ghi vào IndexedDB ngay (0ms), rồi đẩy lên server ngầm
export async function upsertSpotOptimistic(spot: Spot, roomKey: string): Promise<Spot> {
  const normalized: Spot = {
    ...spot,
    updatedAt: Date.now(),
  };

  await localDb.spots.put(normalized);

  try {
    await apiClient.updateSpot(roomKey, normalized);
    await localDb.pendingMutations.where('spotId').equals(normalized.id).delete();
  } catch {
    await enqueueMutation(normalized.id, 'upsert', normalized);
  }

  return normalized;
}

// Optimistic Delete: xóa khỏi IndexedDB ngay (0ms), rồi xóa trên server ngầm
export async function deleteSpotOptimistic(spotId: string, roomKey: string): Promise<void> {
  await localDb.spots.delete(spotId);

  try {
    await apiClient.deleteSpot(roomKey, spotId);
    await localDb.pendingMutations.where('spotId').equals(spotId).delete();
  } catch {
    await enqueueMutation(spotId, 'delete');
  }
}

// Nhập dữ liệu sao lưu JSON vào IndexedDB (dùng cho chức năng Restore)
export async function importSpotsLocal(spots: Spot[], roomKey: string): Promise<void> {
  await localDb.spots.bulkPut(spots);
  for (const spot of spots) {
    try {
      await apiClient.updateSpot(roomKey, spot);
    } catch {
      await enqueueMutation(spot.id, 'upsert', spot);
    }
  }
}

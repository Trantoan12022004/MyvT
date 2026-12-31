import Dexie, { Table } from 'dexie';
import { Spot } from '@/types/models';

export type PendingMutationType = 'upsert' | 'delete';

// Hàng đợi thao tác offline để tự đồng bộ lại với Cloudflare D1 khi có mạng
export interface PendingMutation {
  id?: number;
  spotId: string;
  type: PendingMutationType;
  payload?: Spot;
  createdAt: number;
}

class MyvTDatabase extends Dexie {
  spots!: Table<Spot, string>;
  pendingMutations!: Table<PendingMutation, number>;

  constructor() {
    super('myvt_local_db');
    this.version(1).stores({
      spots: 'id, status, category, updatedAt, lastEatenAt',
      pendingMutations: '++id, spotId, type, createdAt',
    });
  }
}

export const localDb = new MyvTDatabase();

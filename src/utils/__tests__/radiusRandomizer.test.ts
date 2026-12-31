import { describe, expect, it } from 'vitest';
import { Spot } from '@/types/models';
import {
  filterRandomCandidates,
  formatDistanceKm,
  haversineDistanceKm,
  parseGoogleMapsCoords,
  pickRandomCandidate,
} from '../radiusRandomizer';

const CENTER_Q1 = { lat: 10.7769, lng: 106.7009 }; // Trung tâm Q.1, TP.HCM
const NOW_MS = Date.UTC(2026, 11, 31, 12, 0, 0);
const DAY_MS = 24 * 60 * 60 * 1000;

function createMockSpot(overrides: Partial<Spot> = {}): Spot {
  return {
    id: 'spot-1',
    name: 'Bún Bò Huế O Xuân',
    address: 'Q.3, TP.HCM',
    lat: 10.7832,
    lng: 106.6889, // ~1.48 km từ Q.1
    category: 'noodle',
    status: 'wishlist',
    priceRange: '45k-60k',
    tiktokUrl: '',
    tiktokAuthor: '',
    tiktokCaption: '',
    tiktokThumbnail: '',
    customPhoto: '',
    overallRating: 0,
    tags: [],
    addedBy: 'Doraemon',
    lastEatenAt: null,
    createdAt: NOW_MS - 30 * DAY_MS,
    updatedAt: NOW_MS - 30 * DAY_MS,
    dishes: [
      {
        id: 'dish-1',
        spotId: 'spot-1',
        name: 'Bún bò đặc biệt',
        priceVnd: 55000,
        note: 'Nước dùng đậm đà',
        rating: 5,
        tried: false,
        createdAt: NOW_MS,
      },
      {
        id: 'dish-2',
        spotId: 'spot-1',
        name: 'Chả cua thêm',
        priceVnd: 20000,
        note: '',
        rating: 4,
        tried: false,
        createdAt: NOW_MS,
      },
    ],
    ...overrides,
  };
}

describe('radiusRandomizer', () => {
  it('tính chính xác khoảng cách Haversine (cùng điểm = 0km và Q.1 -> Q.3 ~1.4-1.6km)', () => {
    expect(haversineDistanceKm(CENTER_Q1, CENTER_Q1)).toBeCloseTo(0, 6);

    const dist = haversineDistanceKm(CENTER_Q1, { lat: 10.7832, lng: 106.6889 });
    expect(dist).toBeGreaterThan(1.3);
    expect(dist).toBeLessThan(1.7);
  });

  it('định dạng khoảng cách m / km gọn đẹp', () => {
    expect(formatDistanceKm(0.45)).toBe('450 m');
    expect(formatDistanceKm(2.36)).toBe('2.4 km');
    expect(formatDistanceKm(null)).toBe('');
  });

  it('lọc đúng theo bán kính 2km và loại quán ở xa hoặc chưa có tọa độ', () => {
    const nearSpot = createMockSpot({ id: 'near', lat: 10.7832, lng: 106.6889 }); // ~1.48 km
    const farSpot = createMockSpot({ id: 'far', lat: 10.85, lng: 106.77 }); // ~11 km
    const noGpsSpot = createMockSpot({ id: 'no-gps', lat: null, lng: null });

    const candidates = filterRandomCandidates([nearSpot, farSpot, noGpsSpot], {
      center: CENTER_Q1,
      radiusKm: 2,
      mode: 'spot',
      status: 'all',
      categories: [],
      avoidRecentDays: 7,
      nowMs: NOW_MS,
    });

    expect(candidates).toHaveLength(1);
    expect(candidates[0].spot.id).toBe('near');
  });

  it('tách đúng từng món ăn khi ở chế độ mode="dish" và giữ 1 quán khi mode="spot"', () => {
    const spot = createMockSpot();

    const dishCandidates = filterRandomCandidates([spot], {
      center: CENTER_Q1,
      radiusKm: 5,
      mode: 'dish',
      status: 'all',
      categories: [],
      avoidRecentDays: 0,
      nowMs: NOW_MS,
    });
    expect(dishCandidates).toHaveLength(2);
    expect(dishCandidates[0].dish?.name).toBe('Bún bò đặc biệt');

    const spotCandidates = filterRandomCandidates([spot], {
      center: CENTER_Q1,
      radiusKm: 5,
      mode: 'spot',
      status: 'all',
      categories: [],
      avoidRecentDays: 0,
      nowMs: NOW_MS,
    });
    expect(spotCandidates).toHaveLength(1);
    expect(spotCandidates[0].dish).toBeUndefined();
  });

  it('loại bỏ quán vừa ăn trong vòng 7 ngày khi bật tránh lặp', () => {
    const eaten3DaysAgo = createMockSpot({
      id: 'recent',
      status: 'visited',
      lastEatenAt: NOW_MS - 3 * DAY_MS,
    });
    const eaten10DaysAgo = createMockSpot({
      id: 'old',
      status: 'visited',
      lastEatenAt: NOW_MS - 10 * DAY_MS,
    });

    const filtered = filterRandomCandidates([eaten3DaysAgo, eaten10DaysAgo], {
      center: CENTER_Q1,
      radiusKm: 5,
      mode: 'spot',
      status: 'visited',
      categories: [],
      avoidRecentDays: 7,
      nowMs: NOW_MS,
    });

    expect(filtered).toHaveLength(1);
    expect(filtered[0].spot.id).toBe('old');
  });

  it('lọc đúng theo tầm giá và nhóm món, trả null khi không có kết quả', () => {
    const budgetSpot = createMockSpot({ id: 'b', category: 'drink', priceRange: '25k-45k' });
    const premiumSpot = createMockSpot({ id: 'p', category: 'hotpot', priceRange: '250k-350k' });

    const budgetOnly = filterRandomCandidates([budgetSpot, premiumSpot], {
      center: CENTER_Q1,
      radiusKm: null,
      mode: 'spot',
      status: 'all',
      categories: ['drink'],
      priceTier: 'budget',
      avoidRecentDays: 0,
      nowMs: NOW_MS,
    });
    expect(budgetOnly).toHaveLength(1);
    expect(budgetOnly[0].spot.id).toBe('b');

    const empty = filterRandomCandidates([budgetSpot], {
      center: CENTER_Q1,
      radiusKm: null,
      mode: 'spot',
      status: 'all',
      categories: ['hotpot'],
      avoidRecentDays: 0,
      nowMs: NOW_MS,
    });
    expect(pickRandomCandidate(empty)).toBeNull();
  });

  it('tách được tọa độ từ các định dạng link Google Maps phổ biến', () => {
    expect(
      parseGoogleMapsCoords('https://www.google.com/maps/place/Quan/@10.776889,106.700806,17z')
    ).toEqual({ lat: 10.776889, lng: 106.700806 });

    expect(
      parseGoogleMapsCoords('https://maps.google.com/?q=10.7832,106.6889')
    ).toEqual({ lat: 10.7832, lng: 106.6889 });

    expect(parseGoogleMapsCoords('10.78, 106.69')).toEqual({ lat: 10.78, lng: 106.69 });
    expect(parseGoogleMapsCoords('không phải link bản đồ')).toBeNull();
  });
});

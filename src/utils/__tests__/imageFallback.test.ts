import { describe, expect, it } from 'vitest';
import { detectFoodCategory, resolveSpotImage } from '@/services/imageFallback';
import { DORAEMON_ASSETS } from '@/values/theme';

describe('imageFallback — Cơ chế chọn ảnh 3 tầng & nhận diện nhóm món', () => {
  it('ưu tiên Tầng 1 (customPhoto) trước Tầng 2 và Tầng 3', () => {
    const result = resolveSpotImage({
      customPhoto: 'data:image/webp;base64,ABC123',
      tiktokThumbnail: 'https://p16-sign.tiktokcdn.com/thumb.jpg',
      category: 'noodle',
    });

    expect(result.tier).toBe('custom');
    expect(result.src).toBe('data:image/webp;base64,ABC123');
  });

  it('dùng Tầng 2 (tiktokThumbnail) khi chưa có ảnh tự chụp', () => {
    const result = resolveSpotImage({
      customPhoto: '',
      tiktokThumbnail: 'https://p16-sign.tiktokcdn.com/thumb.jpg',
      category: 'drink',
    });

    expect(result.tier).toBe('tiktok');
    expect(result.src).toBe('https://p16-sign.tiktokcdn.com/thumb.jpg');
  });

  it('dùng Tầng 3 (ảnh anime 2D offline theo nhóm món) khi không có cả ảnh chụp lẫn ảnh TikTok', () => {
    const noodleRes = resolveSpotImage({
      customPhoto: '',
      tiktokThumbnail: '',
      category: 'noodle',
    });
    expect(noodleRes.tier).toBe('anime_fallback');
    expect(noodleRes.src).toBe(DORAEMON_ASSETS.food.noodle);

    const otherRes = resolveSpotImage({
      customPhoto: '',
      tiktokThumbnail: '',
      category: 'other',
    });
    expect(otherRes.src).toBe(DORAEMON_ASSETS.food.other);
  });

  it('nhận diện chính xác 6 nhóm món Việt (kể cả có dấu, không dấu và cụm từ lồng nhau)', () => {
    expect(detectFoodCategory('Bún bò Huế O Xuân')).toBe('noodle');
    expect(detectFoodCategory('Tra sua Phuc Long ngon tuyet')).toBe('drink');
    expect(detectFoodCategory('Bánh mì chảo Hòa Mã')).toBe('rice'); // Không bị nhầm sang "mì" (noodle)
    expect(detectFoodCategory('Lẩu gà lá é Tao Ngộ')).toBe('hotpot');
    expect(detectFoodCategory('Chè khúc bạch & ăn vặt')).toBe('snack');
    expect(detectFoodCategory('Quán bí mật của Nobita')).toBe('other');
  });
});

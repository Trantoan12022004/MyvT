import { describe, expect, it } from 'vitest';
import { normalizeAddressForMaps, parseVietnameseFoodInfo } from '../tiktokParser';

describe('tiktokParser — Phân tích caption & POI TikTok tiếng Việt', () => {
  it('tách đúng tên quán, món ăn, địa chỉ có biểu tượng 📍 và tầm giá', () => {
    const caption =
      'Quán Bún Bò Huế O Xuân siêu ngon 45k-65k 📍 22 Nguyễn Hữu Cầu, Q.1, TP.HCM #bunbo #quan1';
    const parsed = parseVietnameseFoodInfo(caption);

    expect(parsed.suggestedName).toContain('Bún Bò Huế O Xuân');
    expect(parsed.suggestedAddress).toBe('22 Nguyễn Hữu Cầu, Q.1, TP.HCM');
    expect(parsed.suggestedPriceRange).toBe('45k-65k');
    expect(parsed.suggestedDishes).toContain('Bún bò huế');
    expect(parsed.suggestedCategory).toBe('noodle');
  });

  it('ưu tiên thông tin thẻ vị trí (POI) gắn trên video TikTok khi có sẵn', () => {
    const parsed = parseVietnameseFoodInfo('Trời mưa đi ăn lẩu gà lá é ấm bụng quá #saigon', {
      name: 'Lẩu Gà Lá É Tao Ngộ',
      address: '47c Trần Hưng Đạo, Q.1',
      city: 'TP.HCM',
    });

    expect(parsed.suggestedName).toBe('Lẩu Gà Lá É Tao Ngộ');
    expect(parsed.suggestedAddress).toBe('47c Trần Hưng Đạo, Q.1, TP.HCM');
    expect(parsed.suggestedDishes).toContain('Lẩu gà lá é');
    expect(parsed.suggestedCategory).toBe('hotpot');
  });

  it('tách được địa chỉ dạng số nhà + tên đường + quận và nhiều món cùng lúc', () => {
    const caption =
      'Review bánh mì chảo và trà sữa kem cheese ở 45 Cầu Giấy, Quận Cầu Giấy, Hà Nội chỉ 35k';
    const parsed = parseVietnameseFoodInfo(caption);

    expect(parsed.suggestedAddress).toContain('45 Cầu Giấy');
    expect(parsed.suggestedPriceRange).toBe('35k');
    expect(parsed.suggestedDishes).toContain('Bánh mì chảo');
    expect(parsed.suggestedDishes).toContain('Trà sữa kem cheese');
  });

  it('fallback sang địa danh từ hashtag (kể cả hashtag ghép như #reviewhanoi) khi caption không ghi số nhà', () => {
    const parsed = parseVietnameseFoodInfo('Ghé ăn cơm tấm sườn bì chả siêu đông khách #binhthanh');
    expect(parsed.suggestedAddress).toBe('Quận Bình Thạnh, TP.HCM');
    expect(parsed.suggestedDishes).toContain('Cơm tấm sườn bì chả');
    expect(parsed.suggestedCategory).toBe('rice');

    const parsedHn = parseVietnameseFoodInfo('The Canteen cơm trưa kiểu Thái #reviewhanoi #hanoiangi');
    expect(parsedHn.suggestedAddress).toBe('Hà Nội');
  });

  it('chuẩn hóa địa chỉ thông minh (đối diện, nằm cạnh, đầu ngõ, Plus Code) để Google Maps tìm chính xác', () => {
    expect(normalizeAddressForMaps('Đối diện số 120 Xã Đàn, Đống Đa, Hà Nội')).toBe(
      '120 Xã Đàn, Đống Đa, Hà Nội'
    );
    expect(normalizeAddressForMaps('Nằm cạnh 45 Cầu Giấy, Hà Nội (gửi xe miễn phí)')).toBe(
      '45 Cầu Giấy, Hà Nội'
    );
    expect(normalizeAddressForMaps('2R6J5HC, Ngõ 4C Phố Đặng Văn Ngữ, Đống Đa, Hà Nội')).toBe(
      'Ngõ 4C Phố Đặng Văn Ngữ, Đống Đa, Hà Nội'
    );
  });
});

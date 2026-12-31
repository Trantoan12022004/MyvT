import { useCallback, useEffect, useState } from 'react';
import { GeoPoint } from '@/utils/radiusRandomizer';

// Tâm mặc định (Q.1, TP.HCM) khi thiết bị chưa cấp quyền GPS
export const DEFAULT_CENTER: GeoPoint = { lat: 10.7769, lng: 106.7009 };

// Tạo đường dẫn chỉ đường 1 chạm (hoạt động tốt trên cả iOS & Android)
export function buildDirectionsUrl(
  lat: number | null,
  lng: number | null,
  fallbackQuery: string
): string {
  if (lat !== null && lng !== null) {
    return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fallbackQuery)}`;
}

// Hook lấy tọa độ GPS hiện tại của người dùng kèm trạng thái fallback an toàn
export function useGeolocation() {
  const [coords, setCoords] = useState<GeoPoint>(DEFAULT_CENTER);
  const [isFallback, setIsFallback] = useState(true);
  const [isLocating, setIsLocating] = useState(false);

  const locate = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
        setIsFallback(false);
        setIsLocating(false);
      },
      () => {
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60_000 }
    );
  }, []);

  useEffect(() => {
    locate();
  }, [locate]);

  return { coords, setCoords, isFallback, isLocating, locate };
}

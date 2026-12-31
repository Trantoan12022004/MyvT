import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, ExternalLink, Info, Navigation, X } from 'lucide-react';
import { BaseButton, BaseCard, BaseChip, BaseScreenLayout, DorayakiRating } from '@/base';
import { useSpots } from '@/context/SpotsContext';
import { buildDirectionsUrl } from '@/hooks/useGeolocation';
import { resolveSpotImage } from '@/services/imageFallback';
import { Spot } from '@/types/models';
import { formatDistanceKm, GeoPoint, haversineDistanceKm } from '@/utils/radiusRandomizer';
import { STRINGS } from '@/values/strings';
import { DORAEMON_ASSETS } from '@/values/theme';

interface MapScreenProps {
  userCoords: GeoPoint;
  onLocate: () => void;
  onOpenDetail: (spot: Spot) => void;
}

const RADIUS_OPTIONS = [1, 2, 3, 5, 10];

// 04 · Màn hình Bản đồ Chong chóng tre (Leaflet pastel + vòng tròn bán kính + ghim màu)
export const MapScreen: React.FC<MapScreenProps> = ({
  userCoords,
  onLocate,
  onOpenDetail,
}) => {
  const { spots } = useSpots();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const [radiusKm, setRadiusKm] = useState(3);
  const [selectedSpot, setSelectedSpot] = useState<Spot | null>(null);

  const spotsWithCoords = useMemo(
    () => spots.filter((s) => s.lat !== null && s.lng !== null),
    [spots]
  );
  const missingCoordsCount = spots.length - spotsWithCoords.length;

  // Khởi tạo bản đồ Leaflet 1 lần duy nhất
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [userCoords.lat, userCoords.lng],
      zoom: 14,
      zoomControl: false,
    });

    // Nền bản đồ CartoDB Voyager sáng sạch pastel, miễn phí không cần API key
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
      maxZoom: 19,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Cập nhật tâm bản đồ, vòng tròn bán kính và toàn bộ ghim mỗi khi dữ liệu thay đổi
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // Vòng tròn bán kính nét đứt màu xanh Doraemon
    L.circle([userCoords.lat, userCoords.lng], {
      radius: radiusKm * 1000,
      color: '#0096E6',
      weight: 2,
      dashArray: '8 8',
      fillColor: '#0096E6',
      fillOpacity: 0.08,
    }).addTo(group);

    // Ghim avatar Doraemon ở vị trí người dùng
    const userIcon = L.divIcon({
      className: '',
      html: `<div style="width:42px;height:42px;border-radius:9999px;background:#FFFDF7;border:3px solid #0096E6;box-shadow:0 4px 12px rgba(0,150,230,0.35);display:flex;align-items:center;justify-content:center;overflow:hidden;">
        <img src="${DORAEMON_ASSETS.mascot}" alt="Doraemon" style="width:34px;height:34px;object-fit:contain;" />
      </div>`,
      iconSize: [42, 42],
      iconAnchor: [21, 21],
    });
    L.marker([userCoords.lat, userCoords.lng], { icon: userIcon, zIndexOffset: 500 }).addTo(group);

    // Ghim hồng (Muốn đi) và ghim xanh lá (Đã ăn) cho từng quán có tọa độ
    for (const spot of spotsWithCoords) {
      if (spot.lat === null || spot.lng === null) continue;
      const pinColor = spot.status === 'visited' ? '#16A34A' : '#FF6B9D';
      const isSelected = selectedSpot?.id === spot.id;

      const pinIcon = L.divIcon({
        className: '',
        html: `<div style="width:${isSelected ? 34 : 26}px;height:${
          isSelected ? 34 : 26
        }px;border-radius:9999px;background:${pinColor};border:3px solid #FFFFFF;box-shadow:0 3px 10px rgba(29,53,87,0.3);display:flex;align-items:center;justify-content:center;">
          <div style="width:8px;height:8px;border-radius:9999px;background:#FFFFFF;"></div>
        </div>`,
        iconSize: [isSelected ? 34 : 26, isSelected ? 34 : 26],
        iconAnchor: [isSelected ? 17 : 13, isSelected ? 17 : 13],
      });

      const marker = L.marker([spot.lat, spot.lng], { icon: pinIcon }).addTo(group);
      marker.on('click', () => {
        setSelectedSpot(spot);
      });
    }
  }, [userCoords, radiusKm, spotsWithCoords, selectedSpot?.id]);

  const handleRecenter = () => {
    onLocate();
    mapRef.current?.setView([userCoords.lat, userCoords.lng], 14, { animate: true });
  };

  const selectedDistanceKm =
    selectedSpot && selectedSpot.lat !== null && selectedSpot.lng !== null
      ? haversineDistanceKm(userCoords, { lat: selectedSpot.lat, lng: selectedSpot.lng })
      : null;

  const headerNode = (
    <div className="space-y-2 py-1">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img
            src={DORAEMON_ASSETS.takeCopter}
            alt={STRINGS.map.title}
            className="w-9 h-9 object-contain"
          />
          <div>
            <h1 className="text-base font-black text-doraemon-ink leading-tight">
              {STRINGS.map.title}
            </h1>
            <p className="text-[11px] font-bold text-doraemon-muted">{STRINGS.map.subtitle}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRecenter}
          aria-label={STRINGS.map.recenterAria}
          className="w-9 h-9 rounded-full bg-white border border-doraemon-border flex items-center justify-center text-doraemon-blue shadow-sm active:scale-95"
        >
          <Crosshair className="w-4 h-4" />
        </button>
      </div>

      {/* Hàng chip chỉnh nhanh bán kính vòng tròn */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {RADIUS_OPTIONS.map((km) => (
          <BaseChip
            key={km}
            active={radiusKm === km}
            onClick={() => setRadiusKm(km)}
          >
            {STRINGS.map.radiusFilterPrefix} {km} {STRINGS.random.radiusKmSuffix}
          </BaseChip>
        ))}
      </div>
    </div>
  );

  return (
    <BaseScreenLayout header={headerNode}>
      <div className="space-y-2.5 mt-1">
        {/* Chú giải màu ghim */}
        <div className="flex items-center justify-between px-3 py-1.5 rounded-2xl bg-white border border-doraemon-border text-[11px] font-extrabold">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1 text-doraemon-blue">
              <span className="w-2.5 h-2.5 rounded-full bg-doraemon-blue" />
              {STRINGS.map.legendYou}
            </span>
            <span className="inline-flex items-center gap-1 text-doraemon-pink-dark">
              <span className="w-2.5 h-2.5 rounded-full bg-doraemon-pink" />
              {STRINGS.map.legendWishlist}
            </span>
            <span className="inline-flex items-center gap-1 text-doraemon-green">
              <span className="w-2.5 h-2.5 rounded-full bg-doraemon-green" />
              {STRINGS.map.legendVisited}
            </span>
          </div>
          <span className="text-doraemon-muted">
            {spotsWithCoords.length}/{spots.length}
          </span>
        </div>

        {/* Khung bản đồ Leaflet */}
        <div className="relative rounded-3xl overflow-hidden border-2 border-white shadow-card bg-doraemon-blue-soft">
          <div ref={mapContainerRef} className="w-full h-[54dvh] min-h-[340px]" />
        </div>

        {missingCoordsCount > 0 && (
          <p className="text-[11px] font-bold text-doraemon-muted text-center">
            {missingCoordsCount} {STRINGS.map.noCoordsNotice}
          </p>
        )}

        {/* Thẻ trượt xem nhanh quán khi bấm vào ghim */}
        {selectedSpot && (
          <BaseCard padding="sm" className="border-doraemon-blue/40">
            <div className="flex gap-3">
              <img
                src={resolveSpotImage(selectedSpot).src}
                alt={selectedSpot.name}
                className="w-20 h-20 rounded-2xl object-cover shrink-0 border border-doraemon-border"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-black text-doraemon-ink truncate">
                    {selectedSpot.name}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setSelectedSpot(null)}
                    aria-label={STRINGS.common.close}
                    className="text-doraemon-muted hover:text-doraemon-ink"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-doraemon-muted truncate mt-0.5">
                  {selectedSpot.address}
                  {selectedDistanceKm !== null ? ` • ${formatDistanceKm(selectedDistanceKm)}` : ''}
                </p>
                {selectedSpot.overallRating > 0 && (
                  <div className="mt-1">
                    <DorayakiRating value={selectedSpot.overallRating} size="sm" showNumeric />
                  </div>
                )}

                <div className="flex gap-1.5 mt-2">
                  <a
                    href={buildDirectionsUrl(
                      selectedSpot.lat,
                      selectedSpot.lng,
                      `${selectedSpot.name} ${selectedSpot.address}`.trim()
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1"
                  >
                    <BaseButton
                      type="button"
                      variant="primary"
                      size="sm"
                      fullWidth
                      leftIcon={<Navigation className="w-3.5 h-3.5" />}
                    >
                      {STRINGS.map.directionsBtn}
                    </BaseButton>
                  </a>

                  {selectedSpot.tiktokUrl && (
                    <a
                      href={selectedSpot.tiktokUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <BaseButton
                        type="button"
                        variant="dark"
                        size="sm"
                        leftIcon={<ExternalLink className="w-3.5 h-3.5" />}
                      >
                        {STRINGS.map.tiktokBtn}
                      </BaseButton>
                    </a>
                  )}

                  <BaseButton
                    type="button"
                    variant="outline"
                    size="sm"
                    leftIcon={<Info className="w-3.5 h-3.5" />}
                    onClick={() => onOpenDetail(selectedSpot)}
                  >
                    {STRINGS.map.detailBtn}
                  </BaseButton>
                </div>
              </div>
            </div>
          </BaseCard>
        )}
      </div>
    </BaseScreenLayout>
  );
};

import React from 'react';
import { MapPin, UtensilsCrossed } from 'lucide-react';
import { BaseCard, DorayakiRating, TikTokBadge } from '@/base';
import { resolveSpotImage } from '@/services/imageFallback';
import { Spot } from '@/types/models';
import { formatDistanceKm, GeoPoint, haversineDistanceKm } from '@/utils/radiusRandomizer';
import { getCategoryMeta } from '@/values/categories';
import { STRINGS } from '@/values/strings';

interface SpotCardProps {
  spot: Spot;
  userCoords: GeoPoint | null;
  onSelect: (spot: Spot) => void;
}

// Thẻ hiển thị quán ăn dùng chung (ảnh 3 tầng, khoảng cách km, món nổi bật, badge TikTok, Dorayaki)
export const SpotCard: React.FC<SpotCardProps> = ({ spot, userCoords, onSelect }) => {
  const resolvedImg = resolveSpotImage(spot);
  const categoryMeta = getCategoryMeta(spot.category);

  const distanceKm =
    userCoords && spot.lat !== null && spot.lng !== null
      ? haversineDistanceKm(userCoords, { lat: spot.lat, lng: spot.lng })
      : null;

  return (
    <BaseCard
      interactive
      padding="sm"
      onClick={() => onSelect(spot)}
      className="hover:border-doraemon-blue/50"
    >
      <div className="flex gap-3">
        {/* Ảnh đại diện 3 tầng + nhãn trạng thái */}
        <div className="relative w-24 h-24 rounded-2xl overflow-hidden shrink-0 bg-doraemon-blue-soft border border-doraemon-border">
          <img
            src={resolvedImg.src}
            alt={spot.name}
            loading="lazy"
            className="w-full h-full object-cover"
          />
          <span
            className={`absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold text-white shadow-sm ${
              spot.status === 'visited' ? 'bg-doraemon-green' : 'bg-doraemon-pink'
            }`}
          >
            {spot.status === 'visited' ? STRINGS.badges.visited : STRINGS.badges.wishlist}
          </span>
        </div>

        {/* Nội dung quán ăn */}
        <div className="flex-1 min-w-0 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-[15px] font-extrabold text-doraemon-ink leading-snug line-clamp-1">
                {spot.name}
              </h3>
              {spot.tiktokUrl && <TikTokBadge compact className="shrink-0" />}
            </div>

            <div className="flex items-center gap-1.5 text-xs text-doraemon-muted mt-1">
              <MapPin className="w-3.5 h-3.5 text-doraemon-blue shrink-0" />
              <span className="truncate">
                {spot.address || categoryMeta.label}
              </span>
              {distanceKm !== null && (
                <span className="shrink-0 font-extrabold text-doraemon-blue">
                  • {formatDistanceKm(distanceKm)}
                </span>
              )}
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="px-2 py-0.5 rounded-lg bg-doraemon-blue-soft text-doraemon-blue text-[11px] font-bold truncate">
                {categoryMeta.label}
              </span>
              {spot.dishes.length > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-doraemon-muted shrink-0">
                  <UtensilsCrossed className="w-3 h-3" />
                  {spot.dishes.length} {STRINGS.home.dishCountLabel}
                </span>
              )}
            </div>

            {spot.overallRating > 0 ? (
              <DorayakiRating value={spot.overallRating} size="sm" showNumeric />
            ) : (
              spot.priceRange && (
                <span className="text-[11px] font-extrabold text-doraemon-dorayaki shrink-0">
                  {spot.priceRange}
                </span>
              )
            )}
          </div>
        </div>
      </div>
    </BaseCard>
  );
};

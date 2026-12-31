import React from 'react';
import { Compass, MapPin, UtensilsCrossed } from 'lucide-react';
import { BaseCard, DorayakiRating, TikTokBadge } from '@/base';
import { resolveSpotImage } from '@/services/imageFallback';
import { detectSourcePlatformFromUrl, getSpotDomain, Spot } from '@/types/models';
import { formatDistanceKm, GeoPoint, haversineDistanceKm } from '@/utils/radiusRandomizer';
import { getCategoryMeta } from '@/values/categories';
import { STRINGS } from '@/values/strings';

interface SpotCardProps {
  spot: Spot;
  userCoords: GeoPoint | null;
  onSelect: (spot: Spot) => void;
}

// Thẻ hiển thị quán ăn / điểm đi chơi dùng chung (ảnh 3 tầng, khoảng cách km, nguồn TikTok/Threads, Dorayaki)
export const SpotCard: React.FC<SpotCardProps> = ({ spot, userCoords, onSelect }) => {
  const domain = getSpotDomain(spot);
  const isHangout = domain === 'hangout';
  const resolvedImg = resolveSpotImage(spot);
  const categoryMeta = getCategoryMeta(spot.category, domain);
  const platform = spot.sourcePlatform || detectSourcePlatformFromUrl(spot.tiktokUrl);
  const platformLabel = STRINGS.platforms[platform] || STRINGS.badges.tiktok;

  const distanceKm =
    userCoords && spot.lat !== null && spot.lng !== null
      ? haversineDistanceKm(userCoords, { lat: spot.lat, lng: spot.lng })
      : null;

  return (
    <BaseCard
      interactive
      padding="sm"
      onClick={() => onSelect(spot)}
      className={isHangout ? 'hover:border-doraemon-pink/50' : 'hover:border-doraemon-blue/50'}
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
            {spot.status === 'visited'
              ? isHangout
                ? STRINGS.badges.visitedHangout
                : STRINGS.badges.visited
              : STRINGS.badges.wishlist}
          </span>
        </div>

        {/* Nội dung quán ăn / địa điểm đi chơi */}
        <div className="flex-1 min-w-0 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-[15px] font-extrabold text-doraemon-ink leading-snug line-clamp-1">
                {spot.name}
              </h3>
              {spot.tiktokUrl && (
                <TikTokBadge compact={platform === 'tiktok'} label={platformLabel} className="shrink-0" />
              )}
            </div>

            <div className="flex items-center gap-1.5 text-xs text-doraemon-muted mt-1">
              <MapPin
                className={`w-3.5 h-3.5 shrink-0 ${
                  isHangout ? 'text-doraemon-pink' : 'text-doraemon-blue'
                }`}
              />
              <span className="truncate">{spot.address || categoryMeta.label}</span>
              {distanceKm !== null && (
                <span className="shrink-0 font-extrabold text-doraemon-blue">
                  • {formatDistanceKm(distanceKm)}
                </span>
              )}
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`px-2 py-0.5 rounded-lg text-[11px] font-bold truncate ${
                  isHangout
                    ? 'bg-doraemon-pink-soft text-doraemon-pink-dark'
                    : 'bg-doraemon-blue-soft text-doraemon-blue'
                }`}
              >
                {categoryMeta.label}
              </span>
              {spot.dishes.length > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-doraemon-muted shrink-0">
                  {isHangout ? (
                    <Compass className="w-3 h-3" />
                  ) : (
                    <UtensilsCrossed className="w-3 h-3" />
                  )}
                  {spot.dishes.length}{' '}
                  {isHangout ? STRINGS.home.activityCountLabel : STRINGS.home.dishCountLabel}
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

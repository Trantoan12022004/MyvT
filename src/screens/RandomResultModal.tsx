import React from 'react';
import { ExternalLink, MapPin, Navigation, RefreshCw, Sparkles, UtensilsCrossed } from 'lucide-react';
import { BaseButton, BaseModal, DorayakiRating, TikTokBadge } from '@/base';
import { buildDirectionsUrl } from '@/hooks/useGeolocation';
import { resolveSpotImage } from '@/services/imageFallback';
import { Spot } from '@/types/models';
import { formatDistanceKm, GeoPoint, RandomCandidate } from '@/utils/radiusRandomizer';
import { getCategoryMeta } from '@/values/categories';
import { STRINGS } from '@/values/strings';
import { DORAEMON_ASSETS } from '@/values/theme';

interface RandomResultModalProps {
  candidate: RandomCandidate | null;
  userCoords: GeoPoint | null;
  onClose: () => void;
  onRetry: () => void;
  onOpenDetail: (spot: Spot) => void;
}

// 03b · Modal chúc mừng kết quả mở Cánh cửa thần kỳ
export const RandomResultModal: React.FC<RandomResultModalProps> = ({
  candidate,
  userCoords,
  onClose,
  onRetry,
  onOpenDetail,
}) => {
  if (!candidate) return null;

  const { spot, dish, distanceKm } = candidate;
  const resolvedImage = resolveSpotImage(spot);
  const categoryMeta = getCategoryMeta(spot.category);
  const directionsUrl = buildDirectionsUrl(
    spot.lat,
    spot.lng,
    `${spot.name} ${spot.address}`.trim(),
    userCoords
  );

  return (
    <BaseModal open={Boolean(candidate)} title={STRINGS.random.resultBadge} onClose={onClose}>
      <div className="space-y-4">
        {/* Ảnh quán lớn kèm badge chúc mừng */}
        <div className="relative rounded-3xl overflow-hidden border-2 border-doraemon-pink/30 shadow-card bg-doraemon-blue-soft">
          <img
            src={resolvedImage.src}
            alt={spot.name}
            className="w-full h-48 object-cover"
          />
          <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-doraemon-yellow text-doraemon-ink text-xs font-black shadow-md">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{categoryMeta.label}</span>
          </div>
          {distanceKm !== null && (
            <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-doraemon-ink/85 text-white text-xs font-extrabold">
              {formatDistanceKm(distanceKm)}
            </div>
          )}
        </div>

        {/* Highlight món ăn nếu đang Random ở chế độ Món ăn */}
        {dish && (
          <div className="p-3.5 rounded-2xl bg-doraemon-pink-soft border border-doraemon-pink/30 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-doraemon-pink text-white flex items-center justify-center shrink-0">
              <UtensilsCrossed className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-extrabold uppercase tracking-wide text-doraemon-pink-dark">
                {STRINGS.random.resultDishHighlight}
              </p>
              <p className="text-base font-black text-doraemon-ink truncate">{dish.name}</p>
              {(dish.priceVnd || dish.note) && (
                <p className="text-xs text-doraemon-muted truncate">
                  {dish.priceVnd
                    ? `${dish.priceVnd.toLocaleString('vi-VN')}${STRINGS.common.vndSuffix}`
                    : ''}
                  {dish.priceVnd && dish.note ? ' • ' : ''}
                  {dish.note}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Thông tin quán */}
        <div className="space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-xl font-black text-doraemon-ink leading-tight">{spot.name}</h3>
            {spot.tiktokUrl && <TikTokBadge />}
          </div>

          {spot.address && (
            <p className="text-xs font-semibold text-doraemon-muted flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-doraemon-blue shrink-0" />
              <span>{spot.address}</span>
            </p>
          )}

          <div className="flex items-center justify-between pt-1">
            {spot.overallRating > 0 ? (
              <DorayakiRating value={spot.overallRating} size="sm" showNumeric />
            ) : (
              <span className="text-xs font-extrabold text-doraemon-dorayaki">
                {spot.priceRange}
              </span>
            )}
            <img
              src={DORAEMON_ASSETS.anywhereDoor}
              alt={STRINGS.tabs.random}
              className="w-7 h-7 object-contain"
            />
          </div>
        </div>

        {/* Bộ nút hành động nhanh */}
        <div className="space-y-2.5 pt-1">
          <div className="grid grid-cols-2 gap-2.5">
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block"
            >
              <BaseButton
                type="button"
                variant="primary"
                fullWidth
                leftIcon={<Navigation className="w-4 h-4" />}
              >
                {STRINGS.random.resultDirectionsBtn}
              </BaseButton>
            </a>

            {spot.tiktokUrl ? (
              <a
                href={spot.tiktokUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block"
              >
                <BaseButton
                  type="button"
                  variant="dark"
                  fullWidth
                  leftIcon={<ExternalLink className="w-4 h-4" />}
                >
                  {STRINGS.random.resultTikTokBtn}
                </BaseButton>
              </a>
            ) : (
              <BaseButton
                type="button"
                variant="outline"
                fullWidth
                onClick={() => {
                  onClose();
                  onOpenDetail(spot);
                }}
              >
                {STRINGS.random.resultDetailBtn}
              </BaseButton>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <BaseButton
              type="button"
              variant="pink"
              fullWidth
              leftIcon={<RefreshCw className="w-4 h-4" />}
              onClick={onRetry}
            >
              {STRINGS.random.resultRetryBtn}
            </BaseButton>
            <BaseButton
              type="button"
              variant="outline"
              fullWidth
              onClick={() => {
                onClose();
                onOpenDetail(spot);
              }}
            >
              {STRINGS.random.resultDetailBtn}
            </BaseButton>
          </div>
        </div>
      </div>
    </BaseModal>
  );
};

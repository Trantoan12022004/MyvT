import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  ExternalLink,
  MapPin,
  Navigation,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { BaseButton, BaseCard, BaseScreenLayout, DorayakiRating, TikTokBadge } from '@/base';
import { useSpots } from '@/context/SpotsContext';
import { buildDirectionsUrl } from '@/hooks/useGeolocation';
import { resolveSpotImage } from '@/services/imageFallback';
import { detectSourcePlatformFromUrl, Dish, getSpotDomain, Spot } from '@/types/models';
import { formatDistanceKm, GeoPoint, haversineDistanceKm } from '@/utils/radiusRandomizer';
import { getCategoryMeta } from '@/values/categories';
import { STRINGS } from '@/values/strings';

interface SpotDetailScreenProps {
  spot: Spot;
  userCoords: GeoPoint | null;
  onBack: () => void;
  onEdit: (spot: Spot) => void;
}

function createDishId(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `dish-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// 05 · Màn hình Chi tiết quán ăn & đánh giá từng món bằng bánh rán Dorayaki
export const SpotDetailScreen: React.FC<SpotDetailScreenProps> = ({
  spot,
  userCoords,
  onBack,
  onEdit,
}) => {
  const { saveSpot, removeSpot } = useSpots();
  const [newDishName, setNewDishName] = useState('');
  const [newDishPrice, setNewDishPrice] = useState('');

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

  const directionsUrl = buildDirectionsUrl(spot.address, spot.name);

  const handleToggleStatus = async () => {
    const nextStatus = spot.status === 'visited' ? 'wishlist' : 'visited';
    await saveSpot({
      ...spot,
      status: nextStatus,
      lastEatenAt: nextStatus === 'visited' ? Date.now() : spot.lastEatenAt,
    });
  };

  const handleRateSpot = async (rating: number) => {
    await saveSpot({
      ...spot,
      overallRating: rating,
      status: 'visited',
      lastEatenAt: spot.lastEatenAt ?? Date.now(),
    });
  };

  const handleToggleDishTried = async (dishId: string) => {
    const nextDishes = spot.dishes.map((d) =>
      d.id === dishId ? { ...d, tried: !d.tried } : d
    );
    await saveSpot({ ...spot, dishes: nextDishes });
  };

  const handleRateDish = async (dishId: string, rating: number) => {
    const nextDishes = spot.dishes.map((d) =>
      d.id === dishId ? { ...d, rating, tried: true } : d
    );
    await saveSpot({ ...spot, dishes: nextDishes });
  };

  const handleQuickAddDish = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = newDishName.trim();
    if (!trimmed) return;

    const parsedPrice = Number(newDishPrice.replace(/[^\d]/g, ''));
    const nextDish: Dish = {
      id: createDishId(),
      spotId: spot.id,
      name: trimmed,
      priceVnd: parsedPrice > 0 ? parsedPrice : undefined,
      note: '',
      rating: 0,
      tried: spot.status === 'visited',
      createdAt: Date.now(),
    };

    setNewDishName('');
    setNewDishPrice('');
    await saveSpot({
      ...spot,
      dishes: [...spot.dishes, nextDish],
    });
  };

  const handleDelete = async () => {
    if (!window.confirm(STRINGS.detail.confirmDelete)) return;
    await removeSpot(spot.id);
    onBack();
  };

  const headerNode = (
    <div className="flex items-center justify-between py-1">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-doraemon-border text-xs font-extrabold text-doraemon-ink shadow-sm active:scale-95"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{STRINGS.detail.backBtn}</span>
      </button>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onEdit(spot)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-doraemon-blue-soft text-doraemon-blue text-xs font-extrabold active:scale-95"
        >
          <Pencil className="w-3.5 h-3.5" />
          <span>{STRINGS.detail.editBtn}</span>
        </button>
        <button
          type="button"
          onClick={() => void handleDelete()}
          aria-label={STRINGS.detail.deleteBtn}
          className="w-8 h-8 rounded-full bg-red-50 text-doraemon-red flex items-center justify-center active:scale-95"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <BaseScreenLayout header={headerNode} hasBottomTab={false}>
      <div className="space-y-4 mt-1">
        {/* Ảnh cover lớn 3 tầng */}
        <div className="relative rounded-3xl overflow-hidden border-2 border-white shadow-card bg-doraemon-blue-soft">
          <img src={resolvedImg.src} alt={spot.name} className="w-full h-56 object-cover" />
          <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
            <span
              className={`px-2.5 py-1 rounded-full text-xs font-black text-white shadow-md ${
                isHangout ? 'bg-doraemon-pink' : 'bg-doraemon-blue'
              }`}
            >
              {isHangout ? `🚪 ${STRINGS.domains.hangout}` : `🎒 ${STRINGS.domains.food}`}
            </span>
            <span
              className={`px-3 py-1 rounded-full text-xs font-black text-white shadow-md ${
                spot.status === 'visited' ? 'bg-doraemon-green' : 'bg-doraemon-pink'
              }`}
            >
              {spot.status === 'visited'
                ? isHangout
                  ? STRINGS.badges.visitedHangout
                  : STRINGS.badges.visited
                : STRINGS.badges.wishlist}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white/95 text-doraemon-ink text-xs font-extrabold shadow-sm">
              {categoryMeta.label}
            </span>
          </div>
          {spot.tiktokUrl && (
            <div className="absolute bottom-3 right-3">
              <TikTokBadge label={spot.tiktokAuthor ? `${platformLabel} · ${spot.tiktokAuthor}` : platformLabel} />
            </div>
          )}
        </div>

        {/* Tên quán, địa chỉ & nút hành động chính */}
        <div className="space-y-2">
          <h1 className="text-2xl font-black text-doraemon-ink leading-tight">{spot.name}</h1>
          <div className="flex items-start gap-1.5 text-xs font-semibold text-doraemon-muted">
            <MapPin className="w-4 h-4 text-doraemon-blue shrink-0 mt-0.5" />
            <span>
              {spot.address || STRINGS.detail.addressEmpty}
              {distanceKm !== null && (
                <strong className="text-doraemon-blue"> • {formatDistanceKm(distanceKm)}</strong>
              )}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-doraemon-muted">
            {spot.priceRange && (
              <span className="px-2.5 py-0.5 rounded-full bg-doraemon-yellow-soft text-doraemon-dorayaki font-extrabold">
                {spot.priceRange}
              </span>
            )}
            {spot.addedBy && (
              <span>
                {STRINGS.home.addedByPrefix} <strong>{spot.addedBy}</strong>
              </span>
            )}
            {spot.lastEatenAt && (
              <span>
                • {STRINGS.detail.lastEatenPrefix}{' '}
                {new Date(spot.lastEatenAt).toLocaleDateString('vi-VN')}
              </span>
            )}
          </div>

          {spot.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {spot.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-2.5 py-0.5 rounded-full bg-white border border-doraemon-border text-[11px] font-bold text-doraemon-muted"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Bộ nút Chỉ đường, TikTok và Check-in Đã ăn */}
        <div className="grid grid-cols-2 gap-2.5">
          <a href={directionsUrl} target="_blank" rel="noopener noreferrer">
            <BaseButton
              type="button"
              variant="primary"
              fullWidth
              leftIcon={<Navigation className="w-4 h-4" />}
            >
              {STRINGS.detail.directionsBtn}
            </BaseButton>
          </a>

          {spot.tiktokUrl ? (
            <a href={spot.tiktokUrl} target="_blank" rel="noopener noreferrer">
              <BaseButton
                type="button"
                variant="dark"
                fullWidth
                leftIcon={<ExternalLink className="w-4 h-4" />}
              >
                {STRINGS.detail.openTikTokBtn}
              </BaseButton>
            </a>
          ) : (
            <BaseButton
              type="button"
              variant={spot.status === 'visited' ? 'outline' : 'pink'}
              fullWidth
              onClick={() => void handleToggleStatus()}
            >
              {spot.status === 'visited'
                ? STRINGS.detail.markWishlistBtn
                : isHangout
                ? STRINGS.detail.markVisitedHangoutBtn
                : STRINGS.detail.markVisitedBtn}
            </BaseButton>
          )}
        </div>

        {spot.tiktokUrl && (
          <BaseButton
            type="button"
            variant={spot.status === 'visited' ? 'outline' : 'pink'}
            fullWidth
            onClick={() => void handleToggleStatus()}
          >
            {spot.status === 'visited'
              ? STRINGS.detail.markWishlistBtn
              : isHangout
              ? STRINGS.detail.markVisitedHangoutBtn
              : STRINGS.detail.markVisitedBtn}
          </BaseButton>
        )}

        {/* Chấm điểm tổng quan quán bằng bánh rán Dorayaki */}
        <BaseCard tone="yellow" className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold text-doraemon-ink">
              {STRINGS.detail.overallRatingTitle}
            </p>
          </div>
          <DorayakiRating
            value={spot.overallRating}
            interactive
            size="md"
            showNumeric
            onChange={(val) => void handleRateSpot(val)}
          />
        </BaseCard>

        {/* Caption trích từ video TikTok nếu có */}
        {spot.tiktokCaption && (
          <BaseCard tone="blue" padding="sm" className="space-y-1">
            <p className="text-xs font-extrabold text-doraemon-blue">
              {STRINGS.detail.tiktokCaptionTitle}
            </p>
            <p className="text-xs text-doraemon-ink leading-relaxed">{spot.tiktokCaption}</p>
          </BaseCard>
        )}

        {/* Danh sách từng món ăn hoặc hoạt động/trò chơi & chấm điểm riêng */}
        <BaseCard className="space-y-3">
          <h2 className="text-sm font-black text-doraemon-ink">
            {isHangout ? STRINGS.detail.activitiesSectionTitle : STRINGS.detail.dishesSectionTitle} (
            {spot.dishes.length})
          </h2>

          {spot.dishes.length === 0 ? (
            <p className="text-xs text-doraemon-muted">
              {isHangout ? STRINGS.detail.noActivitiesYet : STRINGS.detail.noDishesYet}
            </p>
          ) : (
            <div className="space-y-2.5">
              {spot.dishes.map((dish) => (
                <div
                  key={dish.id}
                  className="p-3 rounded-2xl bg-doraemon-cream border border-doraemon-border space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => void handleToggleDishTried(dish.id)}
                      className="flex items-start gap-2 text-left flex-1 min-w-0"
                    >
                      {dish.tried ? (
                        <CheckCircle2 className="w-4 h-4 text-doraemon-green shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-4 h-4 text-doraemon-muted shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-doraemon-ink">{dish.name}</p>
                        {dish.note && (
                          <p className="text-[11px] text-doraemon-muted">{dish.note}</p>
                        )}
                      </div>
                    </button>

                    {dish.priceVnd && (
                      <span className="text-xs font-extrabold text-doraemon-dorayaki shrink-0">
                        {dish.priceVnd.toLocaleString('vi-VN')}
                        {STRINGS.common.vndSuffix}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-1 border-t border-doraemon-border/60">
                    <span className="text-[11px] font-bold text-doraemon-muted">
                      {dish.tried ? STRINGS.detail.triedBadge : STRINGS.detail.notTriedBadge}
                    </span>
                    <DorayakiRating
                      value={dish.rating}
                      interactive
                      size="sm"
                      onChange={(val) => void handleRateDish(dish.id, val)}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Form thêm nhanh 1 món mới ngay tại quán */}
          <form onSubmit={(e) => void handleQuickAddDish(e)} className="flex gap-2 pt-1">
            <input
              type="text"
              value={newDishName}
              onChange={(e) => setNewDishName(e.target.value)}
              placeholder={
                isHangout
                  ? STRINGS.detail.quickAddActivityPlaceholder
                  : STRINGS.detail.quickAddDishPlaceholder
              }
              className="flex-1 h-10 px-3 rounded-xl bg-doraemon-cream border border-doraemon-border text-xs font-bold focus:outline-none focus:border-doraemon-blue"
            />
            <input
              type="number"
              inputMode="numeric"
              value={newDishPrice}
              onChange={(e) => setNewDishPrice(e.target.value)}
              placeholder={STRINGS.detail.quickAddPricePlaceholder}
              className="w-20 h-10 px-2.5 rounded-xl bg-doraemon-cream border border-doraemon-border text-xs font-bold focus:outline-none focus:border-doraemon-blue"
            />
            <BaseButton
              type="submit"
              variant="primary"
              size="sm"
              leftIcon={<Plus className="w-3.5 h-3.5" />}
            >
              {STRINGS.detail.quickAddBtn}
            </BaseButton>
          </form>
        </BaseCard>
      </div>
    </BaseScreenLayout>
  );
};

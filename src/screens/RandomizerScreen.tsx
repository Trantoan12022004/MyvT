import React, { useMemo, useState } from 'react';
import { Crosshair, Sparkles } from 'lucide-react';
import { BaseButton, BaseCard, BaseChip, BaseScreenLayout } from '@/base';
import { useSpots } from '@/context/SpotsContext';
import { GpsStatus } from '@/hooks/useGeolocation';
import { FoodCategory, Spot, SpotStatus } from '@/types/models';
import {
  filterRandomCandidates,
  GeoPoint,
  pickRandomCandidate,
  PriceTier,
  RandomCandidate,
  RandomMode,
} from '@/utils/radiusRandomizer';
import { FOOD_CATEGORIES } from '@/values/categories';
import { STRINGS } from '@/values/strings';
import { DORAEMON_ASSETS } from '@/values/theme';
import { RandomResultModal } from './RandomResultModal';

interface RandomizerScreenProps {
  userCoords: GeoPoint | null;
  locationLabel: string;
  gpsStatus: GpsStatus;
  onLocate: () => void;
  onOpenDetail: (spot: Spot) => void;
}

const RADIUS_PRESETS: Array<number | null> = [1, 2, 3, 5, 10, null];

const PRICE_TIERS: Array<{ id: PriceTier; label: string }> = [
  { id: 'all', label: STRINGS.random.priceAll },
  { id: 'budget', label: STRINGS.random.priceBudget },
  { id: 'mid', label: STRINGS.random.priceMid },
  { id: 'premium', label: STRINGS.random.pricePremium },
];

// 03 · Màn hình Random Món / Quán theo bán kính (Cánh cửa thần kỳ)
export const RandomizerScreen: React.FC<RandomizerScreenProps> = ({
  userCoords,
  locationLabel,
  gpsStatus,
  onLocate,
  onOpenDetail,
}) => {
  const { spots } = useSpots();

  const [mode, setMode] = useState<RandomMode>('dish');
  const [radiusKm, setRadiusKm] = useState<number | null>(5);
  const [statusFilter, setStatusFilter] = useState<SpotStatus | 'all'>('all');
  const [selectedCategories, setSelectedCategories] = useState<FoodCategory[]>([]);
  const [priceTier, setPriceTier] = useState<PriceTier>('all');
  const [avoidRecent, setAvoidRecent] = useState(true);
  const [isSpinning, setIsSpinning] = useState(false);
  const [pickedResult, setPickedResult] = useState<RandomCandidate | null>(null);

  const toggleCategory = (cat: FoodCategory) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((item) => item !== cat) : [...prev, cat]
    );
  };

  // Đếm live số ứng viên thỏa mãn bộ lọc bán kính + trạng thái + giá + chống lặp 7 ngày
  const candidates = useMemo(
    () =>
      filterRandomCandidates(spots, {
        center: userCoords,
        radiusKm,
        mode,
        status: statusFilter,
        categories: selectedCategories,
        priceTier,
        avoidRecentDays: avoidRecent ? 7 : 0,
      }),
    [spots, userCoords, radiusKm, mode, statusFilter, selectedCategories, priceTier, avoidRecent]
  );

  const handleOpenDoor = () => {
    if (candidates.length === 0 || isSpinning) return;
    setIsSpinning(true);
    window.setTimeout(() => {
      const picked = pickRandomCandidate(candidates);
      setPickedResult(picked);
      setIsSpinning(false);
    }, 520);
  };

  const handleRetry = () => {
    const picked = pickRandomCandidate(candidates);
    setPickedResult(picked);
  };

  const headerNode = (
    <div className="flex items-center justify-between py-1">
      <div className="flex items-center gap-2.5">
        <img
          src={DORAEMON_ASSETS.anywhereDoor}
          alt={STRINGS.random.title}
          className="w-10 h-10 object-contain"
        />
        <div>
          <h1 className="text-lg font-black text-doraemon-ink leading-tight">
            {STRINGS.random.title}
          </h1>
          <p className="text-xs font-bold text-doraemon-muted">{STRINGS.random.subtitle}</p>
        </div>
      </div>

      <button
        type="button"
        onClick={onLocate}
        aria-label={STRINGS.map.recenterAria}
        className="w-9 h-9 rounded-full bg-white border border-doraemon-border flex items-center justify-center text-doraemon-blue shadow-sm active:scale-95 shrink-0"
      >
        <Crosshair className="w-4 h-4" />
      </button>
    </div>
  );

  return (
    <>
      <BaseScreenLayout header={headerNode}>
        <div className="space-y-3.5 mt-1">
          {/* Chọn chế độ Random Món ăn / Random Quán ăn */}
          <div className="grid grid-cols-2 p-1 rounded-2xl bg-white border border-doraemon-border shadow-sm">
            <button
              type="button"
              onClick={() => setMode('dish')}
              className={`py-2.5 rounded-xl text-xs font-extrabold transition-all ${
                mode === 'dish'
                  ? 'bg-doraemon-pink text-white shadow-sm'
                  : 'text-doraemon-muted'
              }`}
            >
              {STRINGS.random.modeDish}
            </button>
            <button
              type="button"
              onClick={() => setMode('spot')}
              className={`py-2.5 rounded-xl text-xs font-extrabold transition-all ${
                mode === 'spot'
                  ? 'bg-doraemon-blue text-white shadow-sm'
                  : 'text-doraemon-muted'
              }`}
            >
              {STRINGS.random.modeSpot}
            </button>
          </div>

          {/* Thẻ chọn bán kính với thanh kéo Chuông vàng Doraemon */}
          <BaseCard tone="yellow" className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-doraemon-ink">
                {STRINGS.random.radiusLabel}
              </span>
              <span className="px-3 py-1 rounded-full bg-white text-doraemon-blue text-xs font-black shadow-sm">
                {radiusKm === null
                  ? STRINGS.random.radiusAll
                  : `${radiusKm} ${STRINGS.random.radiusKmSuffix}`}
              </span>
            </div>

            <input
              type="range"
              min={1}
              max={10}
              step={1}
              value={radiusKm ?? 10}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
              className="w-full bell-slider"
            />

            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pt-1">
              {RADIUS_PRESETS.map((preset) => {
                const isActive = radiusKm === preset;
                const label =
                  preset === null
                    ? STRINGS.random.radiusAll
                    : `${preset} ${STRINGS.random.radiusKmSuffix}`;
                return (
                  <BaseChip
                    key={label}
                    tone="blue"
                    active={isActive}
                    onClick={() => setRadiusKm(preset)}
                  >
                    {label}
                  </BaseChip>
                );
              })}
            </div>

            {gpsStatus !== 'ready' ? (
              <p className="text-[11px] font-bold text-doraemon-dorayaki">
                {STRINGS.home.gpsRequiredHint}
              </p>
            ) : (
              locationLabel && (
                <p className="text-[11px] font-bold text-doraemon-blue">{locationLabel}</p>
              )
            )}
          </BaseCard>

          {/* Bộ lọc chi tiết */}
          <BaseCard className="space-y-3.5">
            {/* Trạng thái */}
            <div>
              <p className="text-xs font-extrabold text-doraemon-ink mb-1.5">
                {STRINGS.random.statusLabel}
              </p>
              <div className="flex flex-wrap gap-1.5">
                <BaseChip
                  active={statusFilter === 'all'}
                  onClick={() => setStatusFilter('all')}
                >
                  {STRINGS.random.statusAll}
                </BaseChip>
                <BaseChip
                  tone="pink"
                  active={statusFilter === 'wishlist'}
                  onClick={() => setStatusFilter('wishlist')}
                >
                  {STRINGS.badges.wishlist}
                </BaseChip>
                <BaseChip
                  tone="green"
                  active={statusFilter === 'visited'}
                  onClick={() => setStatusFilter('visited')}
                >
                  {STRINGS.badges.visited}
                </BaseChip>
              </div>
            </div>

            {/* Nhóm món */}
            <div>
              <p className="text-xs font-extrabold text-doraemon-ink mb-1.5">
                {STRINGS.addModal.categoryLabel}
              </p>
              <div className="flex flex-wrap gap-1.5">
                <BaseChip
                  active={selectedCategories.length === 0}
                  onClick={() => setSelectedCategories([])}
                >
                  {STRINGS.categories.all}
                </BaseChip>
                {FOOD_CATEGORIES.map((item) => (
                  <BaseChip
                    key={item.id}
                    active={selectedCategories.includes(item.id)}
                    onClick={() => toggleCategory(item.id)}
                  >
                    {item.label}
                  </BaseChip>
                ))}
              </div>
            </div>

            {/* Tầm giá */}
            <div>
              <p className="text-xs font-extrabold text-doraemon-ink mb-1.5">
                {STRINGS.random.priceLabel}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {PRICE_TIERS.map((tier) => (
                  <BaseChip
                    key={tier.id}
                    tone="yellow"
                    active={priceTier === tier.id}
                    onClick={() => setPriceTier(tier.id)}
                  >
                    {tier.label}
                  </BaseChip>
                ))}
              </div>
            </div>

            {/* Công tắc tránh lặp 7 ngày */}
            <div className="flex items-center justify-between gap-3 pt-1 border-t border-doraemon-border/70">
              <div>
                <p className="text-xs font-extrabold text-doraemon-ink">
                  {STRINGS.random.avoidRecentTitle}
                </p>
                <p className="text-[11px] text-doraemon-muted">
                  {STRINGS.random.avoidRecentSubtitle}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={avoidRecent}
                onClick={() => setAvoidRecent((prev) => !prev)}
                className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
                  avoidRecent ? 'bg-doraemon-green' : 'bg-doraemon-border'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                    avoidRecent ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </BaseCard>

          {/* Đếm live ứng viên + Nút mở Cánh cửa thần kỳ */}
          <BaseCard tone="pink" className="text-center space-y-3">
            <div className="flex items-center justify-center gap-3">
              <img
                src={DORAEMON_ASSETS.anywhereDoor}
                alt={STRINGS.tabs.random}
                className={`w-16 h-16 object-contain transition-transform duration-500 ${
                  isSpinning ? 'scale-110 -rotate-6' : ''
                }`}
              />
              <div className="text-left">
                <p className="text-sm font-black text-doraemon-ink">
                  {STRINGS.random.matchCountPrefix}{' '}
                  <span className="text-doraemon-pink-dark text-lg">{candidates.length}</span>{' '}
                  {mode === 'dish' ? STRINGS.random.matchDishUnit : STRINGS.random.matchSpotUnit}
                </p>
                <p className="text-xs font-bold text-doraemon-muted">
                  {radiusKm === null
                    ? STRINGS.random.matchAllArea
                    : `${STRINGS.random.matchInRadius} ${radiusKm} ${STRINGS.random.radiusKmSuffix}`}
                </p>
              </div>
            </div>

            {candidates.length === 0 ? (
              <div className="space-y-2">
                <p className="text-xs font-bold text-doraemon-muted">
                  {STRINGS.random.zeroMatchHint}
                </p>
                {radiusKm !== null && (
                  <BaseButton
                    variant="outline"
                    size="sm"
                    onClick={() => setRadiusKm(null)}
                  >
                    {STRINGS.random.expandRadiusBtn}
                  </BaseButton>
                )}
              </div>
            ) : (
              <BaseButton
                variant="pink"
                size="lg"
                fullWidth
                disabled={isSpinning}
                leftIcon={<Sparkles className="w-5 h-5" />}
                onClick={handleOpenDoor}
              >
                {isSpinning ? STRINGS.random.openingDoorBtn : STRINGS.random.openDoorBtn}
              </BaseButton>
            )}
          </BaseCard>
        </div>
      </BaseScreenLayout>

      <RandomResultModal
        candidate={pickedResult}
        userCoords={userCoords}
        onClose={() => setPickedResult(null)}
        onRetry={handleRetry}
        onOpenDetail={onOpenDetail}
      />
    </>
  );
};

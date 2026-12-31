import React from 'react';
import { Crosshair, RotateCcw, Sparkles } from 'lucide-react';
import { BaseButton, BaseChip, BaseModal } from '@/base';
import { GpsStatus } from '@/hooks/useGeolocation';
import { FoodCategory, SpotStatus } from '@/types/models';
import { PriceTier, RandomMode } from '@/utils/radiusRandomizer';
import { FOOD_CATEGORIES } from '@/values/categories';
import { STRINGS } from '@/values/strings';

export type MealPresetKey = 'all' | 'main' | 'snack' | 'drink' | 'custom';

export interface PocketFilterState {
  mode: RandomMode;
  radiusKm: number | null;
  status: SpotStatus | 'all';
  categories: FoodCategory[];
  priceTier: PriceTier;
  avoidRecent: boolean;
}

export const DEFAULT_POCKET_FILTER: PocketFilterState = {
  mode: 'dish',
  radiusKm: null,
  status: 'all',
  categories: [],
  priceTier: 'all',
  avoidRecent: false,
};

export const MEAL_PRESET_CATEGORIES: Record<Exclude<MealPresetKey, 'custom'>, FoodCategory[]> = {
  all: [],
  main: ['noodle', 'rice', 'hotpot'],
  snack: ['snack'],
  drink: ['drink'],
};

const RADIUS_PRESETS: Array<number | null> = [1, 2, 3, 5, 10, null];

const PRICE_TIERS: Array<{ id: PriceTier; label: string }> = [
  { id: 'all', label: STRINGS.random.priceAll },
  { id: 'budget', label: STRINGS.random.priceBudget },
  { id: 'mid', label: STRINGS.random.priceMid },
  { id: 'premium', label: STRINGS.random.pricePremium },
];

// Xác định preset loại bữa hiện tại dựa trên mảng nhóm món đang chọn
export function detectMealPreset(categories: FoodCategory[]): MealPresetKey {
  if (categories.length === 0) return 'all';
  const sorted = [...categories].sort().join(',');
  if (sorted === [...MEAL_PRESET_CATEGORIES.main].sort().join(',')) return 'main';
  if (sorted === 'snack') return 'snack';
  if (sorted === 'drink') return 'drink';
  return 'custom';
}

interface PocketFilterModalProps {
  open: boolean;
  filter: PocketFilterState;
  matchCount: number;
  gpsStatus: GpsStatus;
  locationLabel: string;
  onChange: (next: PocketFilterState) => void;
  onLocate: () => void;
  onReset: () => void;
  onStartSpin: () => void;
  onClose: () => void;
}

// Bottom Sheet bộ lọc đầy đủ trước khi rút bảo bối món ăn trong Túi Thần Kỳ 4D
export const PocketFilterModal: React.FC<PocketFilterModalProps> = ({
  open,
  filter,
  matchCount,
  gpsStatus,
  locationLabel,
  onChange,
  onLocate,
  onReset,
  onStartSpin,
  onClose,
}) => {
  const activePreset = detectMealPreset(filter.categories);

  const applyPreset = (preset: Exclude<MealPresetKey, 'custom'>) => {
    onChange({ ...filter, categories: [...MEAL_PRESET_CATEGORIES[preset]] });
  };

  const toggleCategory = (cat: FoodCategory) => {
    const exists = filter.categories.includes(cat);
    const nextCats = exists
      ? filter.categories.filter((c) => c !== cat)
      : [...filter.categories, cat];
    onChange({ ...filter, categories: nextCats });
  };

  return (
    <BaseModal open={open} title={STRINGS.pocketFilter.title} onClose={onClose}>
      <div className="space-y-4">
        {/* 1. Chọn chế độ Random Món ăn / Quán ăn */}
        <div className="grid grid-cols-2 p-1 rounded-2xl bg-doraemon-cream border border-doraemon-border">
          <button
            type="button"
            onClick={() => onChange({ ...filter, mode: 'dish' })}
            className={`py-2 rounded-xl text-xs font-extrabold transition-all ${
              filter.mode === 'dish'
                ? 'bg-doraemon-blue text-white shadow-sm'
                : 'text-doraemon-muted'
            }`}
          >
            {STRINGS.pocketFilter.modeDish}
          </button>
          <button
            type="button"
            onClick={() => onChange({ ...filter, mode: 'spot' })}
            className={`py-2 rounded-xl text-xs font-extrabold transition-all ${
              filter.mode === 'spot'
                ? 'bg-doraemon-blue text-white shadow-sm'
                : 'text-doraemon-muted'
            }`}
          >
            {STRINGS.pocketFilter.modeSpot}
          </button>
        </div>

        {/* 2. Chọn nhanh loại bữa: Món chính / Tráng miệng & Ăn vặt / Đồ uống */}
        <div className="space-y-2">
          <p className="text-xs font-extrabold text-doraemon-ink">
            {STRINGS.pocketFilter.mealTypeLabel}
          </p>
          <div className="flex flex-wrap gap-1.5">
            <BaseChip active={activePreset === 'all'} onClick={() => applyPreset('all')}>
              {STRINGS.pocketFilter.mealAll}
            </BaseChip>
            <BaseChip active={activePreset === 'main'} onClick={() => applyPreset('main')}>
              🍜 {STRINGS.pocketFilter.mealMain}
            </BaseChip>
            <BaseChip
              tone="pink"
              active={activePreset === 'snack'}
              onClick={() => applyPreset('snack')}
            >
              🍧 {STRINGS.pocketFilter.mealDessertSnack}
            </BaseChip>
            <BaseChip
              tone="yellow"
              active={activePreset === 'drink'}
              onClick={() => applyPreset('drink')}
            >
              🧋 {STRINGS.pocketFilter.mealDrink}
            </BaseChip>
          </div>
        </div>

        {/* 3. Chọn chi tiết nhiều nhóm món */}
        <div className="space-y-1.5">
          <p className="text-xs font-extrabold text-doraemon-ink">
            {STRINGS.pocketFilter.detailCategoryLabel}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {FOOD_CATEGORIES.map((item) => (
              <BaseChip
                key={item.id}
                active={filter.categories.includes(item.id)}
                onClick={() => toggleCategory(item.id)}
              >
                {item.label}
              </BaseChip>
            ))}
          </div>
        </div>

        {/* 4. Bán kính tìm kiếm với thanh kéo Chuông vàng */}
        <div className="p-3 rounded-2xl bg-doraemon-yellow-soft border border-doraemon-yellow space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-doraemon-ink">
              {STRINGS.random.radiusLabel}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-white text-doraemon-blue text-xs font-black">
              {filter.radiusKm === null
                ? STRINGS.random.radiusAll
                : `${filter.radiusKm} ${STRINGS.random.radiusKmSuffix}`}
            </span>
          </div>

          <input
            type="range"
            min={1}
            max={10}
            step={1}
            value={filter.radiusKm ?? 10}
            onChange={(e) => onChange({ ...filter, radiusKm: Number(e.target.value) })}
            className="w-full bell-slider"
          />

          <div className="flex flex-wrap gap-1.5">
            {RADIUS_PRESETS.map((preset) => (
              <BaseChip
                key={String(preset)}
                active={filter.radiusKm === preset}
                onClick={() => onChange({ ...filter, radiusKm: preset })}
              >
                {preset === null
                  ? STRINGS.random.radiusAll
                  : `${preset} ${STRINGS.random.radiusKmSuffix}`}
              </BaseChip>
            ))}
          </div>

          {gpsStatus !== 'ready' ? (
            <button
              type="button"
              onClick={onLocate}
              className="inline-flex items-center gap-1 text-[11px] font-extrabold text-doraemon-blue text-left"
            >
              <Crosshair className="w-3.5 h-3.5 shrink-0" />
              <span>{STRINGS.home.gpsRequiredHint}</span>
            </button>
          ) : (
            locationLabel && (
              <p className="text-[11px] font-bold text-doraemon-blue">📍 {locationLabel}</p>
            )
          )}
        </div>

        {/* 5. Trạng thái, Tầm giá & Tránh lặp 7 ngày */}
        <div className="space-y-3">
          <div>
            <p className="text-xs font-extrabold text-doraemon-ink mb-1.5">
              {STRINGS.random.statusLabel}
            </p>
            <div className="flex flex-wrap gap-1.5">
              <BaseChip
                active={filter.status === 'all'}
                onClick={() => onChange({ ...filter, status: 'all' })}
              >
                {STRINGS.random.statusAll}
              </BaseChip>
              <BaseChip
                tone="pink"
                active={filter.status === 'wishlist'}
                onClick={() => onChange({ ...filter, status: 'wishlist' })}
              >
                {STRINGS.badges.wishlist}
              </BaseChip>
              <BaseChip
                tone="green"
                active={filter.status === 'visited'}
                onClick={() => onChange({ ...filter, status: 'visited' })}
              >
                {STRINGS.badges.visited}
              </BaseChip>
            </div>
          </div>

          <div>
            <p className="text-xs font-extrabold text-doraemon-ink mb-1.5">
              {STRINGS.random.priceLabel}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {PRICE_TIERS.map((tier) => (
                <BaseChip
                  key={tier.id}
                  tone="yellow"
                  active={filter.priceTier === tier.id}
                  onClick={() => onChange({ ...filter, priceTier: tier.id })}
                >
                  {tier.label}
                </BaseChip>
              ))}
            </div>
          </div>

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
              aria-checked={filter.avoidRecent}
              onClick={() => onChange({ ...filter, avoidRecent: !filter.avoidRecent })}
              className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
                filter.avoidRecent ? 'bg-doraemon-green' : 'bg-doraemon-border'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                  filter.avoidRecent ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* 6. Đếm live & Nút Rút Túi 4D */}
        <div className="pt-2 border-t border-doraemon-border space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-black text-doraemon-ink">
              {STRINGS.random.matchCountPrefix}{' '}
              <span className="text-doraemon-blue text-base">{matchCount}</span>{' '}
              {filter.mode === 'dish' ? STRINGS.home.dishCountLabel : STRINGS.app.spotCountSuffix}
            </p>
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 text-xs font-extrabold text-doraemon-muted hover:text-doraemon-blue"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{STRINGS.pocketFilter.resetBtn}</span>
            </button>
          </div>

          {matchCount === 0 && (
            <p className="text-[11px] font-bold text-doraemon-dorayaki">
              {STRINGS.pocketFilter.zeroMatchHint}
            </p>
          )}

          <BaseButton
            type="button"
            variant="primary"
            size="lg"
            fullWidth
            disabled={matchCount === 0}
            leftIcon={<Sparkles className="w-4 h-4" />}
            onClick={() => {
              onClose();
              onStartSpin();
            }}
          >
            {STRINGS.pocketFilter.startSpinBtn} ({matchCount})
          </BaseButton>
        </div>
      </div>
    </BaseModal>
  );
};

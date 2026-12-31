import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Crosshair,
  ExternalLink,
  Link2,
  Loader2,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { BaseButton, BaseChip, BaseModal } from '@/base';
import { useSession } from '@/context/SessionContext';
import { useSpots } from '@/context/SpotsContext';
import { apiClient, GeocodeResult } from '@/services/apiClient';
import {
  detectFoodCategory,
  detectHangoutCategory,
  resolveSpotImage,
} from '@/services/imageFallback';
import {
  detectSourcePlatformFromUrl,
  Dish,
  getSpotDomain,
  SourcePlatform,
  Spot,
  SpotCategory,
  SpotDomain,
  SpotStatus,
} from '@/types/models';
import { compressImageToWebP } from '@/utils/imageCompressor';
import { GeoPoint, parseGoogleMapsCoords } from '@/utils/radiusRandomizer';
import { getCategoriesByDomain } from '@/values/categories';
import { STRINGS } from '@/values/strings';

interface AddTikTokModalProps {
  open: boolean;
  initialSpot?: Spot | null;
  initialTikTokUrl?: string;
  defaultDomain?: SpotDomain;
  userCoords: GeoPoint | null;
  onRequestLocate: () => Promise<void>;
  onClose: () => void;
  onSaved?: (spot: Spot) => void;
}

interface DraftDish {
  id: string;
  name: string;
  priceText: string;
  note: string;
  rating: number;
  tried: boolean;
  createdAt: number;
}

const ANY_URL_MATCH = /https?:\/\/[^\s"'<>]+/i;

function createId(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

// 03 · Modal Thêm / Chỉnh sửa mọi link (TikTok video/ảnh, Threads ảnh/video, FB/IG, Maps — AI tự phân loại 2 lĩnh vực)
export const AddTikTokModal: React.FC<AddTikTokModalProps> = ({
  open,
  initialSpot = null,
  initialTikTokUrl = '',
  defaultDomain = 'food',
  userCoords,
  onRequestLocate,
  onClose,
  onSaved,
}) => {
  const { session } = useSession();
  const { saveSpot } = useSpots();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastAutoExtractedUrlRef = useRef<string>('');

  const [domain, setDomain] = useState<SpotDomain>(defaultDomain);
  const [sourcePlatform, setSourcePlatform] = useState<SourcePlatform>('manual');
  const [tiktokUrl, setTiktokUrl] = useState('');
  const [tiktokAuthor, setTiktokAuthor] = useState('');
  const [tiktokCaption, setTiktokCaption] = useState('');
  const [tiktokThumbnail, setTiktokThumbnail] = useState('');
  const [customPhoto, setCustomPhoto] = useState('');

  const [name, setName] = useState('');
  const [category, setCategory] = useState<SpotCategory>('noodle');
  const [status, setStatus] = useState<SpotStatus>('wishlist');
  const [priceRange, setPriceRange] = useState('');
  const [address, setAddress] = useState('');
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [tagsText, setTagsText] = useState('');
  const [dishes, setDishes] = useState<DraftDish[]>([]);

  const [isExtracting, setIsExtracting] = useState(false);
  const [extractNotice, setExtractNotice] = useState('');
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [geoSuggestions, setGeoSuggestions] = useState<GeocodeResult[]>([]);
  const [geoError, setGeoError] = useState('');
  const [showMapPreview, setShowMapPreview] = useState(false);
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const detectedPlatformLive = detectSourcePlatformFromUrl(tiktokUrl);

  const handleDomainSwitch = (nextDomain: SpotDomain) => {
    setDomain(nextDomain);
    const validCats = getCategoriesByDomain(nextDomain);
    if (!validCats.some((c) => c.id === category)) {
      setCategory(nextDomain === 'hangout' ? 'park' : 'noodle');
    }
  };

  const runLinkAnalysis = useCallback(
    async (rawInput: string) => {
      const match = rawInput.trim().match(ANY_URL_MATCH);
      const cleanUrl = match ? match[0] : rawInput.trim();
      if (!cleanUrl) return;

      lastAutoExtractedUrlRef.current = cleanUrl;
      setIsExtracting(true);
      setExtractNotice(STRINGS.addModal.extractingHint);

      try {
        const data = await apiClient.analyzeLink(cleanUrl, userCoords);
        setTiktokUrl(data.resolvedUrl || cleanUrl);
        setSourcePlatform(data.sourcePlatform || detectSourcePlatformFromUrl(cleanUrl));
        setTiktokAuthor(data.authorName || '');
        setTiktokCaption(data.caption || '');
        setTiktokThumbnail(data.thumbnailUrl || '');

        const aiDomain: SpotDomain = data.suggestedDomain === 'hangout' ? 'hangout' : 'food';
        setDomain(aiDomain);

        if (data.suggestedName) {
          setName((prev) => (prev.trim() ? prev : data.suggestedName));
        }
        if (data.suggestedPriceRange) {
          setPriceRange((prev) => (prev.trim() ? prev : data.suggestedPriceRange));
        }
        if (data.suggestedAddress) {
          setAddress((prev) => (prev.trim() ? prev : data.suggestedAddress));
        }
        if (data.suggestedLat !== null && data.suggestedLng !== null) {
          setLat((prev) => (prev !== null ? prev : data.suggestedLat));
          setLng((prev) => (prev !== null ? prev : data.suggestedLng));
        }

        if (data.suggestedCategory && data.suggestedCategory !== 'other') {
          setCategory(data.suggestedCategory);
        } else {
          const fallbackCat =
            aiDomain === 'hangout'
              ? detectHangoutCategory(`${data.suggestedName} ${data.caption}`)
              : detectFoodCategory(`${data.suggestedName} ${data.caption}`);
          setCategory(fallbackCat);
        }

        // Tự động điền danh sách món ăn hoặc trò chơi / hoạt động do AI phân tích
        if (Array.isArray(data.suggestedDishes) && data.suggestedDishes.length > 0) {
          setDishes((prev) => {
            if (prev.some((d) => d.name.trim().length > 0)) return prev;
            const now = Date.now();
            return data.suggestedDishes.map((dishItem) => ({
              id: createId(),
              name: dishItem.name,
              priceText: dishItem.priceVnd ? String(dishItem.priceVnd) : '',
              note: dishItem.note ?? '',
              rating: 0,
              tried: false,
              createdAt: now,
            }));
          });
        }

        if (data.aiUsed) {
          if (data.mediaMode === 'video') {
            setExtractNotice(STRINGS.addModal.extractAiVideoSuccess);
          } else if (data.mediaMode === 'images' && (data.analyzedImagesCount ?? 0) > 0) {
            setExtractNotice(
              `${STRINGS.addModal.extractAiImageSuccessPrefix} ${data.analyzedImagesCount} ${STRINGS.addModal.extractAiImageSuccessSuffix}`
            );
          } else {
            setExtractNotice(STRINGS.addModal.extractAiSuccess);
          }
        } else {
          setExtractNotice(STRINGS.addModal.extractPartialHint);
        }
      } catch {
        setExtractNotice(STRINGS.addModal.extractFallbackHint);
      } finally {
        setIsExtracting(false);
      }
    },
    [userCoords]
  );

  // Nạp lại form mỗi khi mở modal
  useEffect(() => {
    if (!open) {
      lastAutoExtractedUrlRef.current = '';
      return;
    }

    if (initialSpot) {
      const spDomain = getSpotDomain(initialSpot);
      setDomain(spDomain);
      setSourcePlatform(
        initialSpot.sourcePlatform || detectSourcePlatformFromUrl(initialSpot.tiktokUrl)
      );
      setTiktokUrl(initialSpot.tiktokUrl);
      setTiktokAuthor(initialSpot.tiktokAuthor);
      setTiktokCaption(initialSpot.tiktokCaption);
      setTiktokThumbnail(initialSpot.tiktokThumbnail);
      setCustomPhoto(initialSpot.customPhoto);
      setName(initialSpot.name);
      setCategory(initialSpot.category);
      setStatus(initialSpot.status);
      setPriceRange(initialSpot.priceRange);
      setAddress(initialSpot.address);
      setLat(initialSpot.lat);
      setLng(initialSpot.lng);
      setTagsText(initialSpot.tags.join(', '));
      setDishes(
        initialSpot.dishes.map((d) => ({
          id: d.id,
          name: d.name,
          priceText: d.priceVnd ? String(d.priceVnd) : '',
          note: d.note,
          rating: d.rating,
          tried: d.tried,
          createdAt: d.createdAt,
        }))
      );
      lastAutoExtractedUrlRef.current = initialSpot.tiktokUrl;
    } else {
      setDomain(defaultDomain);
      setSourcePlatform(detectSourcePlatformFromUrl(initialTikTokUrl));
      setTiktokUrl(initialTikTokUrl);
      setTiktokAuthor('');
      setTiktokCaption('');
      setTiktokThumbnail('');
      setCustomPhoto('');
      setName('');
      setCategory(defaultDomain === 'hangout' ? 'park' : 'noodle');
      setStatus('wishlist');
      setPriceRange('');
      setAddress('');
      setLat(null);
      setLng(null);
      setTagsText('');
      setDishes([]);
      lastAutoExtractedUrlRef.current = '';
    }

    setExtractNotice('');
    setGeoSuggestions([]);
    setGeoError('');
    setShowMapPreview(false);
    setFormError('');
  }, [open, initialSpot, initialTikTokUrl, defaultDomain]);

  // Tự động kích hoạt AI phân tích ngay khi dán link hợp lệ
  useEffect(() => {
    if (!open || initialSpot) return;
    const match = tiktokUrl.trim().match(ANY_URL_MATCH);
    if (!match) return;
    const matchedUrl = match[0];
    if (matchedUrl === lastAutoExtractedUrlRef.current) return;

    const timer = window.setTimeout(() => {
      void runLinkAnalysis(matchedUrl);
    }, 350);

    return () => window.clearTimeout(timer);
  }, [open, initialSpot, tiktokUrl, runLinkAnalysis]);

  const previewImg = resolveSpotImage({ customPhoto, tiktokThumbnail, category, domain });
  const activeCategories = getCategoriesByDomain(domain);
  const isHangout = domain === 'hangout';

  const handleAddressChange = (value: string) => {
    setAddress(value);
    setGeoError('');
    const parsed = parseGoogleMapsCoords(value);
    if (parsed) {
      setLat(parsed.lat);
      setLng(parsed.lng);
      setGeoSuggestions([]);
    }
  };

  const handleGeocode = async () => {
    const query = address.trim();
    if (!query) return;

    setShowMapPreview(true);

    const directCoords = parseGoogleMapsCoords(query);
    if (directCoords) {
      setLat(directCoords.lat);
      setLng(directCoords.lng);
      setGeoError('');
      return;
    }

    const isGoogleMapsLink =
      /^https?:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps|(?:www\.|maps\.)?google\.com\/maps)/i.test(
        query
      );

    setIsGeocoding(true);
    setGeoError('');
    try {
      const { results } = await apiClient.geocodeAddress(query, userCoords);
      if (results.length === 0) {
        setGeoError(STRINGS.addModal.geocodeEmpty);
      } else if (results.length === 1 || isGoogleMapsLink) {
        if (isGoogleMapsLink) {
          setAddress(results[0].displayName);
        }
        setLat(results[0].lat);
        setLng(results[0].lng);
        setGeoSuggestions([]);
      } else {
        setLat(results[0].lat);
        setLng(results[0].lng);
        setGeoSuggestions(results);
      }
    } catch {
      setGeoError(STRINGS.addModal.geocodeEmpty);
    } finally {
      setIsGeocoding(false);
    }
  };

  const handleUseCurrentGps = async () => {
    if (userCoords) {
      setLat(userCoords.lat);
      setLng(userCoords.lng);
      setGeoSuggestions([]);
      setGeoError('');
      return;
    }
    setGeoError(STRINGS.addModal.noGpsNotice);
    await onRequestLocate();
  };

  const handlePickPhoto = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToWebP(file);
      setCustomPhoto(compressed);
    } catch {
      // Bỏ qua nếu ảnh không đọc được
    } finally {
      event.target.value = '';
    }
  };

  const handleAddDishRow = () => {
    setDishes((prev) => [
      ...prev,
      {
        id: createId(),
        name: '',
        priceText: '',
        note: '',
        rating: 0,
        tried: status === 'visited',
        createdAt: Date.now(),
      },
    ]);
  };

  const handleUpdateDishRow = (id: string, patch: Partial<DraftDish>) => {
    setDishes((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const handleRemoveDishRow = (id: string) => {
    setDishes((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError(STRINGS.addModal.spotNameRequired);
      return;
    }

    setIsSaving(true);
    setFormError('');

    const now = Date.now();
    const spotId = initialSpot?.id ?? createId();

    const cleanedDishes: Dish[] = dishes
      .filter((d) => d.name.trim().length > 0)
      .map((d) => {
        const numericPrice = Number(d.priceText.replace(/[^\d]/g, ''));
        return {
          id: d.id,
          spotId,
          name: d.name.trim(),
          priceVnd: numericPrice > 0 ? numericPrice : undefined,
          note: d.note.trim(),
          rating: d.rating,
          tried: d.tried,
          createdAt: d.createdAt,
        };
      });

    const tags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const nextSpot: Spot = {
      id: spotId,
      name: trimmedName,
      address: address.trim(),
      lat,
      lng,
      domain,
      sourcePlatform:
        tiktokUrl.trim() ? detectSourcePlatformFromUrl(tiktokUrl.trim()) : sourcePlatform,
      category,
      status,
      priceRange: priceRange.trim(),
      tiktokUrl: tiktokUrl.trim(),
      tiktokAuthor: tiktokAuthor.trim(),
      tiktokCaption: tiktokCaption.trim(),
      tiktokThumbnail: tiktokThumbnail.trim(),
      customPhoto,
      overallRating: initialSpot?.overallRating ?? 0,
      tags,
      addedBy: initialSpot?.addedBy || session?.displayName || '',
      lastEatenAt: status === 'visited' ? initialSpot?.lastEatenAt ?? now : null,
      createdAt: initialSpot?.createdAt ?? now,
      updatedAt: now,
      dishes: cleanedDishes,
    };

    try {
      const saved = await saveSpot(nextSpot);
      onSaved?.(saved);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <BaseModal
      open={open}
      title={initialSpot ? STRINGS.addModal.editTitle : STRINGS.addModal.createTitle}
      onClose={onClose}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {/* Khu vực dán mọi link (Threads / TikTok / FB / Maps) -> AI đọc cả ảnh & video */}
        <div className="p-3 rounded-2xl bg-doraemon-tiktok/5 border border-doraemon-border space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['threads', `🧵 ${STRINGS.platforms.threads}`],
                ['tiktok', `🎵 ${STRINGS.platforms.tiktok}`],
                ['facebook', `📘 ${STRINGS.platforms.facebook}`],
                ['maps', `🗺️ ${STRINGS.platforms.maps}`],
              ] as Array<[SourcePlatform, string]>
            ).map(([plat, label]) => (
              <span
                key={plat}
                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold transition-colors ${
                  detectedPlatformLive === plat
                    ? 'bg-doraemon-ink text-white'
                    : 'bg-white text-doraemon-muted border border-doraemon-border'
                }`}
              >
                {label}
              </span>
            ))}
          </div>

          <label className="block text-xs font-extrabold text-doraemon-ink">
            {STRINGS.addModal.tiktokUrlLabel}
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Link2 className="w-4 h-4 text-doraemon-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={tiktokUrl}
                onChange={(e) => setTiktokUrl(e.target.value)}
                placeholder={STRINGS.addModal.tiktokUrlPlaceholder}
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-white border border-doraemon-border focus:border-doraemon-blue focus:outline-none text-xs font-semibold"
              />
            </div>
            <BaseButton
              type="button"
              variant="dark"
              size="sm"
              disabled={!tiktokUrl.trim() || isExtracting}
              onClick={() => void runLinkAnalysis(tiktokUrl)}
              leftIcon={
                isExtracting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-[#25F4EE]" />
                )
              }
            >
              {isExtracting ? STRINGS.addModal.extractingBtn : STRINGS.addModal.extractBtn}
            </BaseButton>
          </div>
          {extractNotice && (
            <p className="text-[11px] font-bold text-doraemon-green leading-snug bg-doraemon-green-soft/70 px-2.5 py-1.5 rounded-xl">
              🤖 {extractNotice}
            </p>
          )}
          {tiktokCaption && (
            <div className="p-2 rounded-xl bg-white border border-doraemon-border/80">
              <p className="text-[10px] font-extrabold uppercase text-doraemon-muted">
                {STRINGS.addModal.detectedCaptionLabel}
              </p>
              <p className="text-[11px] text-doraemon-ink line-clamp-3 mt-0.5 leading-relaxed">
                {tiktokCaption}
              </p>
            </div>
          )}
        </div>

        {/* Bộ chọn 2 lĩnh vực: Ăn uống (Túi 4D) vs Đi chơi (Cánh cửa) */}
        <div className="space-y-1.5">
          <label className="block text-xs font-extrabold text-doraemon-ink">
            {STRINGS.addModal.domainLabel}
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleDomainSwitch('food')}
              className={`py-2.5 px-3 rounded-2xl text-xs font-black transition-all border-2 ${
                domain === 'food'
                  ? 'bg-doraemon-blue text-white border-doraemon-blue shadow-sm'
                  : 'bg-white text-doraemon-ink border-doraemon-border'
              }`}
            >
              🎒 {STRINGS.domains.foodPocketLabel}
            </button>
            <button
              type="button"
              onClick={() => handleDomainSwitch('hangout')}
              className={`py-2.5 px-3 rounded-2xl text-xs font-black transition-all border-2 ${
                domain === 'hangout'
                  ? 'bg-doraemon-pink text-white border-doraemon-pink shadow-sm'
                  : 'bg-white text-doraemon-pink border-doraemon-pink/30'
              }`}
            >
              🚪 {STRINGS.domains.hangoutDoorLabel}
            </button>
          </div>
        </div>

        {/* Ảnh xem trước 3 tầng + nút chụp/chọn ảnh WebP */}
        <div className="flex items-center gap-3">
          <img
            src={previewImg.src}
            alt={name || STRINGS.app.name}
            className="w-20 h-20 rounded-2xl object-cover border border-doraemon-border bg-doraemon-blue-soft shrink-0"
          />
          <div className="flex-1 space-y-1.5">
            <p className="text-xs font-extrabold text-doraemon-ink">
              {STRINGS.addModal.photoLabel}
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handlePickPhoto(e)}
                className="hidden"
              />
              <BaseButton
                type="button"
                variant="outline"
                size="sm"
                leftIcon={<Camera className="w-3.5 h-3.5" />}
                onClick={() => fileInputRef.current?.click()}
              >
                {STRINGS.addModal.photoChooseBtn}
              </BaseButton>
              {customPhoto && (
                <BaseButton
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setCustomPhoto('')}
                >
                  {STRINGS.addModal.photoRemoveBtn}
                </BaseButton>
              )}
            </div>
            <p className="text-[11px] text-doraemon-muted leading-tight">
              {STRINGS.addModal.photoHint}
            </p>
          </div>
        </div>

        {/* Tên quán / địa điểm */}
        <div>
          <label className="block text-xs font-extrabold text-doraemon-ink mb-1">
            {STRINGS.addModal.spotNameLabel}
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => {
              const nextVal = e.target.value;
              setName(nextVal);
              const detected = isHangout
                ? detectHangoutCategory(nextVal)
                : detectFoodCategory(nextVal);
              if (detected !== 'other') {
                setCategory(detected);
              }
            }}
            placeholder={STRINGS.addModal.spotNamePlaceholder}
            className="w-full h-11 px-3.5 rounded-2xl bg-white border border-doraemon-border focus:border-doraemon-blue focus:outline-none text-sm font-bold"
          />
        </div>

        {/* Danh mục theo lĩnh vực */}
        <div>
          <label className="block text-xs font-extrabold text-doraemon-ink mb-1.5">
            {isHangout ? STRINGS.addModal.hangoutCategoryLabel : STRINGS.addModal.categoryLabel}
          </label>
          <div className="flex flex-wrap gap-1.5">
            {activeCategories.map((item) => (
              <BaseChip
                key={item.id}
                tone={isHangout ? 'pink' : 'blue'}
                active={category === item.id}
                onClick={() => setCategory(item.id)}
              >
                {item.label}
              </BaseChip>
            ))}
          </div>
        </div>

        {/* Trạng thái & Tầm giá */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-extrabold text-doraemon-ink mb-1">
              {STRINGS.addModal.statusLabel}
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <BaseChip
                tone="pink"
                active={status === 'wishlist'}
                onClick={() => setStatus('wishlist')}
                className="justify-center"
              >
                {STRINGS.badges.wishlist}
              </BaseChip>
              <BaseChip
                tone="green"
                active={status === 'visited'}
                onClick={() => setStatus('visited')}
                className="justify-center"
              >
                {isHangout ? STRINGS.badges.visitedHangout : STRINGS.badges.visited}
              </BaseChip>
            </div>
          </div>

          <div>
            <label className="block text-xs font-extrabold text-doraemon-ink mb-1">
              {STRINGS.addModal.priceRangeLabel}
            </label>
            <input
              type="text"
              value={priceRange}
              onChange={(e) => setPriceRange(e.target.value)}
              placeholder={STRINGS.addModal.priceRangePlaceholder}
              className="w-full h-9 px-3 rounded-xl bg-white border border-doraemon-border focus:border-doraemon-blue focus:outline-none text-xs font-bold"
            />
          </div>
        </div>

        {/* Địa chỉ chuẩn Google Maps & Tọa độ GPS */}
        <div className="space-y-2">
          <label className="block text-xs font-extrabold text-doraemon-ink">
            {STRINGS.addModal.addressLabel}
          </label>
          <div className="relative">
            <MapPin className="w-4 h-4 text-doraemon-blue absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={address}
              onChange={(e) => handleAddressChange(e.target.value)}
              placeholder={STRINGS.addModal.addressPlaceholder}
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-white border border-doraemon-border focus:border-doraemon-blue focus:outline-none text-xs font-semibold"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <BaseButton
              type="button"
              variant="outline"
              size="sm"
              disabled={!address.trim() || isGeocoding}
              onClick={() => void handleGeocode()}
              leftIcon={
                isGeocoding ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Search className="w-3.5 h-3.5" />
                )
              }
            >
              {STRINGS.addModal.geocodeBtn}
            </BaseButton>
            <BaseButton
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleUseCurrentGps()}
              leftIcon={<Crosshair className="w-3.5 h-3.5 text-doraemon-blue" />}
            >
              {STRINGS.addModal.useGpsBtn}
            </BaseButton>
          </div>

          {lat !== null && lng !== null && (
            <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-doraemon-green-soft text-doraemon-green text-[11px] font-extrabold">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {STRINGS.addModal.coordsReadyPrefix}: {lat.toFixed(4)}, {lng.toFixed(4)}
              </span>
              <button
                type="button"
                onClick={() => {
                  setLat(null);
                  setLng(null);
                }}
                aria-label={STRINGS.addModal.coordsCleared}
                className="text-doraemon-muted hover:text-doraemon-red"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {geoSuggestions.length > 0 && (
            <div className="rounded-xl bg-white border border-doraemon-border divide-y divide-doraemon-border overflow-hidden">
              {geoSuggestions.map((place, idx) => (
                <button
                  key={`${place.lat}-${place.lng}-${idx}`}
                  type="button"
                  onClick={() => {
                    setAddress(place.displayName);
                    setLat(place.lat);
                    setLng(place.lng);
                    setGeoSuggestions([]);
                  }}
                  className="w-full text-left px-3 py-2 text-xs font-semibold hover:bg-doraemon-blue-soft transition-colors"
                >
                  {place.displayName}
                </button>
              ))}
            </div>
          )}

          {showMapPreview && address.trim() && (
            <div className="rounded-2xl overflow-hidden border border-doraemon-border bg-doraemon-blue-soft">
              <iframe
                key={`${address.trim()}-${lat ?? ''}-${lng ?? ''}`}
                title={STRINGS.addModal.googleMapsPreviewTitle}
                src={`https://maps.google.com/maps?q=${encodeURIComponent(
                  /^https?:\/\//i.test(address.trim()) && lat !== null && lng !== null
                    ? `${lat},${lng}`
                    : address.trim()
                )}&hl=vi&z=16&output=embed`}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="w-full h-44 border-0"
              />
              <div className="px-3 py-2 bg-white flex items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-doraemon-muted truncate">{address.trim()}</span>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                    /^https?:\/\//i.test(address.trim()) && lat !== null && lng !== null
                      ? `${lat},${lng}`
                      : address.trim()
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-extrabold text-doraemon-blue shrink-0"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>{STRINGS.addModal.openGoogleMapsBtn}</span>
                </a>
              </div>
            </div>
          )}

          {geoError && <p className="text-[11px] font-bold text-doraemon-dorayaki">{geoError}</p>}
        </div>

        {/* Danh sách món ăn hoặc trò chơi / hoạt động */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-extrabold text-doraemon-ink">
              {isHangout ? STRINGS.addModal.activitiesLabel : STRINGS.addModal.dishesLabel}
            </label>
            <button
              type="button"
              onClick={handleAddDishRow}
              className="inline-flex items-center gap-1 text-xs font-extrabold text-doraemon-blue"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isHangout ? STRINGS.addModal.addActivityBtn : STRINGS.addModal.addDishBtn}</span>
            </button>
          </div>

          {dishes.map((dish) => (
            <div
              key={dish.id}
              className="p-2.5 rounded-2xl bg-white border border-doraemon-border space-y-2"
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  value={dish.name}
                  onChange={(e) => handleUpdateDishRow(dish.id, { name: e.target.value })}
                  placeholder={
                    isHangout
                      ? STRINGS.addModal.activityNamePlaceholder
                      : STRINGS.addModal.dishNamePlaceholder
                  }
                  className="flex-1 h-9 px-2.5 rounded-xl bg-doraemon-cream border border-doraemon-border text-xs font-bold focus:outline-none focus:border-doraemon-blue"
                />
                <input
                  type="number"
                  inputMode="numeric"
                  value={dish.priceText}
                  onChange={(e) => handleUpdateDishRow(dish.id, { priceText: e.target.value })}
                  placeholder={STRINGS.addModal.dishPricePlaceholder}
                  className="w-24 h-9 px-2.5 rounded-xl bg-doraemon-cream border border-doraemon-border text-xs font-bold focus:outline-none focus:border-doraemon-blue"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveDishRow(dish.id)}
                  className="w-9 h-9 rounded-xl bg-red-50 text-doraemon-red flex items-center justify-center shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <input
                type="text"
                value={dish.note}
                onChange={(e) => handleUpdateDishRow(dish.id, { note: e.target.value })}
                placeholder={STRINGS.addModal.dishNotePlaceholder}
                className="w-full h-8 px-2.5 rounded-xl bg-doraemon-cream border border-doraemon-border text-[11px] font-semibold focus:outline-none focus:border-doraemon-blue"
              />
            </div>
          ))}
        </div>

        {/* Tags */}
        <div>
          <label className="block text-xs font-extrabold text-doraemon-ink mb-1">
            {STRINGS.addModal.tagsLabel}
          </label>
          <input
            type="text"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
            placeholder={STRINGS.addModal.tagsPlaceholder}
            className="w-full h-10 px-3.5 rounded-xl bg-white border border-doraemon-border focus:border-doraemon-blue focus:outline-none text-xs font-semibold"
          />
        </div>

        {formError && (
          <p className="text-xs font-bold text-doraemon-red bg-red-50 border border-red-200 rounded-xl px-3 py-2">
            {formError}
          </p>
        )}

        <BaseButton
          type="submit"
          variant={isHangout ? 'pink' : 'primary'}
          size="lg"
          fullWidth
          disabled={isSaving}
        >
          {initialSpot ? STRINGS.addModal.saveEditBtn : STRINGS.addModal.saveCreateBtn}
        </BaseButton>
      </form>
    </BaseModal>
  );
};

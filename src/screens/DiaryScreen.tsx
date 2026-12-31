import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  Cloud,
  Download,
  LogOut,
  RefreshCw,
  Send,
  Share2,
  Upload,
} from 'lucide-react';
import { BaseButton, BaseCard, BaseScreenLayout, DorayakiRating } from '@/base';
import { useSession } from '@/context/SessionContext';
import { useSpots } from '@/context/SpotsContext';
import {
  disablePushNotifications,
  enablePushNotifications,
  getPushState,
  PushState,
  sendTestPush,
} from '@/services/pushClient';
import { getSpotDomain, Spot, SpotCategory } from '@/types/models';
import { getCategoryMeta } from '@/values/categories';
import { STRINGS } from '@/values/strings';
import { AVATAR_ASSETS, DORAEMON_ASSETS } from '@/values/theme';

interface DiaryScreenProps {
  onOpenDetail: (spot: Spot) => void;
}

// 06 · Màn hình Nhật ký Nobita (Thống kê 2 người, đồng bộ Cloudflare D1 & Backup/Restore JSON)
export const DiaryScreen: React.FC<DiaryScreenProps> = ({ onOpenDetail }) => {
  const { session, clearSession } = useSession();
  const { spots, isSyncing, pendingCount, refreshNow, importBackup } = useSpots();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [backupFeedback, setBackupFeedback] = useState('');
  const [pushState, setPushState] = useState<PushState>('unsubscribed');
  const [pushBusy, setPushBusy] = useState(false);
  const [pushFeedback, setPushFeedback] = useState('');

  useEffect(() => {
    void getPushState().then(setPushState);
  }, []);

  const handleTogglePush = async () => {
    setPushBusy(true);
    setPushFeedback('');
    try {
      if (pushState === 'subscribed') {
        const next = await disablePushNotifications();
        setPushState(next);
      } else {
        const next = await enablePushNotifications(session?.displayName || 'ToanvMy');
        setPushState(next);
      }
    } catch {
      setPushFeedback(STRINGS.diary.pushErrorMsg);
    } finally {
      setPushBusy(false);
    }
  };

  const handleTestPush = async () => {
    setPushBusy(true);
    setPushFeedback('');
    try {
      const res = await sendTestPush(session?.displayName || 'ToanvMy');
      setPushFeedback(
        `${STRINGS.diary.pushTestSentPrefix} ${res.sent} ${STRINGS.diary.pushTestSentSuffix}`
      );
    } catch {
      setPushFeedback(STRINGS.diary.pushErrorMsg);
    } finally {
      setPushBusy(false);
    }
  };

  const stats = useMemo(() => {
    const foodCount = spots.filter((s) => getSpotDomain(s) === 'food').length;
    const hangoutCount = spots.filter((s) => getSpotDomain(s) === 'hangout').length;
    const visited = spots.filter((s) => s.status === 'visited');
    const totalDishes = spots.reduce((sum, s) => sum + s.dishes.length, 0);

    const rated = spots.filter((s) => s.overallRating > 0);
    const avgRating =
      rated.length > 0
        ? rated.reduce((sum, s) => sum + s.overallRating, 0) / rated.length
        : 0;

    // Tìm nhóm xuất hiện nhiều nhất của 2 bạn
    const counts = new Map<SpotCategory, number>();
    for (const spot of spots) {
      counts.set(spot.category, (counts.get(spot.category) ?? 0) + 1);
    }
    let topCategory: SpotCategory | null = null;
    let maxCount = 0;
    counts.forEach((count, cat) => {
      if (count > maxCount) {
        maxCount = count;
        topCategory = cat;
      }
    });

    const recentVisited = [...visited]
      .sort((a, b) => (b.lastEatenAt ?? b.updatedAt) - (a.lastEatenAt ?? a.updatedAt))
      .slice(0, 5);

    return {
      foodCount,
      hangoutCount,
      visitedCount: visited.length,
      totalDishes,
      avgRating,
      topCategory,
      recentVisited,
    };
  }, [spots]);

  const handleExportJson = () => {
    const payload = {
      app: 'ToanvMy',
      exportedAt: new Date().toISOString(),
      spots,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `toanvmy-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setBackupFeedback('');

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { spots?: unknown } | Spot[];
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.spots)
        ? (parsed.spots as Spot[])
        : null;

      if (!list) {
        setBackupFeedback(STRINGS.diary.importError);
        return;
      }

      const validSpots = list.filter(
        (item): item is Spot =>
          Boolean(item && typeof item.id === 'string' && typeof item.name === 'string')
      );

      await importBackup(validSpots);
      setBackupFeedback(
        `${STRINGS.diary.importSuccessPrefix} ${validSpots.length} ${STRINGS.diary.importSuccessSuffix}`
      );
    } catch {
      setBackupFeedback(STRINGS.diary.importError);
    } finally {
      event.target.value = '';
    }
  };

  const headerNode = (
    <div className="flex items-center gap-2.5 py-1">
      <img
        src={DORAEMON_ASSETS.nobitaDiary}
        alt={STRINGS.diary.title}
        className="w-10 h-10 object-contain"
      />
      <div>
        <h1 className="text-lg font-black text-doraemon-ink leading-tight">
          {STRINGS.diary.title}
        </h1>
        <p className="text-xs font-bold text-doraemon-muted">{STRINGS.diary.subtitle}</p>
      </div>
    </div>
  );

  return (
    <BaseScreenLayout header={headerNode}>
      <div className="space-y-4 mt-1">
        {/* 4 thẻ số liệu thống kê chuẩn 60-30-10 (nền trắng tinh, số nhấn màu) */}
        <div className="grid grid-cols-2 gap-2.5">
          <BaseCard padding="sm" className="text-center">
            <p className="text-2xl font-black text-doraemon-blue">{stats.foodCount}</p>
            <p className="text-xs font-bold text-doraemon-muted">{STRINGS.diary.statTotalSpots}</p>
          </BaseCard>
          <BaseCard padding="sm" className="text-center">
            <p className="text-2xl font-black text-doraemon-pink">{stats.hangoutCount}</p>
            <p className="text-xs font-bold text-doraemon-muted">{STRINGS.diary.statHangouts}</p>
          </BaseCard>
          <BaseCard padding="sm" className="text-center">
            <p className="text-2xl font-black text-doraemon-green">{stats.visitedCount}</p>
            <p className="text-xs font-bold text-doraemon-muted">{STRINGS.diary.statVisited}</p>
          </BaseCard>
          <BaseCard padding="sm" className="text-center">
            <p className="text-2xl font-black text-doraemon-dorayaki">{stats.totalDishes}</p>
            <p className="text-xs font-bold text-doraemon-muted">{STRINGS.diary.statDishes}</p>
          </BaseCard>
        </div>

        {/* Điểm Dorayaki trung bình & Gu ẩm thực số 1 */}
        <BaseCard className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-doraemon-ink">
              {STRINGS.diary.avgRatingTitle}
            </span>
            <DorayakiRating value={stats.avgRating} size="sm" showNumeric />
          </div>

          {stats.topCategory && (
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-doraemon-border/70">
              <span className="text-xs font-extrabold text-doraemon-ink">
                {STRINGS.diary.topCategoryTitle}
              </span>
              <span className="px-3 py-1 rounded-full bg-doraemon-blue-soft text-doraemon-blue text-xs font-black">
                {getCategoryMeta(stats.topCategory).label}
              </span>
            </div>
          )}
        </BaseCard>

        {/* Lịch sử check-in Đã ăn gần đây */}
        <BaseCard className="space-y-2.5">
          <h2 className="text-sm font-black text-doraemon-ink">
            {STRINGS.diary.recentCheckinsTitle}
          </h2>
          {stats.recentVisited.length === 0 ? (
            <p className="text-xs text-doraemon-muted">{STRINGS.diary.noCheckinsYet}</p>
          ) : (
            <div className="divide-y divide-doraemon-border/60">
              {stats.recentVisited.map((spot) => (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => onOpenDetail(spot)}
                  className="w-full py-2 flex items-center justify-between gap-2 text-left hover:bg-doraemon-blue-soft/40 rounded-xl px-1 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-doraemon-ink truncate">{spot.name}</p>
                    <p className="text-[11px] text-doraemon-muted">
                      {new Date(spot.lastEatenAt ?? spot.updatedAt).toLocaleDateString('vi-VN')}
                    </p>
                  </div>
                  <DorayakiRating value={spot.overallRating} size="sm" />
                </button>
              ))}
            </div>
          )}
        </BaseCard>

        {/* Đồng bộ Cloudflare D1 & Thông tin thành viên */}
        <BaseCard className="space-y-3">
          <div className="flex items-center gap-2">
            <Cloud className="w-4 h-4 text-doraemon-blue" />
            <h2 className="text-sm font-black text-doraemon-ink">
              {STRINGS.diary.syncSectionTitle}
            </h2>
          </div>

          {session && (
            <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-doraemon-cream border border-doraemon-border">
              <img
                src={AVATAR_ASSETS[session.avatar]}
                alt={session.displayName}
                className="w-10 h-10 object-contain"
              />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-extrabold text-doraemon-ink truncate">
                  {STRINGS.diary.memberLabel}: {session.displayName}
                </p>
                <p className="text-[11px] font-bold text-doraemon-muted">
                  {pendingCount > 0
                    ? `${STRINGS.diary.syncStatusPendingPrefix} ${pendingCount} ${STRINGS.diary.syncStatusPendingSuffix}`
                    : STRINGS.diary.syncStatusSynced}
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <BaseButton
              variant="primary"
              size="sm"
              fullWidth
              disabled={isSyncing}
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />}
              onClick={() => void refreshNow()}
            >
              {isSyncing ? STRINGS.diary.syncingBtn : STRINGS.diary.syncNowBtn}
            </BaseButton>
            <BaseButton
              variant="outline"
              size="sm"
              fullWidth
              leftIcon={<LogOut className="w-3.5 h-3.5" />}
              onClick={clearSession}
            >
              {STRINGS.common.changeProfile}
            </BaseButton>
          </div>
        </BaseCard>

        {/* Thông báo đẩy miễn phí chuẩn 60-30-10 trắng tinh gọn */}
        <BaseCard className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-doraemon-blue-soft flex items-center justify-center shrink-0">
                <Bell className="w-4 h-4 text-doraemon-blue" />
              </div>
              <h2 className="text-sm font-black text-doraemon-ink">
                {STRINGS.diary.pushSectionTitle}
              </h2>
            </div>
            {pushState === 'subscribed' && (
              <span className="px-2.5 py-0.5 rounded-full bg-doraemon-green-soft text-doraemon-green text-[10px] font-extrabold">
                {STRINGS.diary.pushActiveBadge}
              </span>
            )}
          </div>

          <p className="text-xs text-doraemon-muted leading-relaxed">
            {pushState === 'subscribed'
              ? STRINGS.diary.pushEnabledDesc
              : pushState === 'denied'
              ? STRINGS.diary.pushDeniedDesc
              : pushState === 'unsupported'
              ? STRINGS.diary.pushUnsupportedDesc
              : STRINGS.diary.pushDisabledDesc}
          </p>

          {pushState !== 'unsupported' && (
            <div className="grid grid-cols-2 gap-2.5">
              <BaseButton
                type="button"
                variant={pushState === 'subscribed' ? 'outline' : 'primary'}
                size="sm"
                fullWidth
                disabled={pushBusy || pushState === 'denied'}
                leftIcon={
                  pushState === 'subscribed' ? (
                    <BellOff className="w-3.5 h-3.5" />
                  ) : (
                    <Bell className="w-3.5 h-3.5" />
                  )
                }
                onClick={() => void handleTogglePush()}
              >
                {pushState === 'subscribed'
                  ? STRINGS.diary.pushDisableBtn
                  : STRINGS.diary.pushEnableBtn}
              </BaseButton>

              <BaseButton
                type="button"
                variant="primary"
                size="sm"
                fullWidth
                disabled={pushBusy || pushState !== 'subscribed'}
                leftIcon={<Send className="w-3.5 h-3.5" />}
                onClick={() => void handleTestPush()}
              >
                {STRINGS.diary.pushTestBtn}
              </BaseButton>
            </div>
          )}

          {pushFeedback && (
            <p className="text-xs font-bold text-doraemon-blue">{pushFeedback}</p>
          )}
        </BaseCard>

        {/* Hướng dẫn chia sẻ trực tiếp từ TikTok & Threads */}
        <BaseCard className="space-y-2">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-doraemon-blue" />
            <h2 className="text-sm font-black text-doraemon-ink">
              {STRINGS.diary.shareGuideTitle}
            </h2>
          </div>
          <p className="text-xs text-doraemon-muted leading-relaxed">
            {STRINGS.diary.shareGuideAndroid}
          </p>
          <p className="text-xs text-doraemon-muted leading-relaxed pt-1 border-t border-doraemon-border/70">
            {STRINGS.diary.shareGuideIos}
          </p>
        </BaseCard>

        {/* Sao lưu & Khôi phục JSON */}
        <BaseCard className="space-y-3">
          <h2 className="text-sm font-black text-doraemon-ink">
            {STRINGS.diary.backupSectionTitle}
          </h2>
          <div className="grid grid-cols-2 gap-2.5">
            <BaseButton
              variant="yellow"
              size="sm"
              fullWidth
              leftIcon={<Download className="w-3.5 h-3.5" />}
              onClick={handleExportJson}
            >
              {STRINGS.diary.exportJsonBtn}
            </BaseButton>
            <BaseButton
              variant="outline"
              size="sm"
              fullWidth
              leftIcon={<Upload className="w-3.5 h-3.5" />}
              onClick={() => fileInputRef.current?.click()}
            >
              {STRINGS.diary.importJsonBtn}
            </BaseButton>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={(e) => void handleImportJson(e)}
              className="hidden"
            />
          </div>
          {backupFeedback && (
            <p className="text-xs font-bold text-doraemon-blue">{backupFeedback}</p>
          )}
        </BaseCard>
      </div>
    </BaseScreenLayout>
  );
};

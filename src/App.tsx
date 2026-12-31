import React, { useState } from 'react';
import { LogOut } from 'lucide-react';
import {
  BaseButton,
  BaseCard,
  BaseChip,
  BaseModal,
  BaseScreenLayout,
  BottomTabBar,
  DorayakiRating,
  TikTokBadge,
} from '@/base';
import { SessionProvider, useSession } from '@/context/SessionContext';
import { RoomGateScreen } from '@/screens/RoomGateScreen';
import { FoodCategory, TabKey } from '@/types/models';
import { FOOD_CATEGORIES } from '@/values/categories';
import { STRINGS } from '@/values/strings';
import { AVATAR_ASSETS, DORAEMON_ASSETS } from '@/values/theme';

// Nội dung chính sau khi người dùng đã nhập mã phòng & tên hiển thị
const MainShell: React.FC = () => {
  const { session, clearSession } = useSession();
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<FoodCategory | 'all'>('all');
  const [demoRating, setDemoRating] = useState(5);

  if (!session) {
    return <RoomGateScreen />;
  }

  const headerNode = (
    <div className="flex items-center justify-between py-1">
      <div className="flex items-center gap-2.5">
        <div className="w-11 h-11 rounded-2xl bg-doraemon-blue-soft border-2 border-white shadow-sm flex items-center justify-center overflow-hidden">
          <img
            src={AVATAR_ASSETS[session.avatar]}
            alt={session.displayName}
            className="w-9 h-9 object-contain"
          />
        </div>
        <div>
          <h1 className="text-lg font-black leading-tight text-doraemon-ink">
            {STRINGS.app.name}
          </h1>
          <p className="text-xs font-bold text-doraemon-muted">
            {STRINGS.app.greetingPrefix}, {session.displayName}
          </p>
        </div>
      </div>

      <span className="px-3 py-1 rounded-full bg-doraemon-blue-soft text-doraemon-blue text-xs font-extrabold">
        0 {STRINGS.app.spotCountSuffix}
      </span>
    </div>
  );

  return (
    <>
      <BaseScreenLayout header={headerNode}>
        {activeTab === 'home' && (
          <div className="space-y-4 mt-2">
            {/* Thanh chip lọc nhóm món xem trước hệ thống BaseChip */}
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              <BaseChip
                active={selectedCategory === 'all'}
                onClick={() => setSelectedCategory('all')}
              >
                {STRINGS.categories.all}
              </BaseChip>
              {FOOD_CATEGORIES.map((category) => (
                <BaseChip
                  key={category.id}
                  active={selectedCategory === category.id}
                  onClick={() => setSelectedCategory(category.id)}
                >
                  {category.label}
                </BaseChip>
              ))}
            </div>

            <BaseCard tone="blue">
              <div className="flex items-center gap-3">
                <img
                  src={DORAEMON_ASSETS.pocket4d}
                  alt={STRINGS.tabs.home}
                  className="w-14 h-14 object-contain shrink-0"
                />
                <div>
                  <h2 className="text-base font-extrabold text-doraemon-ink">
                    {STRINGS.placeholders.homeTitle}
                  </h2>
                  <p className="text-xs text-doraemon-muted mt-0.5 leading-relaxed">
                    {STRINGS.placeholders.homeDesc}
                  </p>
                </div>
              </div>
            </BaseCard>

            {/* Thẻ demo kiểm chứng BaseCard, TikTokBadge và DorayakiRating */}
            <BaseCard>
              <div className="flex gap-3">
                <img
                  src={DORAEMON_ASSETS.food.noodle}
                  alt={STRINGS.placeholders.demoCardTitle}
                  className="w-20 h-20 rounded-2xl object-cover shrink-0 border border-doraemon-border"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-doraemon-ink truncate">
                      {STRINGS.placeholders.demoCardTitle}
                    </h3>
                    <TikTokBadge compact />
                  </div>
                  <p className="text-xs text-doraemon-muted mt-0.5">
                    {STRINGS.placeholders.demoCardSubtitle}
                  </p>
                  <div className="mt-2">
                    <DorayakiRating
                      value={demoRating}
                      interactive
                      size="sm"
                      showNumeric
                      onChange={setDemoRating}
                    />
                  </div>
                </div>
              </div>
            </BaseCard>
          </div>
        )}

        {activeTab === 'random' && (
          <BaseCard tone="pink" className="mt-3 text-center">
            <img
              src={DORAEMON_ASSETS.anywhereDoor}
              alt={STRINGS.tabs.random}
              className="w-24 h-24 object-contain mx-auto mb-2"
            />
            <h2 className="text-lg font-extrabold text-doraemon-ink">
              {STRINGS.placeholders.randomTitle}
            </h2>
            <p className="text-xs text-doraemon-muted mt-1 leading-relaxed">
              {STRINGS.placeholders.randomDesc}
            </p>
          </BaseCard>
        )}

        {activeTab === 'map' && (
          <BaseCard tone="green" className="mt-3 text-center">
            <img
              src={DORAEMON_ASSETS.takeCopter}
              alt={STRINGS.tabs.map}
              className="w-24 h-24 object-contain mx-auto mb-2"
            />
            <h2 className="text-lg font-extrabold text-doraemon-ink">
              {STRINGS.placeholders.mapTitle}
            </h2>
            <p className="text-xs text-doraemon-muted mt-1 leading-relaxed">
              {STRINGS.placeholders.mapDesc}
            </p>
          </BaseCard>
        )}

        {activeTab === 'diary' && (
          <div className="space-y-4 mt-3">
            <BaseCard tone="yellow">
              <div className="flex items-center gap-3">
                <img
                  src={DORAEMON_ASSETS.nobitaDiary}
                  alt={STRINGS.tabs.diary}
                  className="w-16 h-16 object-contain shrink-0"
                />
                <div>
                  <h2 className="text-base font-extrabold text-doraemon-ink">
                    {STRINGS.placeholders.diaryTitle}
                  </h2>
                  <p className="text-xs text-doraemon-muted mt-0.5 leading-relaxed">
                    {STRINGS.placeholders.diaryDesc}
                  </p>
                </div>
              </div>
            </BaseCard>

            <BaseCard className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="font-bold text-doraemon-muted">
                  {STRINGS.placeholders.demoMemberLabel}
                </span>
                <span className="font-extrabold text-doraemon-ink">{session.displayName}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="font-bold text-doraemon-muted">
                  {STRINGS.placeholders.demoRoomInfoLabel}
                </span>
                <span className="font-extrabold text-doraemon-blue">••••••</span>
              </div>
              <BaseButton
                variant="outline"
                fullWidth
                leftIcon={<LogOut className="w-4 h-4" />}
                onClick={clearSession}
              >
                {STRINGS.common.logoutRoom}
              </BaseButton>
            </BaseCard>
          </div>
        )}
      </BaseScreenLayout>

      <BottomTabBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onPressAdd={() => setIsAddModalOpen(true)}
      />

      <BaseModal
        open={isAddModalOpen}
        title={STRINGS.placeholders.addModalTitle}
        onClose={() => setIsAddModalOpen(false)}
      >
        <div className="text-center space-y-3 py-2">
          <img
            src={DORAEMON_ASSETS.pocket4d}
            alt={STRINGS.placeholders.addModalTitle}
            className="w-20 h-20 object-contain mx-auto"
          />
          <p className="text-sm text-doraemon-muted leading-relaxed">
            {STRINGS.placeholders.addModalDesc}
          </p>
          <BaseButton fullWidth onClick={() => setIsAddModalOpen(false)}>
            {STRINGS.common.close}
          </BaseButton>
        </div>
      </BaseModal>
    </>
  );
};

export const App: React.FC = () => {
  return (
    <SessionProvider>
      <MainShell />
    </SessionProvider>
  );
};

export default App;

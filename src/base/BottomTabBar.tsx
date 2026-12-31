import React from 'react';
import { Plus } from 'lucide-react';
import { TabKey } from '@/types/models';
import { DORAEMON_ASSETS } from '@/values/theme';
import { STRINGS } from '@/values/strings';

interface BottomTabBarProps {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  onPressAdd: () => void;
}

interface TabItemConfig {
  key: TabKey;
  label: string;
  icon: string;
}

const LEFT_TABS: TabItemConfig[] = [
  { key: 'home', label: STRINGS.tabs.home, icon: DORAEMON_ASSETS.pocket4d },
  { key: 'random', label: STRINGS.tabs.random, icon: DORAEMON_ASSETS.anywhereDoor },
];

const RIGHT_TABS: TabItemConfig[] = [
  { key: 'map', label: STRINGS.tabs.map, icon: DORAEMON_ASSETS.takeCopter },
  { key: 'diary', label: STRINGS.tabs.diary, icon: DORAEMON_ASSETS.nobitaDiary },
];

// Thanh điều hướng 4 tab bảo bối Doraemon kèm nút (+) tròn nổi ở giữa
export const BottomTabBar: React.FC<BottomTabBarProps> = ({
  activeTab,
  onSelectTab,
  onPressAdd,
}) => {
  const renderTab = (tab: TabItemConfig) => {
    const isActive = activeTab === tab.key;
    return (
      <button
        key={tab.key}
        type="button"
        onClick={() => onSelectTab(tab.key)}
        className="flex flex-col items-center justify-center gap-0.5 flex-1 py-1.5 transition-transform active:scale-95"
      >
        <div
          className={`w-9 h-9 rounded-2xl flex items-center justify-center transition-all ${
            isActive ? 'bg-doraemon-blue-soft scale-105' : 'bg-transparent opacity-70'
          }`}
        >
          <img src={tab.icon} alt={tab.label} className="w-7 h-7 object-contain" />
        </div>
        <span
          className={`text-[11px] font-extrabold leading-tight ${
            isActive ? 'text-doraemon-blue' : 'text-doraemon-muted'
          }`}
        >
          {tab.label}
        </span>
      </button>
    );
  };

  return (
    <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] z-30 bg-white/95 backdrop-blur-md border-t border-doraemon-border px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-1 shadow-[0_-6px_24px_rgba(29,53,87,0.06)]">
      <div className="flex items-center justify-between relative">
        <div className="flex flex-1">{LEFT_TABS.map(renderTab)}</div>

        {/* Nút (+) tròn nổi giữa thanh tab để mở nhanh modal thêm quán từ TikTok */}
        <button
          type="button"
          onClick={onPressAdd}
          aria-label={STRINGS.tabs.addAriaLabel}
          className="-mt-7 mx-2 w-14 h-14 rounded-full bg-doraemon-blue text-white flex items-center justify-center border-4 border-white shadow-comic-blue active:translate-y-0.5 transition-transform"
        >
          <Plus className="w-7 h-7 stroke-[2.8]" />
        </button>

        <div className="flex flex-1">{RIGHT_TABS.map(renderTab)}</div>
      </div>
    </nav>
  );
};

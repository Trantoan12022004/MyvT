import React, { useState } from 'react';
import { Sparkles, User } from 'lucide-react';
import { BaseButton, BaseCard, BaseScreenLayout } from '@/base';
import { useSession } from '@/context/SessionContext';
import { AvatarKey } from '@/types/models';
import { STRINGS } from '@/values/strings';
import { AVATAR_ASSETS, DORAEMON_ASSETS } from '@/values/theme';

const AVATAR_OPTIONS: Array<{ key: 'toan' | 'my'; label: string; accent: 'blue' | 'pink' }> = [
  { key: 'toan', label: STRINGS.gate.avatars.toan, accent: 'blue' },
  { key: 'my', label: STRINGS.gate.avatars.my, accent: 'pink' },
];

// Màn hình nhập tên hiển thị & chọn biểu tượng đại diện Toàn / My
export const RoomGateScreen: React.FC = () => {
  const { saveSession } = useSession();
  const [displayName, setDisplayName] = useState('');
  const [avatar, setAvatar] = useState<AvatarKey>('toan');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSelectAvatar = (key: 'toan' | 'my', defaultLabel: string) => {
    setAvatar(key);
    // Tự gợi ý tên nếu ô nhập đang trống hoặc đang giữ tên mặc định của người kia
    const trimmed = displayName.trim();
    if (!trimmed || trimmed === STRINGS.gate.avatars.toan || trimmed === STRINGS.gate.avatars.my) {
      setDisplayName(defaultLabel);
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedName = displayName.trim();

    if (!trimmedName) {
      setErrorMsg(STRINGS.gate.errorNameEmpty);
      return;
    }

    setErrorMsg('');
    saveSession({
      displayName: trimmedName,
      avatar,
    });
  };

  return (
    <BaseScreenLayout hasBottomTab={false} className="flex flex-col justify-center py-6">
      <div className="flex flex-col items-center text-center mb-6">
        <div className="w-28 h-28 rounded-[28px] overflow-hidden border-4 border-white shadow-comic-blue mb-3.5">
          <img
            src={DORAEMON_ASSETS.pwaIcon}
            alt={STRINGS.app.name}
            className="w-full h-full object-cover"
          />
        </div>
        <h1 className="text-2xl font-black text-doraemon-ink tracking-tight">
          {STRINGS.gate.title}
        </h1>
        <p className="mt-1.5 text-sm text-doraemon-muted max-w-[300px] leading-relaxed">
          {STRINGS.gate.subtitle}
        </p>
      </div>

      <BaseCard padding="lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Chọn 1 trong 2 huy hiệu đại diện riêng của Toàn & My */}
          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wide text-doraemon-ink mb-2">
              {STRINGS.gate.avatarLabel}
            </label>
            <div className="grid grid-cols-2 gap-3">
              {AVATAR_OPTIONS.map((item) => {
                const isSelected = avatar === item.key;
                const activeClass =
                  item.accent === 'pink'
                    ? 'bg-doraemon-pink-soft border-doraemon-pink shadow-sm'
                    : 'bg-doraemon-blue-soft border-doraemon-blue shadow-sm';
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleSelectAvatar(item.key, item.label)}
                    className={`flex flex-col items-center gap-2 p-3.5 rounded-2xl border-2 transition-all active:scale-95 ${
                      isSelected ? activeClass : 'bg-doraemon-cream border-doraemon-border'
                    }`}
                  >
                    <img
                      src={AVATAR_ASSETS[item.key]}
                      alt={item.label}
                      className="w-20 h-20 object-contain drop-shadow-sm"
                    />
                    <span
                      className={`text-sm font-black ${
                        isSelected
                          ? item.accent === 'pink'
                            ? 'text-doraemon-pink'
                            : 'text-doraemon-blue-dark'
                          : 'text-doraemon-ink'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Ô tự gõ tên hiển thị */}
          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wide text-doraemon-ink mb-1.5">
              {STRINGS.gate.displayNameLabel}
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-doraemon-blue absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={STRINGS.gate.displayNamePlaceholder}
                maxLength={24}
                className="w-full h-11 pl-10 pr-4 rounded-2xl bg-doraemon-cream border-2 border-doraemon-border focus:border-doraemon-blue focus:outline-none text-sm font-bold text-doraemon-ink"
              />
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs font-bold text-doraemon-red bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {errorMsg}
            </p>
          )}

          <BaseButton
            type="submit"
            variant={avatar === 'my' ? 'pink' : 'primary'}
            size="lg"
            fullWidth
            leftIcon={<Sparkles className="w-4 h-4" />}
          >
            {STRINGS.gate.submitButton}
          </BaseButton>
        </form>
      </BaseCard>
    </BaseScreenLayout>
  );
};

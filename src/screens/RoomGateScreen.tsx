import React, { useState } from 'react';
import { Sparkles, User } from 'lucide-react';
import { BaseButton, BaseCard, BaseScreenLayout } from '@/base';
import { AvatarKey } from '@/types/models';
import { AVATAR_ASSETS, DORAEMON_ASSETS } from '@/values/theme';
import { STRINGS } from '@/values/strings';
import { useSession } from '@/context/SessionContext';

const AVATAR_OPTIONS: { key: AvatarKey; label: string }[] = [
  { key: 'doraemon', label: STRINGS.gate.avatars.doraemon },
  { key: 'bell', label: STRINGS.gate.avatars.bell },
  { key: 'dorayaki', label: STRINGS.gate.avatars.dorayaki },
];

// Màn hình nhập tên hiển thị lần đầu (đã bỏ bước nhập mã phòng cho 2 người dùng tiện nhất)
export const RoomGateScreen: React.FC = () => {
  const { saveSession } = useSession();
  const [displayName, setDisplayName] = useState('');
  const [avatar, setAvatar] = useState<AvatarKey>('doraemon');
  const [errorMsg, setErrorMsg] = useState('');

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
        <div className="w-24 h-24 rounded-full bg-doraemon-blue-soft border-4 border-white shadow-card flex items-center justify-center mb-3 p-2">
          <img
            src={DORAEMON_ASSETS.mascot}
            alt={STRINGS.app.name}
            className="w-full h-full object-contain"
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
          {/* Ô tự gõ tên hiển thị */}
          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wide text-doraemon-ink mb-1.5">
              {STRINGS.gate.displayNameLabel}
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-doraemon-pink absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={STRINGS.gate.displayNamePlaceholder}
                maxLength={24}
                autoFocus
                className="w-full h-11 pl-10 pr-4 rounded-2xl bg-doraemon-cream border-2 border-doraemon-border focus:border-doraemon-blue focus:outline-none text-sm font-bold text-doraemon-ink"
              />
            </div>
          </div>

          {/* Chọn biểu tượng đại diện đã tách nền */}
          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wide text-doraemon-ink mb-2">
              {STRINGS.gate.avatarLabel}
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {AVATAR_OPTIONS.map((item) => {
                const isSelected = avatar === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setAvatar(item.key)}
                    className={`flex flex-col items-center gap-1.5 p-2.5 rounded-2xl border-2 transition-all active:scale-95 ${
                      isSelected
                        ? 'bg-doraemon-blue-soft border-doraemon-blue shadow-sm'
                        : 'bg-doraemon-cream border-doraemon-border'
                    }`}
                  >
                    <img
                      src={AVATAR_ASSETS[item.key]}
                      alt={item.label}
                      className="w-12 h-12 object-contain"
                    />
                    <span className="text-xs font-extrabold text-doraemon-ink">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs font-bold text-doraemon-red bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {errorMsg}
            </p>
          )}

          <BaseButton
            type="submit"
            variant="primary"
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

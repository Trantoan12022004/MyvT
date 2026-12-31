import React from 'react';
import { STRINGS } from '@/values/strings';
import { DORAEMON_ASSETS } from '@/values/theme';

interface ToanvMyLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

// Logo chính thức ToanvMy (App Icon Mẫu 1 + Wordmark chuẩn 60-30-10)
export const ToanvMyLogo: React.FC<ToanvMyLogoProps> = ({
  size = 'md',
  showTagline = false,
}) => {
  const iconDim =
    size === 'lg'
      ? 'w-16 h-16 rounded-[20px]'
      : size === 'sm'
      ? 'w-8 h-8 rounded-xl'
      : 'w-10 h-10 rounded-xl';
  const textClass = size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-base' : 'text-lg';

  return (
    <div className="inline-flex items-center gap-2.5">
      <img
        src={DORAEMON_ASSETS.pwaIcon}
        alt={STRINGS.app.name}
        className={`${iconDim} object-cover shadow-card border-2 border-white shrink-0`}
      />
      <div className="leading-none">
        <span className={`${textClass} font-black tracking-tight`}>
          <span className="text-doraemon-ink">Toan</span>
          <span className="text-doraemon-pink">v</span>
          <span className="text-doraemon-blue">My</span>
        </span>
        {showTagline && (
          <p className="text-[11px] font-bold text-doraemon-muted mt-1">{STRINGS.app.tagline}</p>
        )}
      </div>
    </div>
  );
};

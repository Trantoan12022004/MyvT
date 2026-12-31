import React from 'react';
import { Music2 } from 'lucide-react';
import { STRINGS } from '@/values/strings';

interface TikTokBadgeProps {
  label?: string;
  compact?: boolean;
  className?: string;
}

// Pill badge nguồn TikTok (#161823) tái sử dụng trên thẻ quán và màn hình chi tiết
export const TikTokBadge: React.FC<TikTokBadgeProps> = ({
  label = STRINGS.badges.tiktok,
  compact = false,
  className = '',
}) => {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-doraemon-tiktok text-white font-bold ${
        compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]'
      } ${className}`}
    >
      <Music2 className={compact ? 'w-2.5 h-2.5 text-[#25F4EE]' : 'w-3 h-3 text-[#25F4EE]'} />
      <span>{label}</span>
    </span>
  );
};

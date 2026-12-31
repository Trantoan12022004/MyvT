import React from 'react';

type ChipTone = 'blue' | 'pink' | 'green' | 'yellow';

interface BaseChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  tone?: ChipTone;
  leftIcon?: React.ReactNode;
}

const ACTIVE_TONE: Record<ChipTone, string> = {
  blue: 'bg-doraemon-blue text-white border-doraemon-blue shadow-sm',
  pink: 'bg-doraemon-pink text-white border-doraemon-pink shadow-sm',
  green: 'bg-doraemon-green text-white border-doraemon-green shadow-sm',
  yellow: 'bg-doraemon-yellow text-doraemon-ink border-doraemon-yellow shadow-sm',
};

// Chip lọc dùng chung cho nhóm món, bán kính, trạng thái và tags
export const BaseChip: React.FC<BaseChipProps> = ({
  active = false,
  tone = 'blue',
  leftIcon,
  className = '',
  children,
  ...rest
}) => {
  return (
    <button
      type="button"
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all active:scale-95 ${
        active
          ? ACTIVE_TONE[tone]
          : 'bg-white text-doraemon-ink border-doraemon-border hover:border-doraemon-blue/50'
      } ${className}`}
      {...rest}
    >
      {leftIcon}
      <span>{children}</span>
    </button>
  );
};

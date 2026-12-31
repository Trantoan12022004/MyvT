import React from 'react';

type CardTone = 'default' | 'blue' | 'pink' | 'yellow' | 'green';

interface BaseCardProps extends React.HTMLAttributes<HTMLDivElement> {
  tone?: CardTone;
  interactive?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const TONE_CLASSES: Record<CardTone, string> = {
  default: 'bg-white border-doraemon-border',
  blue: 'bg-doraemon-blue-soft border-doraemon-blue/25',
  pink: 'bg-doraemon-pink-soft border-doraemon-pink/25',
  yellow: 'bg-doraemon-yellow-soft border-doraemon-yellow/60',
  green: 'bg-doraemon-green-soft border-doraemon-green/25',
};

const PADDING_CLASSES = {
  none: 'p-0',
  sm: 'p-3',
  md: 'p-4',
  lg: 'p-5',
};

// Component thẻ bo góc phong cách truyện tranh Doraemon dùng chung
export const BaseCard: React.FC<BaseCardProps> = ({
  tone = 'default',
  interactive = false,
  padding = 'md',
  className = '',
  children,
  ...rest
}) => {
  return (
    <div
      className={`rounded-3xl border shadow-card ${TONE_CLASSES[tone]} ${PADDING_CLASSES[padding]} ${
        interactive ? 'cursor-pointer transition-transform active:scale-[0.98]' : ''
      } ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
};

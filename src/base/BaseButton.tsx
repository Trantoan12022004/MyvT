import React from 'react';

type ButtonVariant = 'primary' | 'pink' | 'yellow' | 'dark' | 'outline' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface BaseButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-doraemon-blue text-white shadow-comic-blue active:translate-y-0.5',
  pink: 'bg-doraemon-pink text-white shadow-comic-pink active:translate-y-0.5',
  yellow: 'bg-doraemon-yellow text-doraemon-ink shadow-comic-yellow active:translate-y-0.5',
  dark: 'bg-doraemon-tiktok text-white shadow-comic active:translate-y-0.5',
  danger: 'bg-doraemon-red text-white shadow-comic active:translate-y-0.5',
  outline: 'bg-white text-doraemon-ink border-2 border-doraemon-border hover:border-doraemon-blue',
  ghost: 'bg-transparent text-doraemon-ink hover:bg-doraemon-blue-soft',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-sm rounded-xl',
  md: 'h-11 px-4 text-[15px] rounded-2xl',
  lg: 'h-12 px-5 text-base rounded-2xl',
};

// Component nút bấm dùng chung với phong cách nhấn nổi comic-pop
export const BaseButton: React.FC<BaseButtonProps> = ({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  leftIcon,
  rightIcon,
  className = '',
  children,
  ...rest
}) => {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 font-extrabold transition-all disabled:opacity-50 disabled:pointer-events-none ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
      {...rest}
    >
      {leftIcon}
      <span>{children}</span>
      {rightIcon}
    </button>
  );
};

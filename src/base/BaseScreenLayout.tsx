import React from 'react';

interface BaseScreenLayoutProps {
  header?: React.ReactNode;
  children: React.ReactNode;
  hasBottomTab?: boolean;
  className?: string;
}

// Khung màn hình chuẩn mobile hỗ trợ safe-area (tai thỏ iOS & thanh điều hướng Android)
export const BaseScreenLayout: React.FC<BaseScreenLayoutProps> = ({
  header,
  children,
  hasBottomTab = true,
  className = '',
}) => {
  return (
    <div className="min-h-dvh w-full bg-doraemon-cream text-doraemon-ink flex justify-center">
      <div className="w-full max-w-[430px] min-h-dvh flex flex-col relative bg-doraemon-cream">
        {header && (
          <header className="sticky top-0 z-20 bg-doraemon-cream/95 backdrop-blur-sm pt-[max(env(safe-area-inset-top),12px)] px-4 pb-2">
            {header}
          </header>
        )}
        <main
          className={`flex-1 px-4 ${!header ? 'pt-[max(env(safe-area-inset-top),16px)]' : ''} ${
            hasBottomTab ? 'pb-28' : 'pb-8'
          } ${className}`}
        >
          {children}
        </main>
      </div>
    </div>
  );
};

import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { STRINGS } from '@/values/strings';

interface BaseModalProps {
  open: boolean;
  title?: string;
  onClose: () => void;
  children: React.ReactNode;
}

// Bottom Sheet trên mobile / Modal giữa màn hình trên màn hình lớn
export const BaseModal: React.FC<BaseModalProps> = ({
  open,
  title,
  onClose,
  children,
}) => {
  // Hỗ trợ bấm ESC để đóng modal
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-doraemon-ink/50 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-[430px] max-h-[90dvh] flex flex-col bg-doraemon-cream rounded-t-[28px] sm:rounded-[28px] shadow-2xl border border-white/60 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Thanh kéo trang trí cho bottom sheet mobile */}
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
          <span className="w-10 h-1.5 rounded-full bg-doraemon-border" />
        </div>

        <div className="flex items-center justify-between px-5 pt-2 pb-3 border-b border-doraemon-border/70">
          <h2 className="text-lg font-extrabold text-doraemon-ink truncate">
            {title ?? ''}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={STRINGS.common.close}
            className="w-8 h-8 rounded-full bg-white border border-doraemon-border flex items-center justify-center text-doraemon-muted hover:text-doraemon-ink active:scale-95"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 pb-[max(env(safe-area-inset-bottom),20px)]">
          {children}
        </div>
      </div>
    </div>
  );
};

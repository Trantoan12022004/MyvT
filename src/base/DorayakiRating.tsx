import React from 'react';
import { DORAEMON_ASSETS } from '@/values/theme';
import { STRINGS } from '@/values/strings';

interface DorayakiRatingProps {
  value: number;
  max?: number;
  interactive?: boolean;
  size?: 'sm' | 'md' | 'lg';
  showNumeric?: boolean;
  onChange?: (nextRating: number) => void;
}

const SIZE_MAP = {
  sm: 'w-4 h-4',
  md: 'w-6 h-6',
  lg: 'w-8 h-8',
};

// Component hiển thị hoặc chọn điểm từ 1 đến 5 chiếc bánh rán Dorayaki anime
export const DorayakiRating: React.FC<DorayakiRatingProps> = ({
  value,
  max = 5,
  interactive = false,
  size = 'md',
  showNumeric = false,
  onChange,
}) => {
  return (
    <div
      className="inline-flex items-center gap-1"
      aria-label={STRINGS.rating.ariaLabel}
    >
      {Array.from({ length: max }, (_, index) => {
        const starValue = index + 1;
        const isActive = starValue <= Math.round(value);

        return (
          <button
            key={starValue}
            type="button"
            disabled={!interactive}
            onClick={() => interactive && onChange?.(starValue)}
            className={`transition-transform ${
              interactive ? 'cursor-pointer active:scale-90 hover:scale-110' : 'cursor-default'
            }`}
          >
            <img
              src={DORAEMON_ASSETS.dorayaki}
              alt={`${starValue} ${STRINGS.rating.unit}`}
              className={`${SIZE_MAP[size]} object-contain transition-opacity ${
                isActive ? 'opacity-100' : 'opacity-25 grayscale'
              }`}
            />
          </button>
        );
      })}
      {showNumeric && value > 0 && (
        <span className="ml-1 text-xs font-extrabold text-doraemon-dorayaki">
          {value.toFixed(1)}
        </span>
      )}
    </div>
  );
};

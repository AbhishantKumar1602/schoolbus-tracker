import React, { useId } from 'react';
import { motion, useReducedMotion } from 'motion/react';

export interface ShowcaseBottomNavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: number | string;
  badgeLabel?: string;
  onClick?: () => void;
}

export interface ShowcaseBottomNavProps {
  items: ShowcaseBottomNavItem[];
  activeId: string;
  onSelect: (id: string) => void;
  accentColor?: string;
  className?: string;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-f]{3}$|^[0-9a-f]{6}$/i.test(clean)) {
    return `rgba(217, 119, 6, ${alpha})`;
  }
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const ShowcaseBottomNav: React.FC<ShowcaseBottomNavProps> = ({
  items,
  activeId,
  onSelect,
  accentColor = '#D97706',
  className = '',
}) => {
  const layoutScope = useId();
  const reducedMotion = useReducedMotion();

  const pillBg = hexToRgba(accentColor, 0.12);
  const pillBorder = hexToRgba(accentColor, 0.28);

  return (
    <div
      className={[
        'fixed bottom-0 inset-x-0 z-30 pointer-events-none px-2 sm:px-4 safe-bottom',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <nav
        aria-label="Bottom navigation"
        className="pointer-events-auto relative w-full max-w-md mx-auto rounded-2xl p-1.5 overflow-hidden bg-[#FAF8F3]/95 backdrop-blur-md border border-[#E6E1D6] shadow-[0_-8px_28px_-8px_rgba(20,24,32,0.14)]"
      >
        <div
          className="grid items-stretch gap-0.5"
          style={{
            gridTemplateColumns: `repeat(${Math.max(1, items.length)}, minmax(0, 1fr))`,
          }}
        >
          {items.map((item) => {
            const active = item.id === activeId;
            const hasBadge =
              item.badge !== undefined &&
              item.badge !== null &&
              item.badge !== 0 &&
              item.badge !== '';

            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                aria-label={hasBadge ? `${item.label}, ${item.badgeLabel || item.badge}` : item.label}
                onClick={() => {
                  item.onClick?.();
                  onSelect(item.id);
                }}
                className={[
                  'relative min-h-[48px] min-w-0 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-1 sm:px-2 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-colors cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D97706]',
                  active
                    ? 'text-[#141820]'
                    : 'text-[#475569] hover:text-[#141820]',
                ].join(' ')}
              >
                {active && (
                  <motion.span
                    layoutId={`showcase-nav-pill-${layoutScope}`}
                    transition={
                      reducedMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }
                    }
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-xl"
                    style={{
                      backgroundColor: pillBg,
                      border: `1px solid ${pillBorder}`,
                    }}
                  />
                )}

                {active && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0.5 left-1/2 -translate-x-1/2 w-5 h-0.5 rounded-full"
                    style={{ backgroundColor: accentColor }}
                  />
                )}

                <span className="relative z-[1] inline-flex items-center justify-center shrink-0">
                  <span
                    style={active ? { color: accentColor } : undefined}
                    className="inline-flex items-center justify-center"
                  >
                    {item.icon}
                  </span>
                  {hasBadge && (
                    <span aria-hidden="true" className="absolute -top-1 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-extrabold leading-4 text-center tabular-nums shadow-xs">
                      {item.badge}
                    </span>
                  )}
                </span>

                <span className="relative z-[1] max-w-full truncate leading-tight">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};

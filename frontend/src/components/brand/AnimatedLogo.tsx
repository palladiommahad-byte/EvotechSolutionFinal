import { cn } from '@/lib/utils';
import { DEFAULT_BRAND_NAME } from '@/lib/brand';

interface AnimatedLogoProps {
  /** 'light' for blue backgrounds (white mark, white name), 'dark' for light backgrounds */
  tone?: 'light' | 'dark';
  className?: string;
}

/**
 * The default EvoSolutions logo as vector art (same shape as /evo-icon.png), so
 * it stays sharp at any size and its pieces can assemble on screen.
 * Animations are defined in pages/login.css.
 */
export const AnimatedLogo = ({ tone = 'light', className }: AnimatedLogoProps) => {
  const light = tone === 'light';
  const letter = light ? '#1D4FD7' : '#FFFFFF';

  return (
    <div className={cn('evo-logo flex items-center gap-3.5', className)} role="img" aria-label={DEFAULT_BRAND_NAME}>
      <span className="evo-mark relative block h-16 w-16 shrink-0">
        <span className="evo-ring absolute inset-0 rounded-2xl" aria-hidden />
        <svg viewBox="0 0 612 612" className="relative h-full w-full drop-shadow-lg" aria-hidden>
          <rect className="evo-tile" width="612" height="612" rx="120" fill={light ? '#FFFFFF' : '#1D4FD7'} />
          <path className="evo-piece evo-piece-top" fill={letter} d="M117 123H475V165C475 195 468 214 452 220H159V191Z" />
          <path className="evo-piece evo-piece-stem" fill={letter} d="M159 218H264V478H159Z" />
          <path className="evo-piece evo-piece-mid" fill={letter} d="M263 254H444V351H263Z" />
          <path className="evo-piece evo-piece-bottom" fill={letter} d="M263 380H475V478H263Z" />
        </svg>
      </span>
      <span
        className={cn(
          'evo-name font-heading text-[2.15rem] leading-none tracking-tight',
          light ? 'text-white' : 'text-foreground',
        )}
        aria-hidden
      >
        <span className="font-bold">Evo</span>
        <span className="font-normal">Solutions</span>
      </span>
    </div>
  );
};

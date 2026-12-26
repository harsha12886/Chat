import { useState } from 'react';
import { cn, getInitials } from '@/lib/utils';

interface AvatarProps {
  name: string;
  color?: string;
  url?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  online?: boolean;
  showStatus?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-9 w-9 text-xs',
  lg: 'h-14 w-14 text-base',
};

const DOT_MAP = {
  xs: 'h-2 w-2 border',
  sm: 'h-2.5 w-2.5 border-[1.5px]',
  md: 'h-2.5 w-2.5 border-2',
  lg: 'h-3.5 w-3.5 border-2',
};

export function Avatar({
  name,
  color = '#0d9488',
  url,
  size = 'md',
  online,
  showStatus = false,
  className,
}: AvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(url && !imgFailed);

  return (
    <div className={cn('relative inline-flex shrink-0 select-none', className)}>
      <div
        className={cn(
          'flex items-center justify-center overflow-hidden rounded-full font-semibold text-white shadow-sm ring-1 ring-white/20',
          SIZE_MAP[size]
        )}
        style={{
          background: showImage
            ? undefined
            : `linear-gradient(135deg, ${color}, ${color}cc)`,
        }}
      >
        {showImage ? (
          <img
            src={url ?? ''}
            alt={name}
            className="h-full w-full object-cover"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <span>{getInitials(name)}</span>
        )}
      </div>
      {showStatus && (
        <span
          aria-label={online ? 'Online' : 'Offline'}
          title={online ? 'Online' : 'Offline'}
          className={cn(
            'absolute -bottom-0.5 -right-0.5 rounded-full border-white dark:border-zinc-900',
            DOT_MAP[size],
            online ? 'bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.7)]' : 'bg-zinc-400 dark:bg-zinc-600'
          )}
        />
      )}
    </div>
  );
}

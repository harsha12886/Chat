import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface BlurFadeProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  duration?: number;
  yOffset?: number;
}

/**
 * Smooth blur-to-crisp entrance micro-interaction inspired by Magic UI BlurFade.
 */
export function BlurFade({
  children,
  className,
  delay = 0,
  duration = 0.28,
  yOffset = 8,
}: BlurFadeProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: yOffset, filter: 'blur(4px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ duration, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface SpotlightPanelProps {
  children: React.ReactNode;
  className?: string;
  overlay?: React.ReactNode;
}

/**
 * Adaptive glassmorphic panel with cursor-tracking radial spotlight accent
 * inspired by Aceternity UI spotlight surfaces.
 */
export function SpotlightPanel({ children, className, overlay }: SpotlightPanelProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setCoords({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true,
    });
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMove}
      onMouseLeave={() => setCoords((prev) => ({ ...prev, active: false }))}
      className={cn(
        'relative overflow-hidden rounded-3xl border border-zinc-900/10 bg-white/75 shadow-2xl shadow-zinc-950/10 backdrop-blur-xl dark:border-white/10 dark:bg-zinc-900/60 dark:shadow-black/40',
        className
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-px rounded-3xl transition-opacity duration-300"
        style={{
          opacity: coords.active ? 1 : 0,
          background: `radial-gradient(360px circle at ${coords.x}px ${coords.y}px, rgba(20, 184, 166, 0.16), transparent 65%)`,
        }}
      />
      <div className="relative z-10">{children}</div>
      {overlay}
    </div>
  );
}

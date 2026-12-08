import type { ReactNode } from 'react';
import { cn } from '../lib/utils';
import type { Theme } from './types';

/**
 * Replica of the affectUI preview stage: 894px wide at a 1440px viewport, 56px/45px padding,
 * 18px radius, #fafafa (light) / #1f1f21 (dark). The component sits in a content box of width - 90px.
 * Evaluations compare whatever renders inside [data-aui-stage] > [data-aui-look].
 */
export function Stage({ theme, children, className, width }: { theme: Theme; children: ReactNode; className?: string; width?: number }) {
  return (
    <div
      data-aui-stage=""
      data-theme={theme}
      className={cn('aui relative rounded-[18px] bg-stage px-[45px] py-[56px] flex justify-center', theme === 'dark' && 'dark', className)}
      style={width ? { width } : undefined}
    >
      <div data-aui-look="" className="w-full flex justify-center">{children}</div>
    </div>
  );
}

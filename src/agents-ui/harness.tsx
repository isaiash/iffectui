import { Suspense, useEffect, useState } from 'react';
import { demoFor } from './registry';
import { Stage } from './stage';
import type { Theme } from './types';

/** Bare stage used by the evaluator: /agents-ui/stage/<slug>?theme=dark&w=894 */
export function Harness({ slug }: { slug: string }) {
  const q = new URLSearchParams(location.search);
  const theme: Theme = q.get('theme') === 'light' ? 'light' : 'dark';
  const width = Number(q.get('w') ?? 894);
  const [run, setRun] = useState(0);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.body.style.margin = '0';
    document.body.style.background = theme === 'dark' ? '#0c0c0d' : '#f5f5f5';
    (window as any).__auiReset = () => setRun((n) => n + 1);
  }, [theme]);
  const Demo = demoFor(slug);
  if (!Demo) return <p style={{ fontFamily: 'sans-serif', padding: 24 }}>No demo for {slug}</p>;
  return (
    <div style={{ padding: 0, width }}>
      <Stage theme={theme} width={width}>
        <Suspense fallback={null}><Demo key={run} theme={theme} /></Suspense>
      </Stage>
    </div>
  );
}

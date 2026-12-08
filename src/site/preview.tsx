import React, { Component, lazy, Suspense, useEffect, useRef, useState } from 'react';
import { loadComponent, selectedName, type Entry, type Theme, type Variant } from './catalog';
import './cuelark.css';

type Fixture = React.ComponentType<{ ui: Record<string, any>; theme: Theme }>;
const maps = import.meta.glob('./previews/*.tsx', { eager: true, import: 'default' });
const fixtures: Record<string, Fixture> = Object.assign({}, ...Object.values(maps));
type AdaptedPreview = React.ComponentType<{ theme: Theme; variant: Variant; miniature?: boolean }>;
const adapters = import.meta.glob('./cuelark-previews/*.tsx', { eager: true, import: 'default' });
const adapted: Record<string, AdaptedPreview> = Object.assign({}, ...Object.values(adapters));
export const isCuelarkPreview = (slug: string) => Object.hasOwn(adapted, slug);
const live = new Map<string, React.LazyExoticComponent<React.ComponentType<{theme: Theme}>>>();
const unavailable = 'Live preview unavailable.';

function fixtureFor(slug: string, name: string) {
  const Fixture = fixtures[slug];
  if (!Fixture) return null;
  if (!live.has(name)) live.set(name, lazy(async () => {
    const ui = await loadComponent(name);
    if (!ui) throw new Error(`Unknown preview source ${name}`);
    return { default: ({theme}: {theme: Theme}) => <Fixture ui={ui} theme={theme} /> };
  }));
  return live.get(name)!;
}

class PreviewBoundary extends Component<React.PropsWithChildren, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <p role="alert">{unavailable}</p> : this.props.children; }
}

export function Preview({ entry, theme, variant, miniature = false }: { entry: Entry; theme: Theme; variant: Variant; miniature?: boolean }) {
  const frame = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(!miniature);
  useEffect(() => {
    if (!miniature || !frame.current) return;
    const observer = new IntersectionObserver(([result]) => setVisible(result.isIntersecting), {rootMargin: '140px'});
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, [miniature]);
  const name = selectedName(entry, variant);
  const Cuelark = visible ? adapted[entry.slug] : undefined;
  const Live = visible && !Cuelark && name ? fixtureFor(entry.slug, name) : null;
  return <div ref={frame} className={`site-preview ${miniature ? 'site-preview--mini' : ''} ${entry.demo ? 'site-preview--demo' : ''}`} data-site-demo={entry.slug}>
    <div className="site-preview-content" inert={miniature} aria-hidden={miniature || undefined}>
      {!visible ? null : Cuelark ? <PreviewBoundary key={variant}><div data-cuelark-preview={entry.slug} data-live-variant={name ?? entry.slug}><Cuelark theme={theme} variant={variant} miniature={miniature} /></div></PreviewBoundary> : entry.demo ? <iframe tabIndex={miniature ? -1 : undefined} title={`${entry.title} preview`} src={`/agents/${entry.slug}?theme=${theme}&variant=${variant}&embed=1`} /> : Live ?
        <PreviewBoundary key={name}><Suspense fallback={<div className="site-preview-loading" role="status">Loading preview…</div>}><div data-live-variant={name}><Live theme={theme} /></div></Suspense></PreviewBoundary> : <p role="status">{unavailable}</p>}
    </div>
  </div>;
}

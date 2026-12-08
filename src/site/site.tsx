import React, { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import '@fontsource-variable/inter';
import { catalog, findEntry, hrefFor, labels, loadSource, ordered, sections, selectedName, type Entry, type Theme, type Variant } from './catalog';
import { Preview } from './preview';
import './site.css';

const ItemDocs = lazy(() => import('./item-docs').then(({ ItemDocs }) => ({ default: ItemDocs })));

const route = location.pathname.split('/').filter(Boolean);
const activeSection = sections.find(s => s === route[0]);
const candidate = route[1] ? findEntry(route[1]) : undefined;
const entry = candidate?.section === activeSection ? candidate : undefined;
const isHome = route.length === 0;
const isFull = Boolean(entry && route[2] === 'full');
const isDocs = route[0] === 'docs' || route[0] === 'design-system';
const isIndex = activeSection && route.length === 1;
const isNotFound = !isHome && !isDocs && !isIndex && !(entry && (route.length === 2 || (route.length === 3 && isFull)));
const params = new URLSearchParams(location.search);
const featured = ['agent-inbox', 'tool-call-card', 'agent-tree', 'decision-inbox', 'trace-waterfall', 'agent-steering'];
const itemsBySection = Object.fromEntries(sections.map(section => [section, ordered(catalog.filter(x => x.section === section))]));

function Icon({name}: {name: string}) {
  const paths: Record<string,string> = { sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z', moon:'M20.8 14.2A9 9 0 0 1 9.8 3.2a9 9 0 1 0 11 11Z', search:'M15.5 15.5 21 21m-3-11A8 8 0 1 1 2 10a8 8 0 0 1 16 0Z', menu:'M4 6h16M4 12h16M4 18h16', close:'m6 6 12 12M18 6 6 18', arrow:'M4 12h15m-6-6 6 6-6 6', expand:'M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4', copy:'M9 9h11v11H9zM15 5V4H4v11h1', reset:'M3 12a9 9 0 1 1 3 6.7M3 5v7h7' };
  return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name] || paths.arrow}/></svg>;
}
function Brand() { return <a href="/" className="site-brand"><span aria-hidden="true" className="site-mark">✳</span> iffectUI</a>; }
function ThemeButtons({theme, setTheme}: {theme: Theme;setTheme:(x: Theme)=>void}) { return <div className="site-toggle" aria-label="Color theme" role="group">{(['light','dark'] as const).map(x=><button title={`${x === 'light' ? 'Light':'Dark'} theme`} aria-label={`${x === 'light' ? 'Light':'Dark'} theme`} aria-pressed={theme===x} key={x} onClick={()=>setTheme(x)}><Icon name={x==='light'?'sun':'moon'}/></button>)}</div>; }
function StyleSelect({variant, onChange}: {variant: Variant; onChange:(x:Variant)=>void}) { return <label className="site-style">Style <select value={variant} onChange={e=>onChange(e.target.value as Variant)}><option value="clean">Clean</option><option value="classic">Classic</option></select></label>; }
function safeRead(key: string) { try { return localStorage.getItem(key); } catch { return null; } }
function safeWrite(key: string, value: string) { try { localStorage.setItem(key,value); } catch { /* optional preference */ } }
function chooseTheme(): Theme { const saved = params.get('theme') ?? safeRead('iffectui.theme'); return saved === 'dark' || (saved !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark':'light'; }
function chooseVariant(): Variant { return (params.get('variant') ?? safeRead('iffectui.variant')) === 'classic' ? 'classic':'clean'; }

function Search({close}: {close:()=>void}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query,setQuery] = useState('');
  const [selected,setSelected] = useState(0);
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches = ordered(catalog).filter(x=>words.every(w=>`${x.title} ${x.slug} ${x.description}`.toLowerCase().includes(w))).sort((a,b)=>Number(words.every(w=>b.title.toLowerCase().includes(w)))-Number(words.every(w=>a.title.toLowerCase().includes(w)))).slice(0, 22);
  useEffect(()=>{ const el=dialog.current; el?.showModal(); },[]);
  useEffect(()=>{ dialog.current?.querySelector('[data-selected="true"]')?.scrollIntoView({block:'nearest'}); },[selected]);
  return <dialog className="site-search-dialog" ref={dialog} onClose={close} onClick={e=>{if(e.target===e.currentTarget) close();}} aria-label="Search library"><div className="site-search-box" onKeyDown={e=>{
    if(e.key==='ArrowDown'||e.key==='ArrowUp') {e.preventDefault();setSelected(i=>matches.length?(i+(e.key==='ArrowDown'?1:matches.length-1))%matches.length:0);}
    if(e.key==='Enter' && matches[selected] && e.target instanceof HTMLInputElement) {e.preventDefault();location.assign(hrefFor(matches[selected]));}
  }}><label><Icon name="search"/><input autoFocus type="search" placeholder="Search components, screens and more…" value={query} onChange={e=>{setQuery(e.target.value);setSelected(0);}} aria-label="Search library"/><button className="site-icon" onClick={close} aria-label="Close search"><Icon name="close"/></button></label>
    <div className="site-search-results">{matches.length?matches.map((x,i)=><a data-selected={i===selected} key={x.slug} href={hrefFor(x)}><span>{x.title}</span><small>{labels[x.section]}</small></a>):<p>No results</p>}</div>
    <footer>↑ ↓ Navigate <span>↵ Open</span><span>Esc Close</span></footer>
  </div></dialog>;
}

function Tile({entry:x, theme, variant}: {entry:Entry;theme:Theme;variant:Variant}) {
  return <a className="site-tile" data-catalog-entry={x.slug} href={hrefFor(x)}><div className="site-tile-art"><Preview entry={x} theme={theme} variant={variant} miniature /></div><div className="site-tile-text"><h3>{x.title}</h3><p>{x.description}</p></div></a>;
}
function Landing({theme,variant,themeControl,search}: {theme:Theme;variant:Variant;themeControl:React.ReactNode;search:()=>void}) {
  const heroA=findEntry('tool-call-card')!, heroB=findEntry('decision-inbox')!, heroC=findEntry('agent-inbox')!;
  return <div className="site-landing"><header className="site-home-nav"><Brand/><nav aria-label="Main navigation"><a href="/components">Library</a><a href="/docs">Docs</a></nav><div className="site-home-actions"><button className="site-icon" aria-label="Search library" onClick={search}><Icon name="search"/></button>{themeControl}<a className="site-primary" href="/components">Browse library <Icon name="arrow"/></a></div></header>
    <main id="content" className="site-home-content"><section className="site-hero"><div className="site-hero-art" aria-hidden="true"><div className="site-float site-float--left"><Preview entry={heroA} theme={theme} variant={variant} miniature/></div><div className="site-float site-float--right"><Preview entry={heroB} theme={theme} variant={variant} miniature/></div><div className="site-float site-float--bottom"><Preview entry={heroC} theme={theme} variant={variant} miniature/></div></div><div className="site-hero-message"><a className="site-eyebrow" href="/components"><span>{catalog.length} demos</span> Components, screens &amp; blocks <Icon name="arrow"/></a><h1>UI for AI agents</h1><p>React components for agent runs, tool calls, approvals and chat.</p><a className="site-primary" href="/components">Browse library <Icon name="arrow"/></a></div></section>
      <section className="site-home-section"><h2>Agents first,<br/>the rest of your app too</h2><p>Live interfaces for agents at work – trees, inboxes, traces and approvals – plus the screens, blocks and motion around them.</p><div className="site-tiles">{featured.map(slug=><Tile key={slug} entry={findEntry(slug)!} theme={theme} variant={variant}/>)}</div></section>
      <section className="site-home-section"><h2>Complete screens, not just parts</h2><p>Explore whole interfaces. Each preview runs the local components.</p><div className="site-tiles">{itemsBySection.screens.slice(0,3).map(x=><Tile key={x.slug} entry={x} theme={theme} variant={variant}/>)}</div></section>
      <section className="site-home-section site-home-cta"><h2>Built for agents, code you own</h2><p>Browse the examples or add an MIT component with the shadcn CLI.</p><a className="site-primary" href="/components">Browse library <Icon name="arrow"/></a></section>
    </main><SiteFooter/></div>;
}
function SiteFooter(){return <footer className="site-footer"><Brand/><nav aria-label="Footer">{sections.map(s=><a key={s} href={`/${s}`}>{labels[s]}</a>)}<a href="/docs">Docs</a></nav></footer>;}

function Sidebar({open, close, search, variant, choose, current}: {open:boolean;close:()=>void;search:()=>void;variant:Variant;choose:(v:Variant)=>void;current?:Entry}) {
  return <><div className={`site-overlay ${open?'site-overlay--open':''}`} onClick={close}/><aside className={`site-sidebar ${open?'site-sidebar--open':''}`}><div className="site-sidebar-brand"><Brand/><button className="site-icon site-sidebar-close" aria-label="Hide sidebar" onClick={close}><Icon name="close"/></button></div><button className="site-search-trigger" onClick={search}><Icon name="search"/><span>Search</span><kbd>⌘ K</kbd></button><nav aria-label="Library sections" className="site-sidebar-nav"><div className="site-side-primary"><a href="/components">Library</a><a href="/docs">Docs</a><a href="/design-system">Design System</a></div><StyleSelect variant={variant} onChange={choose}/>{sections.map(s=><div key={s} className="site-side-group"><a className="site-side-section" href={`/${s}`}><span>{labels[s]}</span><span>{itemsBySection[s].length}</span></a>{itemsBySection[s].map(x=><a key={x.slug} href={hrefFor(x)} aria-current={x.slug===current?.slug?'page':undefined}>{x.title}</a>)}</div>)}</nav></aside></>;
}

function Library({theme,variant}: {theme:Theme;variant:Variant}) {
  const visible=activeSection==='components'?sections:activeSection?[activeSection]:sections;
  return <div className={`site-library ${activeSection === 'components' ? 'site-library--all' : ''}`}><header className="site-library-intro"><h1>Agent-ready UI for AI products – one file each, no dependencies.</h1></header>{visible.map(s=><section key={s} aria-label={labels[s]}><h2>{labels[s]} <span>{itemsBySection[s].length}</span></h2><div className="site-tiles">{itemsBySection[s].map(x=><Tile key={x.slug} entry={x} theme={theme} variant={variant}/>)}</div></section>)}</div>;
}

function Copy({text,label='Copy'}:{text:string;label?:string}) {
  const [state,setState]=useState<'idle'|'copied'|'error'>('idle');
  return <button className="site-chip" aria-label={label} onClick={async()=>{try{await navigator.clipboard.writeText(text);setState('copied');}catch{setState('error');}}}><Icon name="copy"/>{state==='copied'?'Copied':state==='error'?'Copy failed':label}</button>;
}
function Detail({entry:x,theme,variant,choose}: {entry:Entry;theme:Theme;variant:Variant;choose:(v:Variant)=>void}) {
  const [tab,setTab]=useState<'preview'|'code'>('preview');
  const [code,setCode]=useState('');
  const [revision,reset]=useState(0);
  const [layout,setLayout]=useState('inset');
  const [width,setWidth]=useState('desktop');
  const name=selectedName(x,variant);
  const cmd=`npx shadcn@latest add ${location.origin}/r/${name}.json`;
  useEffect(()=>{let alive=true;if(tab==='code'&&name) {setCode('');loadSource(name)?.then(v=>{if(alive)setCode(v);}).catch(()=>{if(alive)setCode('Source unavailable.');});}return()=>{alive=false;};},[name,tab]);
  const full=`${hrefFor(x)}/full?theme=${theme}&variant=${variant}`;
  const related=itemsBySection[x.section].filter(item=>item.slug!==x.slug).slice(0,6);
  return <article className="site-doc"><nav className="site-crumb" aria-label="Breadcrumb"><a href={`/${x.section}`}>{labels[x.section]}</a><span>›</span><span>{x.title}</span></nav><header><h1>{x.title}</h1><p>{x.description}</p>{name?<div className="site-install"><code>$ {cmd}</code><Copy text={cmd} label="Copy install command"/></div>:<span className="site-meta">Independently recreated • Local demo</span>}</header>
    <section className="site-showcase" aria-label="Component playground"><div className="site-preview-bar"><div role="tablist" aria-label="View"><button role="tab" id="view-preview" aria-controls="preview-panel" aria-selected={tab==='preview'} onClick={()=>setTab('preview')}>Preview</button>{name&&<button role="tab" id="view-code" aria-controls="preview-panel" aria-selected={tab==='code'} onClick={()=>setTab('code')}>Code</button>}</div><div className="site-play-tools">{(x.styles.length>1 || x.slug==='agent-inbox')&&<StyleSelect variant={variant} onChange={choose}/>}<label className="site-style">Viewport <select value={width} onChange={e=>setWidth(e.target.value)}><option value="desktop">Desktop</option><option value="phone">Mobile</option></select></label>{x.screen&&<label className="site-style">Layout <select value={layout} onChange={e=>setLayout(e.target.value)}><option value="inset">Inset</option><option value="wide">Wide</option></select></label>}<button className="site-icon" aria-label="Reset preview" onClick={()=>reset(i=>i+1)}><Icon name="reset"/></button><a className="site-icon" href={full} aria-label="Open full preview" title="Open full preview"><Icon name="expand"/></a></div></div>
      <div id="preview-panel" role="tabpanel" aria-labelledby={tab==='preview'?'view-preview':'view-code'}>{tab==='preview'?<div className={`site-stage ${x.demo?'site-stage--demo':''} ${layout==='wide'?'site-stage--wide':''}`}><div className={width==='phone'?'site-device':''}><Preview key={revision} entry={x} theme={theme} variant={variant}/></div></div>:<div className="site-code"><div><span>{name}.tsx</span><Copy text={code} label="Copy source"/></div><pre><code>{code||'Loading source…'}</code></pre></div>}</div>
    </section>
    {name&&<section className="site-doc-section"><h2>Installation</h2><p>Requires React 19. Add it with the shadcn CLI or copy the source to your project.</p><div className="site-install"><code>{cmd}</code><Copy text={cmd} label="Copy command"/></div><p><a href={`/r/${name}.json`}>Open registry item</a></p></section>}
    {name ? <Suspense fallback={<p role="status">Loading documentation…</p>}><ItemDocs name={name} /></Suspense> : <section className="site-doc-section"><h2>Usage</h2><p>{x.description}</p><p>Try the controls with local data. Change the theme and viewport to see how the preview responds.</p></section>}
    <section className="site-doc-section"><h2>Related</h2><div className="site-related">{related.map(a=><a key={a.slug} href={hrefFor(a)}>{a.title}<Icon name="arrow"/></a>)}</div></section>
  </article>;
}

function Docs(){return <article className="site-doc"><h1>{route[0]==='design-system'?'Design System':'Documentation'}</h1><p>React components for agent runs, tool calls, approvals and more.</p><section className="site-doc-section"><h2>Install a component</h2><p>Open a component in the library and copy its installation command. The MIT items are distributed as TSX files with embedded styles; the independent agent demos live in the repository.</p><a href="/components">Browse library →</a></section><section className="site-doc-section"><h2>Light and dark</h2><p>Use the theme buttons to switch the website and its demos. In your app, set <code>data-theme="dark"</code> or a <code>dark</code> class on an ancestor to use dark styles.</p></section></article>;}

export function Website() {
  const [theme,setTheme]=useState(chooseTheme);
  const [variant,setVariant]=useState(chooseVariant);
  const [sidebar,setSidebar]=useState(false);
  const [search,setSearch]=useState(false);
  const beforeSearch=useRef<HTMLElement|null>(null);
  const showSearch=()=>{beforeSearch.current=document.activeElement as HTMLElement | null;setSearch(true);};
  const closeSearch=()=>{setSearch(false);requestAnimationFrame(()=>beforeSearch.current?.focus());};
  useEffect(()=>{document.documentElement.dataset.theme=theme;document.documentElement.style.colorScheme=theme;},[theme]);
  useEffect(()=>{document.title=entry?`${entry.title} · iffectUI`:isHome?'iffectUI · UI for AI agents':'Library · iffectUI';},[]);
  useLayoutEffect(()=>{const handler=(e:KeyboardEvent)=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();showSearch();}if(e.key==='Escape')setSidebar(false);};window.addEventListener('keydown',handler);return()=>window.removeEventListener('keydown',handler);},[]);
  const choose=(v:Variant)=>{setVariant(v);safeWrite('iffectui.variant',v);};
  const themeControl=<ThemeButtons theme={theme} setTheme={v=>{setTheme(v);safeWrite('iffectui.theme',v);}}/>;
  return <div className="site-root"><a className="site-skip" href="#content">Skip to content</a>{isHome?<Landing theme={theme} variant={variant} themeControl={themeControl} search={showSearch}/>:isFull&&entry?<main id="content" className="site-full"><header><a href={hrefFor(entry)}>← {entry.title}</a>{themeControl}</header><Preview entry={entry} theme={theme} variant={variant}/></main>:<div className="site-app"><Sidebar open={sidebar} close={()=>setSidebar(false)} search={showSearch} variant={variant} choose={choose} current={entry}/><main className="site-panel" id="content"><div className="site-topbar"><button className="site-icon site-show-sidebar" aria-label="Show sidebar" aria-expanded={sidebar} onClick={()=>setSidebar(true)}><Icon name="menu"/></button><div className="site-topbar-right">{themeControl}</div></div>{isNotFound?<article className="site-doc"><h1>Page not found</h1><a href="/components">Browse library</a></article>:entry?<Detail entry={entry} theme={theme} variant={variant} choose={choose}/>:isDocs?<Docs/>:<Library theme={theme} variant={variant}/>}<SiteFooter/></main></div>}{search&&<Search close={closeSearch}/>}</div>;
}

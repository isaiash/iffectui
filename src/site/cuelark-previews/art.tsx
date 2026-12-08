import { useEffect, useId, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from 'react';
import { ArrowUp, CalendarDays, ChevronLeft, ChevronRight, Database, FileText, Mail, MessageCircle, Network, Plug, Sparkles, Zap } from 'lucide-react';
import { Button } from '@cuelark/ui/button';
import { BorderBeam } from '@cuelark/ui/border-beam';
import { DrawPath } from '@cuelark/ui/draw-path';
import { FlipGrid, FlipGridItem } from '@cuelark/ui/flip-grid';
import { Marquee } from '@cuelark/ui/marquee';
import { Orbit } from '@cuelark/ui/orbit';
import { TiltCard } from '@cuelark/ui/tilt-card';
import { Typewriter } from '@cuelark/ui/typewriter';
import { gsap, motionScale, useGSAP } from '@cuelark/motion';
import type { Theme, Variant } from '../catalog';
import './art.css';

type Props = { theme: Theme; variant: Variant; miniature?: boolean };
const css = (vars: Record<string, string | number>) => vars as CSSProperties;

function Art({ View, variant, miniature }: Props & { View: ComponentType }) {
  const [onScreen, setOnScreen] = useState(true);
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(query.matches);
    query.addEventListener('change', update);
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting));
    if (ref.current) observer.observe(ref.current);
    return () => { query.removeEventListener('change', update); observer.disconnect(); };
  }, []);
  // Pause infinite GSAP timelines without losing the current scene or interactive state.
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const sync = () => {
      root.querySelectorAll('*').forEach(node => gsap.getTweensOf(node).forEach(tween => {
        if (tween.repeat() === -1 && !node.closest('[data-slot="marquee"]')) tween.paused(!onScreen);
      }));
    };
    sync();
  }, [onScreen]);
  return <div ref={ref} className="cl-art" data-style={variant} data-still={miniature || reduced || undefined} style={miniature || reduced ? css({ '--cl-motion': 0 }) : undefined}><View key={String(reduced)} /></div>;
}

const tools = ['Slack', 'Notion', 'Gmail', 'HubSpot', 'Linear', 'Google Drive', 'Figma', 'Stripe', 'GitHub', 'Dropbox', 'Jira', 'Shopify', 'Zapier', 'Airtable', 'Asana', 'Trello', 'Discord', 'Salesforce', 'Loom', 'Intercom', 'Webflow', 'Calendly'];
const models = ['OpenAI', 'Claude', 'Gemini', 'Llama', 'Mistral', 'DeepSeek', 'Grok'];
const colors = ['#6859b4', '#a16a48', '#347ca1', '#cc6548', '#6964b6', '#42826b', '#b45172'];

function Tile({ name, index = 0, label = false }: { name: string; index?: number; label?: boolean }) {
  const Glyph = name === 'Gmail' ? Mail : name === 'Slack' ? MessageCircle : name === 'Google Drive' ? FileText : null;
  return <span className="cl-art-mark" title={name} style={css({ '--mark-ink': colors[index % colors.length] })}>{Glyph ? <Glyph size={19} aria-hidden="true" /> : <b>{name === 'Google Drive' ? 'G' : name.slice(0, 1)}</b>}{label && <span>{name}</span>}</span>;
}
function Hub({ children, beam = true }: { children?: ReactNode; beam?: boolean }) {
  return <div className="cl-art-hub">{children ?? <Sparkles size={28} />}{beam && <BorderBeam duration={8} />}</div>;
}
function Figure({ label, className = '', children }: { label: string; className?: string; children: ReactNode }) {
  return <div role="img" aria-label={label} className={`cl-art-figure ${className}`}>{children}</div>;
}
function Lines({ paths, className = '' }: { paths: string[]; className?: string }) {
  return <DrawPath trigger="mount" duration={1.1} className={`cl-art-lines ${className}`} viewBox="0 0 360 240" preserveAspectRatio="none" aria-hidden="true">{paths.map(d => <path key={d} d={d} />)}</DrawPath>;
}
function Portrait({ name, index }: { name: string; index: number }) {
  const skin = ['#ad644f', '#edb285', '#bd7956'][index];
  return <svg className="cl-art-portrait" role="img" aria-label={name} viewBox="0 0 48 48"><path fill={['#ffdfbc', '#cce8f3', '#e6dcf6'][index]} d="M0 0h48v48H0z"/><path fill={colors[index]} d="M4 48c0-19 40-19 40 0z"/><ellipse fill={skin} cx="24" cy="22" rx="11" ry="15"/><path fill="#362625" d={['M13 26C4 8 19 1 26 7c10-2 14 6 10 19l-3-7c-7 0-9-3-11-6-2 5-5 6-9 7z','M13 24C9 14 12 7 18 7c5-6 12-4 15 0 6 2 7 12 2 17l-2-9c-7 4-13 4-19 2z','M12 30C2 14 14 2 24 6c10-4 20 8 13 24l-2-11c-6 2-13 1-18-3z'][index]}/><path d="M20 23h.1m7.9 0h.1m-7 6q3 3 6 0" stroke="#382828" strokeWidth="1.3" strokeLinecap="round" fill="none"/></svg>;
}
function AgentTeam() {
  return <Figure label="A prompt delegates work to three agents" className="cl-art-agents">
    <Lines paths={['M180 58v43Q180 119 160 119H85Q62 119 62 145v35', 'M180 58v122', 'M180 58v43Q180 119 200 119h75Q298 119 298 145v35']} />
    <div className="cl-art-prompt"><Typewriter text={['Build an outbound team', 'Find and qualify new leads']} /><ArrowUp size={20} /></div>
    <div className="cl-art-faces">{['Scout', 'Qualifier', 'Coordinator'].map((name, i) => <div key={name}><Portrait name={name} index={i} /><strong>{name}</strong><small>{['LinkedIn', 'HubSpot · Salesforce', 'Gmail · Slack'][i]}</small></div>)}</div>
  </Figure>;
}

const covers = [ ['First Light', '#792f41', '#ffd185', '#dc7565', '#471e37'], ['Tidal Study', '#1a4d72', '#d8f2d6', '#46a3aa', '#13365b'], ['Dune Signal', '#c3643e', '#ffe1a0', '#ed9a5b', '#6f372e'], ['Blue Hour', '#42356d', '#f7d3ee', '#9082b7', '#242747'], ['Field Notes', '#365953', '#e6efaf', '#82ab80', '#253a36'] ];
function CoverFlow() {
  const [active, setActive] = useState(2);
  const ref = useRef<HTMLDivElement>(null);
  const start = useRef<number | null>(null);
  const lastWheel = useRef(0);
  const move = (by: number) => setActive(i => Math.max(0, Math.min(covers.length - 1, i + by)));
  useGSAP(() => {
    if (!ref.current) return;
    const scale = motionScale(ref.current);
    Array.from(ref.current.children).forEach((node, i) => {
      const offset = i - active;
      gsap.to(node, { duration: scale ? .38 : 0, ease: 'cue', xPercent: offset * 53, rotateY: offset === 0 ? 0 : -Math.sign(offset) * 38, scale: offset === 0 ? 1 : .77, zIndex: 9 - Math.abs(offset), overwrite: true });
    });
  }, { scope: ref, dependencies: [active] });
  return <section aria-label="Landscape studies" tabIndex={0} className="cl-art-cover" onKeyDown={e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); move(e.key === 'ArrowLeft' ? -1 : 1); } }}>
    <div className="cl-art-cover-stage" ref={ref} onPointerDown={e => { start.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerCancel={() => { start.current = null; }} onPointerUp={e => { if (start.current !== null && Math.abs(start.current - e.clientX) > 30) move(start.current > e.clientX ? 1 : -1); else if (start.current !== null) { const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-cover]'); if (hit) setActive(Number(hit.dataset.cover)); } start.current = null; }} onWheel={e => { if (Math.abs(e.deltaX) > 12 && Date.now() - lastWheel.current > 280) { lastWheel.current = Date.now(); move(Math.sign(e.deltaX)); } }}>
      {covers.map(([name, sky, sun, ridge, land], i) => <div key={name} data-cover={i}><TiltCard glare={false}><svg aria-hidden="true" viewBox="0 0 240 240"><path fill={sky} d="M0 0h240v240H0z"/><circle cx={76 + 22 * i} cy={90 - 7 * (i % 3)} r="44" fill={sun}/><path fill={ridge} d="M0 137 63 109l43 27 38-15 96 30v89H0z"/><path fill={land} d="M0 187l51-29 48 23 65-27 76 17v69H0z"/><path fill="none" stroke={sun} opacity=".55" d="M16 16h208v208H16zM99 203h42m-34 6h26"/></svg></TiltCard></div>)}
    </div>
    <footer><Button size="icon" variant="outline" aria-label="Previous" disabled={!active} onClick={() => move(-1)}><ChevronLeft /></Button><div role="status"><strong>{covers[active][0]}</strong><small>Landscape Studies · Vol. {active + 1} / {covers.length}</small></div><Button size="icon" variant="outline" aria-label="Next" disabled={active === covers.length - 1} onClick={() => move(1)}><ChevronRight /></Button></footer>
  </section>;
}

function Bars({ count = 3 }: { count?: number }) { return <span className="cl-art-bars" aria-hidden="true">{Array.from({ length: count }, (_, i) => <i key={i} style={{ width: `${[86, 63, 72, 45][i % 4]}%` }} />)}</span>; }
function EmptyCalendar() {
  return <Figure label="Empty calendar with no meetings available" className="cl-art-calendar">
    <div className="cl-art-calendar-card"><div className="cl-art-calendar-top"><CalendarDays size={18}/> Calendar <span>0 booked</span></div><Bars count={4}/><div className="cl-art-unavailable"><CalendarDays size={15}/> Not available</div><BorderBeam color="#a2a1b0" duration={9} /></div>
  </Figure>;
}
function EnrichmentOrbit() {
  return <Figure label="A lead record surrounded by enrichment data" className="cl-art-orbits cl-art-enrichment">
    <Orbit radius={91} duration={19}><Tile name="Company"/><Tile name="Email" index={2}/><Tile name="Score" index={3}/><Tile name="Location" index={5}/></Orbit><Hub><Database size={26} /></Hub>
  </Figure>;
}
function Mascot({ frost }: { frost?: boolean }) {
  const id = useId();
  return <Figure label={frost ? 'Frosted blue cloud mascot' : 'Glowing orange cloud mascot'} className={`cl-art-mascot ${frost ? 'cl-art-frost' : 'cl-art-glow'}`}>
    <div className="cl-art-cloud-frame"><BorderBeam color={frost ? '#6ea9ed' : '#ed8d48'} duration={9}/><svg aria-hidden="true" viewBox="0 0 200 180">
      <defs><linearGradient id={id} x2=".3" y2="1"><stop stopColor={frost ? '#f0fbff' : '#fff0b5'}/><stop offset="1" stopColor={frost ? '#5ca4ec' : '#ed7543'}/></linearGradient></defs>
      <ellipse cx="100" cy="150" rx="49" ry="7" fill="currentColor" opacity=".14"/>
      <path d="M55 131a30 30 0 0 1-3-60c3-17 18-32 37-33 21-2 37 9 44 28 21-2 40 13 40 32 0 20-14 33-35 33Z" fill={`url(#${id})`} stroke="white" strokeOpacity=".48"/>
      <path d="M54 84c12-5 15-22 28-28M119 55c4 3 8 8 9 13" fill="none" stroke="white" strokeOpacity=".62" strokeWidth="3" strokeLinecap="round"/>
      <ellipse cx="86" cy="103" rx="3.7" ry="6" fill="#262e43"/><ellipse cx="113" cy="103" rx="3.7" ry="6" fill="#262e43"/><path d="M96 112q4 4 8 0" fill="none" stroke="#262e43" strokeWidth="1.6" strokeLinecap="round"/>
    </svg></div>
  </Figure>;
}
function GhostedChat() {
  return <Figure label="Three outreach messages are left on read" className="cl-art-chat"><div className="cl-art-chat-thread"><div className="cl-art-chat-contact"><MessageCircle size={16}/> Messages</div><p>Hey! Do you have a minute?</p><p>Just following up on my last note.</p><p><Typewriter text="Hello?" loop={false} cursor={false}/></p><small>Read · 10:42 AM</small><div className="cl-art-chat-reply">···</div></div></Figure>;
}

function IntegrationBeam() {
  const names = tools.slice(0, 6);
  const [off, setOff] = useState<Set<string>>(() => new Set());
  const positions = [[12, 18], [12, 50], [12, 82], [88, 18], [88, 50], [88, 82]];
  const wires = ['M43 43h57Q126 43 126 83t54 37','M43 120h137','M43 197h57Q126 197 126 157t54-37','M317 43h-57Q234 43 234 83t-54 37','M317 120H180','M317 197h-57Q234 197 234 157t-54-37'];
  return <div className="cl-art-figure cl-art-connections" role="group" aria-label="Acme integration connections">
    <DrawPath trigger="mount" className="cl-art-lines" viewBox="0 0 360 240" preserveAspectRatio="none" aria-hidden="true">{wires.map((d, i) => <path key={d} d={d} opacity={off.has(names[i]) ? .2 : 1}/>)}</DrawPath>
    <Hub><Plug size={26}/></Hub>
    {names.map((name, i) => <Button key={name} className="cl-art-connection" size="icon" variant="outline" aria-label={`${name}, ${off.has(name) ? 'paused' : 'connected'}`} aria-pressed={!off.has(name)} style={{ left: `${positions[i][0]}%`, top: `${positions[i][1]}%` }} onClick={() => setOff(current => { const next = new Set(current); if (next.has(name)) next.delete(name); else next.add(name); return next; })}><Tile name={name} index={i}/></Button>)}
  </div>;
}
function IntegrationGrid() {
  const columns = [[2, 3, 4, 5, 6, 7, 8], [1, 2, 3, 4, 6, 7, 8, 9], [2, 3, 4, 5, 6, 7, 8]];
  const slots = columns.flatMap((row, i) => row.map(col => `${i + 1} / ${col}`));
  return <Figure label="Acme at the center of a grid of 22 integrations" className="cl-art-grid"><FlipGrid className="cl-art-integrations-grid">{tools.map((name, i) => <FlipGridItem key={name} id={name} style={{ gridArea: slots[i] }}><Tile name={name} index={i}/></FlipGridItem>)}<FlipGridItem id="hub" className="cl-art-grid-hub"><Hub/></FlipGridItem></FlipGrid></Figure>;
}

const layers = [['Triggered by events', 'Webhooks'], ['Grounded in your data', 'Context'], ['Connected to your apps', 'APIs'], ['Works with any model', 'Routing'], ['Traced at every step', 'Logs']];
function LayerStack() {
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  useGSAP(() => {
    const layer = ref.current?.children[active];
    if (layer && motionScale(layer)) gsap.fromTo(layer, { y: 8 }, { y: 0, duration: .45, ease: 'cue', overwrite: true });
  }, { scope: ref, dependencies: [active] });
  return <div className="cl-art-layer"><div className="cl-art-layer-pile" ref={ref} aria-hidden="true">{layers.map(([, hint], i) => <span key={hint} data-active={i === active} style={{ top: `${i * 16}%` }}>{i === active && <Zap size={22}/>}</span>)}</div>
    <div role="tablist" aria-label="Layers" aria-orientation="vertical">{layers.map(([title, hint], i) => <Button key={title} ref={el => { tabs.current[i] = el; }} role="tab" aria-selected={i === active} tabIndex={i === active ? 0 : -1} variant={i === active ? 'outline' : 'ghost'} onClick={() => setActive(i)} onKeyDown={e => { const next = e.key === 'ArrowDown' ? (i + 1) % layers.length : e.key === 'ArrowUp' ? (i + layers.length - 1) % layers.length : e.key === 'Home' ? 0 : e.key === 'End' ? layers.length - 1 : null; if (next !== null) { e.preventDefault(); setActive(next); tabs.current[next]?.focus(); } }}><strong>{title}</strong><small>{hint}</small></Button>)}</div>
  </div>;
}
function LeadSourcing() {
  return <Figure label="Leads flow from Gmail, LinkedIn and HubSpot into a shared record" className="cl-art-leads"><Lines paths={['M58 55v47Q58 125 83 125h65Q180 125 180 161','M180 55v106','M302 55v47Q302 125 277 125h-65Q180 125 180 161']}/><div className="cl-art-lead-tools">{['Gmail', 'LinkedIn', 'HubSpot'].map((name, i) => <Tile name={name} index={i} key={name}/>)}</div><div className="cl-art-lead-record"><FileText size={24}/><Bars/><BorderBeam duration={6}/></div></Figure>;
}
function LogoCluster() {
  return <Figure label="A cluster of integration logos around Acme" className="cl-art-orbits cl-art-cluster"><Orbit radius={104} duration={42} path={false}>{tools.slice(0, 6).map((name, i) => <Tile key={name} name={name} index={i}/>)}</Orbit><Orbit radius={51} reverse duration={32} path={false}>{tools.slice(6, 9).map((name, i) => <Tile key={name} name={name} index={i + 6}/>)}</Orbit><Hub><Network size={23}/></Hub></Figure>;
}
function ModelOrbit() {
  return <Figure label="A gateway surrounded by AI models" className="cl-art-orbits cl-art-model-orbit"><Orbit radius={107} duration={29}>{models.map((name, i) => <Tile key={name} name={name} index={i}/>)}</Orbit><div className="cl-art-inner-ring"/><Hub><Sparkles size={22}/></Hub><span className="cl-art-orbit-caption">MODEL GATEWAY</span></Figure>;
}
function ModelWheel() {
  const [active, setActive] = useState(0);
  const press = useRef<number | null>(null);
  const last = useRef(0);
  const adjust = (by: number) => setActive(i => (i + by + models.length) % models.length);
  const drum = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    if (!drum.current || !motionScale(drum.current)) return;
    gsap.fromTo(drum.current.children, { y: 7, opacity: .48 }, { y: 0, opacity: 1, stagger: .025, duration: .28, ease: 'cue' });
  }, { scope: drum, dependencies: [active], revertOnUpdate: true });
  return <div className="cl-art-wheel" role="group" aria-label="Model wheel" tabIndex={0} onKeyDown={e => { if (['ArrowUp','ArrowDown'].includes(e.key)) { e.preventDefault(); adjust(e.key === 'ArrowUp' ? -1 : 1); } }} onPointerDown={e => { press.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerCancel={() => { press.current = null; }} onPointerUp={e => { if (press.current !== null && Math.abs(e.clientY - press.current) > 18) adjust(Math.sign(press.current - e.clientY)); press.current = null; }} onWheel={e => { if (Math.abs(e.deltaY) > 10 && Date.now() - last.current > 220) { last.current = Date.now(); adjust(Math.sign(e.deltaY)); } }}>
    <div ref={drum} aria-hidden="true">{[-2,-1,0,1,2].map(offset => { const i = (active + offset + models.length) % models.length; return <div key={offset} data-center={offset === 0} style={css({ '--wheel-size': 1 - Math.abs(offset) * .11 })}><Tile name={models[i]} label index={i}/>{offset === 0 && <BorderBeam duration={7}/>}</div>; })}</div><div role="status" className="sr-only">{models[active]}</div>
  </div>;
}

const regions = [
  ['dach', 'DACH', 'Map of the DACH region: Germany, Austria and Switzerland', 'M154 29l19-5 10 13 20-2 7 15 15-3 1 20 13 9-10 18 10 20-17 15-10 27 11 13 26-6 17 9 11 15-13 17-25 2-18-6-16 10-29-5-18-15-16 3-12-13-19 5-13-17 12-13 18-1 11-15-1-18-14-14 1-15-11-16 11-11 14 2-1-17z'],
  ['us', 'United States', 'Map of the United States', 'M45 60l40 12 28 1 63 7 17 8 14-12 16 13 18-3 9-15 27-9 14-20 11 2 6 21-13 14-13 30-13 13-2 16-24 17 3 23-8 10-17-28-35 7-14 19-17-4-13-22-18 5-25-23-30-5-23-30-11-32z'],
  ['cn', 'China', 'Map of China', 'M53 103l31-10 17-23 24 6 20 23 21-5 15 13 24-12 10-24 22-3 13-35 22 3 9 18 26 6-5 25-24 14-15 16 8 15-6 22-27 21-26 7-14 23-21-11-19 3-22-24-35-4-17-22-16-5z'],
  ['in', 'India', 'Map of India', 'M137 35l25-8 21 15 21 9-4 22 13 14 11 17 22-1 18-18 18 6-12 27-22 7-12 16-16-15-18 2-12 32-25 39-15 16-12-24-15-41-8-18-17-7-13-18 18-12 10-23 15-11z'],
  ['br', 'Brazil', 'Map of Brazil', 'M95 70l17-9 19 1 9-20 24 9 17-10 17 10 8 16 31 11 24 4 14 20-12 28-15 21-9 33-25 9-17 21-14-10-2-19-17-10-12-20-14-4 1-17-24-14-22-2-14-19z'],
  ['jp', 'Japan', 'Map of Japan', 'M256 22l7 17 18 8-7 15-15-3-9 14-11-5 4-20-9-10z M235 64l12 12-8 33-14 22-21 10-8 22-22 10-28-5-18 12-13-9 18-19 28-6 15-17 25-13 15-21 5-19z M111 169l14 15-7 23-17 11-12-16 13-17z M148 181l24-8 10 7-12 12-25 2z'],
];
function RegionDach() {
  const [region, setRegion] = useState('dach');
  const [, , label, path] = regions.find(item => item[0] === region)!;
  return <div className="cl-art-map"><label>Region <select aria-label="Select a region" value={region} onChange={e => setRegion(e.target.value)}>{regions.map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label><DrawPath key={region} trigger="mount" duration={1.15} viewBox="0 0 360 240" role="img" aria-label={label}><path d={path} fill="var(--art-map-fill)" stroke="var(--signal)" strokeWidth="2"/>{region === 'dach' && <path d="M124 172l24 5 18-10 23 12 28-9m-51-3 6 19-5 14" stroke="var(--signal)" opacity=".55"/>}</DrawPath></div>;
}
function SideFolder() {
  return <Figure label="A folder holding three documents" className="cl-art-folder"><TiltCard className="cl-art-folder-tilt"><div className="cl-art-folder-back"/><div className="cl-art-documents">{[0,1,2].map(i => <div key={i}><FileText size={20}/><Bars count={4}/></div>)}</div><div className="cl-art-folder-front"><BorderBeam color="#8eb4e9" duration={10}/></div></TiltCard></Figure>;
}
function TabOverload() {
  return <Figure label="Multiple overlapping browser windows" className="cl-art-tabs"><TiltCard className="cl-art-tab-stack" glare={false}>{[0,1,2].map(i => <div className="cl-art-window" key={i} style={css({ '--window-i': i })}><span>● ● ●</span><div><Bars count={4}/><aside /></div>{i === 2 && <BorderBeam color="#a288c9" duration={10}/>}</div>)}</TiltCard></Figure>;
}
function TeamInvite() {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    const guest = ref.current?.querySelector('[data-guest]');
    if (guest && motionScale(guest)) gsap.fromTo(guest, { y: 25, opacity: .45 }, { y: 0, opacity: 1, duration: 1.2, repeat: -1, repeatDelay: 2.8, yoyo: true, ease: 'cue' });
  }, { scope: ref });
  return <Figure label="Iris joins Maya and Noah in a shared workspace" className="cl-art-invite"><div className="cl-art-invite-scene" ref={ref}><Lines paths={['M66 87Q66 132 180 132T294 87','M180 132v45']}/><div className="cl-art-invite-row">{['Maya', 'Noah'].map((name, i) => <div key={name}><Portrait name={name} index={i}/><strong>{name}</strong></div>)}</div><div className="cl-art-guest" data-guest><Portrait name="Iris" index={2}/><strong>Iris</strong><BorderBeam duration={6}/></div></div></Figure>;
}

const brands = [
  ['Alder Signal', '#4e8c6b', 'M12 2 3 20h18L12 2Zm0 7 4 8H8l4-8Z'],
  ['Copper Kite', '#bb663e', 'm12 2 9 9-9 11L3 11l9-9Zm0 4-5 5 5 6 5-6-5-5Z'],
  ['Harbor Fold', '#45859d', 'M3 5h18v14h-5l-4-4-4 4H3V5Zm4 4v5l5-4 5 4V9H7Z'],
  ['Fern Circuit', '#627b43', 'M12 2a10 10 0 1 0 10 10H12V2Zm2 0v8h8a10 10 0 0 0-8-8Z'],
  ['Loam Atlas', '#9c7545', 'M3 8 12 3l9 5-9 5-9-5Zm0 5 9 5 9-5v3l-9 5-9-5v-3Z'],
  ['Morrow Loom', '#8e6592', 'M3 4h4l5 9 5-9h4v16h-4V11l-5 9-5-9v9H3V4Z'],
];
const quotes = [
  ['The release checklist used to live in three places. Now the team knows exactly where to look.', 'Robin Vale', 'Design Lead', 5],
  ['We can hand off work without writing a second brief.', 'Jo Park', 'Producer', 0],
  ['The small details matter. I can find the source of a decision without leaving the project.', 'Mika Chen', 'Engineer', 0],
  ['New collaborators can find their first task without waiting for a kickoff call.', 'Sam Ortiz', 'Studio Lead', 5],
  ['A quieter place to plan a busy week.', 'Ari Mercer', 'Editor', 0],
  ['The notes and the work stay together, so reviewing a change takes one conversation instead of four.', 'Kit Rao', 'Researcher', 4],
] as const;

// The vendored component owns the loop. The block coordinates pause, visibility and drag on that tween.
function Loop({ children, paused, reverse, vertical, label }: { children: ReactNode; paused: boolean; reverse?: boolean; vertical?: boolean; label: string }) {
  const root = useRef<HTMLDivElement>(null);
  const hover = useRef(false);
  const focus = useRef(false);
  const visible = useRef(true);
  const drag = useRef<{ pointer: number; start: number; phase: number; distance: number } | null>(null);
  const tween = () => {
    const track = root.current?.querySelector('[data-slot="marquee-track"]');
    return track ? gsap.getTweensOf(track).find(t => t.repeat() === -1) : undefined;
  };
  const sync = () => tween()?.paused(paused || hover.current || focus.current || !visible.current || drag.current !== null);
  useEffect(() => { sync(); }, [paused]);
  useEffect(() => {
    if (!root.current) return;
    const observer = new IntersectionObserver(([entry]) => { visible.current = entry.isIntersecting; sync(); });
    observer.observe(root.current);
    return () => observer.disconnect();
  }, [paused]);
  return <div ref={root} className={vertical ? 'cl-art-vertical-loop' : 'cl-art-horizontal-loop'}>
    <Marquee reverse={reverse} speed={vertical ? 24 : 36} gap={vertical ? '12px' : '30px'} fade={false} tabIndex={0} role="group" aria-label={label}
      onFocus={() => { focus.current = true; sync(); }} onBlur={() => { focus.current = false; sync(); }}
      onPointerEnter={e => { if (e.pointerType === 'mouse') { hover.current = true; sync(); } }} onPointerLeave={() => { hover.current = false; sync(); }}
      onPointerDown={e => { const loop = tween(); if (!loop || vertical) return; drag.current = { pointer: e.pointerId, start: e.clientX, phase: loop.progress(), distance: loop.duration() * 36 }; e.currentTarget.setPointerCapture(e.pointerId); sync(); }}
      onPointerMove={e => { const held = drag.current; if (!held || held.pointer !== e.pointerId) return; const phase = held.phase + (e.clientX - held.start) * (reverse ? 1 : -1) / held.distance; tween()?.progress((phase % 1 + 1) % 1); }}
      onLostPointerCapture={() => { drag.current = null; sync(); }}>
      {children}
    </Marquee>
  </div>;
}
function Block({ wall = false }: { wall?: boolean }) {
  const [paused, setPaused] = useState(false);
  const label = wall ? 'wall' : 'marquee';
  return <section className={`cl-art-block ${wall ? 'cl-art-wall' : ''}`} aria-label={wall ? 'Sample testimonials' : 'Fictional brand logos'}>
    <p>{wall ? 'Fictional testimonials. Hover or focus a column to read.' : 'Fictional brands. Hover, focus, or drag the strip.'}</p>
    <div className="cl-art-block-loops">{(wall ? [0,1,2] : [0,1]).map(row => <Loop key={row} paused={paused} vertical={wall} reverse={row % 2 === 1} label={`${wall ? 'Testimonial column' : 'Logo row'} ${row + 1}`}>
      {wall ? quotes.map((_, index) => (index + row * 2) % quotes.length).map(i => {
        const [quote, name, role, rating] = quotes[i];
        return <article className="cl-art-quote" key={name}>{rating > 0 && <span aria-label={`${rating} out of 5 stars`}>{'★'.repeat(rating)}</span>}<blockquote>{quote}</blockquote><strong>{name}</strong><small>{role} · {brands[i][0]}</small></article>;
      }) : (row ? [...brands.slice(3), ...brands.slice(0, 3)] : brands).map(([name, color, mark]) => <span className="cl-art-brand" key={name} style={css({ '--brand': color })}><svg viewBox="0 0 24 24" fill="currentColor"><path d={mark} fillRule="evenodd"/></svg>{name}</span>)}
    </Loop>)}</div>
    <Button size="sm" variant="outline" className="cl-art-pause" onClick={() => setPaused(p => !p)}>{paused ? 'Resume' : 'Pause'} {label}</Button>
  </section>;
}

const views: Record<string, ComponentType> = {
  'agent-team': AgentTeam, 'cover-flow': CoverFlow, 'empty-calendar': EmptyCalendar, 'enrichment-orbit': EnrichmentOrbit,
  'frost-cloud': () => <Mascot frost/>, 'ghosted-chat': GhostedChat, 'glow-cloud': Mascot, 'integration-beam': IntegrationBeam,
  'integration-grid': IntegrationGrid, 'layer-stack': LayerStack, 'lead-sourcing': LeadSourcing, 'logo-cluster': LogoCluster,
  'model-orbit': ModelOrbit, 'model-wheel': ModelWheel, 'region-dach': RegionDach, 'side-folder': SideFolder,
  'tab-overload': TabOverload, 'team-invite': TeamInvite, 'logo-marquee': Block, 'testimonial-wall': () => <Block wall/>,
};

export default Object.fromEntries(Object.entries(views).map(([slug, View]) => [slug, (props: Props) => <Art {...props} View={View}/>]));

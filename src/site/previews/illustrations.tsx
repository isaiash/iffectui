import type { AgentTeamProps } from '../../../vendor/affectui/illustrations/agent-team';
import type { TeamInviteProps } from '../../../vendor/affectui/illustrations/team-invite';

type PreviewProps = { ui: Record<string, any>; theme: 'light' | 'dark' };

function svgImage(contents: string, size: number) {
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">${contents}</svg>`,
  )}`;
}

function portrait(background: string, skin: string, shirt: string, hair: string, hairstyle: string) {
  return svgImage(`
    <path fill="${background}" d="M0 0h96v96H0z"/>
    <path fill="${shirt}" d="M7 96c1-17 15-27 31-28h20c16 1 30 11 31 28z"/>
    <path fill="${skin}" d="M40 57h16v15c0 9-16 9-16 0z"/>
    <ellipse fill="${skin}" cx="48" cy="45" rx="21" ry="26"/>
    <path fill="${hair}" d="${hairstyle}"/>
    <path fill="none" stroke="#302429" stroke-width="2.5" stroke-linecap="round" d="M40 47h.2m15.8 0h.2m-14 12q6 5 12 0"/>
  `, 96);
}

const avatars = [
  { name: 'Maya', src: portrait('#ffdfbc', '#ad644f', '#3f467b', '#332328', 'M24 49C14 12 44 7 54 15c17-3 27 11 18 37l-5-12c-12-1-18-6-21-13-4 9-12 14-19 15z') },
  { name: 'Noah', src: portrait('#cce8f3', '#edb285', '#2d675f', '#49302c', 'M27 47C19 35 21 19 34 17c6-9 22-9 28 0 11 1 15 15 7 29l-4-16c-13 7-23 7-34 2z') },
  { name: 'Iris', src: portrait('#e6dcf6', '#bd7956', '#944869', '#282027', 'M27 53c-11-4-12-27-1-35 4-11 17-12 23-8 11-4 25 4 26 16 9 7 5 20-6 26V36c-12 4-26 2-34-5l-8 10z') },
] satisfies [{ name: string; src: string }, { name: string; src: string }, { name: string; src: string }];

const members = [
  { role: 'Scout', avatar: avatars[0].src, tools: ['linkedin'] },
  { role: 'Qualifier', avatar: avatars[1].src, tools: ['hubspot', 'salesforce'] },
  { role: 'Coordinator', avatar: avatars[2].src, tools: ['gmail', 'slack'] },
];

const covers = [
  { title: 'First Light', sky: '#792f41', sun: '#ffd185', ridge: '#dc7565', land: '#471e37' },
  { title: 'Tidal Study', sky: '#1a4d72', sun: '#d8f2d6', ridge: '#46a3aa', land: '#13365b' },
  { title: 'Dune Signal', sky: '#c3643e', sun: '#ffe1a0', ridge: '#ed9a5b', land: '#6f372e' },
  { title: 'Blue Hour', sky: '#42356d', sun: '#f7d3ee', ridge: '#9082b7', land: '#242747' },
  { title: 'Field Notes', sky: '#365953', sun: '#e6efaf', ridge: '#82ab80', land: '#253a36' },
].map(({ title, sky, sun, ridge, land }, i) => ({
  id: i,
  title,
  subtitle: `Landscape Studies · Vol. ${i + 1}`,
  image: svgImage(`
    <path fill="${sky}" d="M0 0h240v240H0z"/>
    <circle cx="${76 + 22 * i}" cy="${90 - 7 * (i % 3)}" r="44" fill="${sun}"/>
    <path fill="${ridge}" d="M0 137 63 109l43 27 38-15 96 30v89H0z"/>
    <path fill="${land}" d="M0 187l51-29 48 23 65-27 76 17v69H0z"/>
    <path fill="none" stroke="${sun}" opacity=".55" d="M16 16h208v208H16zM99 203h42m-34 6h26"/>
  `, 240),
  alt: `${title} abstract landscape artwork`,
}));

const previews: Record<string, ComponentType<PreviewProps>> = {
  'agent-team': ({ ui: { AgentTeam } }) => <AgentTeam members={members} />,
  'cover-flow': ({ ui: { CoverFlow } }) => <CoverFlow items={covers} itemWidth={216} itemHeight={216} />,
  'empty-calendar': ({ ui: { EmptyCalendar } }) => <EmptyCalendar />,
  'enrichment-orbit': ({ ui: { EnrichmentOrbit } }) => <EnrichmentOrbit />,
  'frost-cloud': ({ ui: { FrostCloud } }) => <FrostCloud className="" />,
  'ghosted-chat': ({ ui: { GhostedChat } }) => <GhostedChat />,
  'glow-cloud': ({ ui: { GlowCloud } }) => <GlowCloud color="orange" />,
  'integration-beam': ({ ui: { IntegrationBeam } }) => <IntegrationBeam />,
  'integration-grid': ({ ui: { IntegrationGrid } }) => <IntegrationGrid />,
  'layer-stack': ({ ui: { LayerStack } }) => <LayerStack />,
  'lead-sourcing': ({ ui: { LeadSourcing } }) => <LeadSourcing />,
  'logo-cluster': ({ ui: { LogoCluster } }) => <LogoCluster />,
  'model-orbit': ({ ui: { ModelOrbit } }) => <ModelOrbit />,
  'model-wheel': ({ ui: { ModelWheel } }) => <ModelWheel />,
  'region-dach': ({ ui: { RegionDach } }) => <RegionDach />,
  'side-folder': ({ ui: { SideFolder } }) => <SideFolder />,
  'tab-overload': ({ ui: { TabOverload } }) => <TabOverload />,
  'team-invite': ({ ui: { TeamInvite } }) => <TeamInvite avatars={avatars} />,
};

export default previews;

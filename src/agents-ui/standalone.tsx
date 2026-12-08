// Static build of the showcase (hash routing), for hosting the built files anywhere: `npx vite build -c vite.showcase.mjs`
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
(window as any).__AUI_HASH__ = true;
import('./app').then(({ AgentsApp }) => createRoot(document.getElementById('root')!).render(createElement(AgentsApp)));

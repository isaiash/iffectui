// Route-level split so the agents showcase does not load the legacy site's global CSS.
if (location.pathname.startsWith('/agents-dashboard')) {
  Promise.all([import('react-dom/client'), import('./agents-dashboard/app'), import('react')]).then(([{ createRoot }, { DashboardApp }, React]) => {
    document.title = 'agents-dashboard';
    createRoot(document.getElementById('root')!).render(React.createElement(DashboardApp));
  });
} else if (location.pathname.startsWith('/agents-ui')) {
  Promise.all([import('react-dom/client'), import('./agents-ui/app'), import('react')]).then(([{ createRoot }, { AgentsApp }, React]) => {
    createRoot(document.getElementById('root')!).render(React.createElement(AgentsApp));
  });
} else {
  import('./main');
}

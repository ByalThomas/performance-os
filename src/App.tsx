import { useEffect, useState } from 'react';
import { createDemoState, type DemoState } from './demo-data/demoState';
import { About } from './pages/About';
import type { PageProps } from './pages/context';
import { Goals } from './pages/Goals';
import { Overview } from './pages/Overview';
import { Progression } from './pages/Progression';
import { Review } from './pages/Review';
import { SyncLab } from './pages/SyncLab';
import { Workouts } from './pages/Workouts';

const TABS = [
  { id: 'overview', label: 'Overview', Page: Overview },
  { id: 'progression', label: 'Progression', Page: Progression },
  { id: 'goals', label: 'Goals', Page: Goals },
  { id: 'workouts', label: 'Workouts', Page: Workouts },
  { id: 'review', label: 'Weekly review', Page: Review },
  { id: 'sync', label: 'Sync Lab', Page: SyncLab },
  { id: 'about', label: 'About', Page: About },
] as const;
type TabId = (typeof TABS)[number]['id'];

const fromHash = (): TabId => {
  const h = window.location.hash.slice(1);
  return (TABS.find((t) => t.id === h)?.id ?? 'overview') as TabId;
};

export default function App() {
  const [state, setState] = useState<DemoState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [tab, setTab] = useState<TabId>(fromHash);

  useEffect(() => {
    createDemoState().then(setState, (e: unknown) => setError(e instanceof Error ? e.message : String(e)));
    const onHash = () => setTab(fromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = (id: TabId) => {
    window.history.pushState(null, "", `#${id}`);
    setTab(id);
  };

  const current = TABS.find((t) => t.id === tab)!;
  const props: PageProps | null = state ? { state, version, refresh: () => setVersion((v) => v + 1) } : null;

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <div className="banner" role="note">
        Demo mode: all data is synthetic and all integrations are simulated. No real accounts or personal data.
      </div>
      <header className="top">
        <div className="brand">
          <strong>Performance OS</strong>
          <span className="muted small">Public showcase</span>
        </div>
      </header>
      <nav className="tabs" aria-label="Sections">
        <div role="tablist" style={{ display: 'flex', gap: 4 }}>
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={t.id === tab} aria-controls="main" onClick={() => go(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
      </nav>
      <main id="main" role="tabpanel" tabIndex={-1}>
        {error ? (
          <p role="alert">The demo failed to load: {error}</p>
        ) : !props ? (
          <p aria-busy="true">Generating synthetic data and running the first sync…</p>
        ) : (
          <current.Page {...props} />
        )}
      </main>
      <footer>Synthetic demo data · © Byal Thomas · All rights reserved</footer>
    </>
  );
}

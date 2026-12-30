import { useCallback, useEffect, useState } from 'react';
import { createDemoState, type DemoState } from './demo-data/demoState';
import { About } from './pages/About';
import { Achievements } from './pages/Achievements';
import { Architecture } from './pages/Architecture';
import { Block } from './pages/Block';
import type { PageProps } from './pages/context';
import { Goals } from './pages/Goals';
import { Overview } from './pages/Overview';
import { Progression } from './pages/Progression';
import { Registry } from './pages/Registry';
import { Review } from './pages/Review';
import { Skills } from './pages/Skills';
import { Start } from './pages/Start';
import { SyncLab } from './pages/SyncLab';
import { Workouts } from './pages/Workouts';
import { TOUR } from './tour';

interface Tab {
  id: string;
  label: string;
  Page: (p: PageProps) => React.JSX.Element;
}

const GROUPS: { label: string; tabs: Tab[] }[] = [
  {
    label: 'Product',
    tabs: [
      { id: 'start', label: 'Start', Page: Start },
      { id: 'overview', label: 'Dashboard', Page: Overview },
      { id: 'achievements', label: 'Achievements', Page: Achievements },
      { id: 'block', label: 'Block', Page: Block },
      { id: 'skills', label: 'Skills', Page: Skills },
      { id: 'progression', label: 'Progression', Page: Progression },
      { id: 'goals', label: 'Goals', Page: Goals },
      { id: 'workouts', label: 'Workouts', Page: Workouts },
      { id: 'review', label: 'Review', Page: Review },
    ],
  },
  {
    label: 'Engineering',
    tabs: [
      { id: 'sync', label: 'Sync Lab', Page: SyncLab },
      { id: 'registry', label: 'Registry', Page: Registry },
      { id: 'architecture', label: 'Architecture', Page: Architecture },
      { id: 'about', label: 'About', Page: About },
    ],
  },
];

const TABS = GROUPS.flatMap((g) => g.tabs);
type TabId = string;

const fromHash = (): TabId => {
  const h = window.location.hash.slice(1);
  return TABS.find((t) => t.id === h)?.id ?? 'start';
};

export default function App() {
  const [state, setState] = useState<DemoState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [tab, setTab] = useState<TabId>(fromHash);
  const [tourStep, setTourStep] = useState<number | null>(null);

  const fetchState = useCallback(() => {
    createDemoState().then(setState, (e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);
  const retry = () => {
    setError(null);
    setState(null);
    fetchState();
  };

  useEffect(() => {
    fetchState();
    const onHash = () => setTab(fromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [fetchState]);

  const go = useCallback((id: string) => {
    const target = TABS.find((t) => t.id === id)?.id ?? 'start';
    window.history.pushState(null, '', `#${target}`);
    setTab(target);
    window.scrollTo?.({ top: 0 });
    document.getElementById('main')?.focus({ preventScroll: true });
  }, []);

  const startTour = useCallback(
    (step = 0) => {
      setTourStep(step);
      go(TOUR[step]!.page);
    },
    [go],
  );
  const endTour = () => setTourStep(null);

  const current = TABS.find((t) => t.id === tab)!;
  const props: PageProps | null = state ? { state, version, refresh: () => setVersion((v) => v + 1), go, startTour: () => startTour(0) } : null;
  const stop = tourStep === null ? null : TOUR[tourStep]!;

  return (
    <>
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('main')?.focus();
        }}
      >
        Skip to content
      </a>
      <div className="banner" role="note">
        Demo mode: all data is synthetic and all integrations are simulated. No real accounts or personal data.
      </div>
      <header className="top">
        <a className="brand" href="#start" onClick={(e) => (e.preventDefault(), go('start'))}>
          <span className="logo" aria-hidden="true">
            P
          </span>
          <span>
            <strong>Performance OS</strong>
            <span className="muted small"> · AI-built training data system</span>
          </span>
        </a>
        {tourStep === null && (
          <button className="btn primary" onClick={() => startTour(0)}>
            Take the 60-second tour
          </button>
        )}
      </header>
      <nav className="tabs" aria-label="Sections">
        {GROUPS.map((g) => (
          <div key={g.label} className="tab-group" role="group" aria-label={g.label}>
            <span className="group-label" aria-hidden="true">
              {g.label}
            </span>
            {g.tabs.map((t) => (
              <button key={t.id} aria-current={t.id === tab ? 'page' : undefined} onClick={() => go(t.id)}>
                {t.label}
              </button>
            ))}
          </div>
        ))}
      </nav>
      <div className="mobile-nav">
        <label>
          <span className="sr-only">Go to section</span>
          <select value={tab} onChange={(e) => go(e.target.value)} aria-label="Go to section">
            {GROUPS.map((g) => (
              <optgroup key={g.label} label={g.label}>
                {g.tabs.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
      </div>
      {stop && (
        <section className="tour" aria-label="Guided tour" aria-live="polite">
          <div className="tour-inner">
            <span className="tour-count">
              Tour {tourStep! + 1} of {TOUR.length}
            </span>
            <div>
              <strong>{stop.title}.</strong> {stop.text}
            </div>
            <div className="tour-actions">
              <button className="btn" onClick={() => startTour(tourStep! - 1)} disabled={tourStep === 0}>
                Back
              </button>
              {tourStep! < TOUR.length - 1 ? (
                <button className="btn primary" onClick={() => startTour(tourStep! + 1)}>
                  Next
                </button>
              ) : (
                <button className="btn primary" onClick={endTour}>
                  Finish
                </button>
              )}
              <button className="btn link" onClick={endTour}>
                End tour
              </button>
            </div>
          </div>
        </section>
      )}
      <main id="main" tabIndex={-1}>
        {error ? (
          <div className="card state-error" role="alert">
            <h1>The demo could not load</h1>
            <p>{error}</p>
            <button className="btn primary" onClick={retry}>
              Try again
            </button>
          </div>
        ) : !props ? (
          <div className="card state-loading" aria-busy="true">
            <p>Generating synthetic data and running the first sync…</p>
            <div className="skeleton" />
            <div className="skeleton short" />
          </div>
        ) : (
          <current.Page {...props} />
        )}
      </main>
      <footer>
        Synthetic demo data · Built by Byal Thomas with Claude (Anthropic) · © Byal Thomas · All rights reserved
      </footer>
    </>
  );
}

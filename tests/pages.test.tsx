import { fireEvent, render, screen, within } from '@testing-library/react';
import App from '../src/App';
import { applyNewActivity } from '../src/demo-data/scenarios';
import { generateDemoWorkouts } from '../src/demo-data/generator';

const PAGES = [
  ['start', 'Performance OS'],
  ['overview', 'Dashboard'],
  ['achievements', 'Achievement Vault'],
  ['block', 'Training block'],
  ['skills', 'Skills'],
  ['progression', 'Progression'],
  ['goals', 'Goals & milestones'],
  ['workouts', 'Workout history'],
  ['review', 'Weekly review'],
  ['sync', 'Sync Lab'],
  ['registry', 'Exercise registry'],
  ['architecture', 'Architecture'],
  ['about', 'About this demo'],
] as const;

async function open(hash: string, heading: string) {
  window.history.replaceState(null, '', `#${hash}`);
  render(<App />);
  return screen.findByRole('heading', { level: 1, name: heading });
}

describe('pages', () => {
  it.each(PAGES)('renders the %s page with its heading and the synthetic-data banner', async (hash, heading) => {
    expect(await open(hash, heading)).toBeInTheDocument();
    expect(screen.getByRole('note').textContent).toMatch(/synthetic/i);
  });

  it('opens on the Start page when there is no hash', async () => {
    window.history.replaceState(null, '', '/');
    render(<App />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Performance OS' })).toBeInTheDocument();
  });

  it('does not claim undeployed production features are live', async () => {
    await open('start', 'Performance OS');
    expect(screen.getByText('Built and tested; awaiting deployment')).toBeInTheDocument();
  });

  it('moves focus to the content with the skip link without leaving the page', async () => {
    await open('sync', 'Sync Lab');
    fireEvent.click(screen.getByText('Skip to content'));
    expect(window.location.hash).toBe('#sync');
    expect(document.activeElement?.id).toBe('main');
    expect(screen.getByRole('heading', { level: 1, name: 'Sync Lab' })).toBeInTheDocument();
  });
});

describe('guided tour', () => {
  it('walks from the problem to the dashboard and can be ended', async () => {
    await open('start', 'Performance OS');
    fireEvent.click(screen.getAllByRole('button', { name: 'Take the 60-second tour' })[0]!);
    const tour = screen.getByRole('region', { name: 'Guided tour' });
    expect(within(tour).getByText(/Tour 1 of 6/)).toBeInTheDocument();
    fireEvent.click(within(tour).getByRole('button', { name: 'Next' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument();
    expect(window.location.hash).toBe('#overview');
    fireEvent.click(within(screen.getByRole('region', { name: 'Guided tour' })).getByRole('button', { name: 'End tour' }));
    expect(screen.queryByRole('region', { name: 'Guided tour' })).toBeNull();
  });
});

describe('interactive features', () => {
  it('Sync Lab: a tampered configuration runs in safe mode and holds the checkpoint; restoring recovers', async () => {
    await open('sync', 'Sync Lab');
    fireEvent.click(screen.getByRole('button', { name: 'Edit a goal rule' }));
    expect(screen.getAllByText('fingerprint mismatch').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Run incremental sync' }));
    expect(await screen.findByText(/\[SAFE MODE\].*checkpoint NOT advanced/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Restore deployed version' }));
    fireEvent.click(screen.getByRole('button', { name: 'Run incremental sync' }));
    expect(await screen.findByText(/RUN-003 incremental: SUCCESS.*checkpoint advanced/)).toBeInTheDocument();
  });

  it('Sync Lab: a persistent backfill failure stops with the cursor held, then resumes', async () => {
    await open('sync', 'Sync Lab');
    fireEvent.change(screen.getByLabelText('Write failure'), { target: { value: 'persistent' } });
    fireEvent.click(screen.getByRole('button', { name: 'Process next page' }));
    expect(screen.getByText(/STOPPED after \d+ writes \(1 retry\)/)).toBeInTheDocument();
    expect(screen.getByText(/Cursor: page 1, through/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Write failure'), { target: { value: 'none' } });
    fireEvent.click(screen.getByRole('button', { name: 'Process next page' }));
    expect(screen.getByText(/^page 1: \d+ written/m)).toBeInTheDocument();
  });

  it('Registry: an unknown template becomes an unverified row, never a guess', async () => {
    await open('registry', 'Exercise registry');
    fireEvent.change(screen.getByLabelText('Template ID'), { target: { value: 'TPL-500' } });
    fireEvent.click(screen.getByRole('button', { name: 'Resolve' }));
    expect(screen.getByText(/Unknown template: added as/)).toBeInTheDocument();
    expect(screen.getByText('New exercise TPL-500')).toBeInTheDocument();
  });

  it('Registry: a search with no matches shows an empty state', async () => {
    await open('registry', 'Exercise registry');
    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'zzz' } });
    expect(screen.getByText('No exercises match.')).toBeInTheDocument();
  });

  it('Training block: week 2 shows the recovery day and the missed session', async () => {
    await open('block', 'Training block');
    expect(screen.getAllByText('deferred (recovery)').length).toBeGreaterThan(0);
    expect(screen.getAllByText('not logged').length).toBeGreaterThan(0);
    expect(screen.getAllByText('61%').length).toBeGreaterThan(0);
  });
});

describe('Sync Lab scenarios', () => {
  it('adds one workout, edits one and deletes one at the source', () => {
    const data = generateDemoWorkouts();
    const { data: next } = applyNewActivity(data, 1);
    expect(next.length).toBe(data.length + 1);
    expect(next.filter((w) => w.deleted).length).toBe(1);
    expect(next.filter((w) => w.updatedAt !== data.find((d) => d.sourceId === w.sourceId)?.updatedAt).length).toBe(3);
  });
});

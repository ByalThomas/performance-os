import { render, screen } from '@testing-library/react';
import App from '../src/App';
import { applyNewActivity } from '../src/demo-data/scenarios';
import { generateDemoWorkouts } from '../src/demo-data/generator';

const PAGES = [
  ['overview', 'Overview'],
  ['progression', 'Progression'],
  ['goals', 'Goals & milestones'],
  ['workouts', 'Workout history'],
  ['review', 'Weekly review'],
  ['sync', 'Sync Lab'],
  ['about', 'About this demo'],
] as const;

describe('pages', () => {
  it.each(PAGES)('renders the %s page with its heading and the synthetic-data banner', async (hash, heading) => {
    window.history.replaceState(null, '', `#${hash}`);
    render(<App />);
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
    expect(screen.getByRole('note').textContent).toMatch(/synthetic/i);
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


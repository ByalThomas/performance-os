/** The 60-second guided tour: one stop per idea, written for a non-technical reader. */
export const TOUR = [
  {
    page: 'start',
    title: 'The problem',
    text: 'Workout apps record sets but can’t tell you whether your data is trustworthy, whether you’re on track, or what to do next. Performance OS adds that layer.',
  },
  {
    page: 'overview',
    title: 'One trustworthy dashboard',
    text: 'Every number here came through an automated sync that cleans and checks the data first. The daily brief at the top is what the system would tell the athlete this morning.',
  },
  {
    page: 'block',
    title: 'Honest adherence',
    text: 'Training follows a six-week plan. Work that was reduced or skipped because of pain or recovery is counted separately, never as “missed”, so the system never pushes someone to train through pain.',
  },
  {
    page: 'skills',
    title: 'Proof, not guesses',
    text: 'A skill only counts toward a goal when it was done cleanly, without assistance, on the right equipment. Longer but unverified attempts are shown, clearly labelled, but never counted.',
  },
  {
    page: 'sync',
    title: 'Break it on purpose',
    text: 'The Sync Lab lets you cause failures — an outage, a tampered configuration, an interrupted backfill — and watch the system protect the data and recover.',
  },
  {
    page: 'architecture',
    title: 'How it’s built',
    text: 'Diagrams, data model and design decisions for technical readers, including what AI did and what I did.',
  },
] as const;

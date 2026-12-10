# Case study: building Performance OS with AI

## Context

I train for long-term strength and athletic goals and log every session in a workout-tracking app. I wanted three things the app didn't give me:

- a trustworthy long-term history;
- clear progress tracking against goals;
- consistent coaching that is grounded in my actual data.

## Approach

I treated it like an operations problem rather than a coding project. That meant defining the outcome, the rules the data had to obey, and the review loop. I then used Claude to build and maintain it.

1. **Requirements first.** I wrote down what "correct" meant before any automation existed:
   - no duplicates;
   - never invent a number;
   - keep source history untouched;
   - every recommendation must cite evidence;
   - programming changes need my approval.
2. **Structured store.** I designed a small set of related databases for workouts, sets, exercises, goals and run logs, so both people and AI could read them.
3. **Automated sync.** A scheduled AI run moves new data in each night. It is idempotent, and its checkpoint only moves after a completed run.
4. **Integrity as a feature.** Each run reports a short health line. Data problems are flagged for review instead of being silently "fixed".
5. **Coaching layer.** A daily brief and a weekly review read the clean data and write recommendations in a fixed, evidence-based format.
6. **Audit and iterate.** I periodically had Claude audit the system against my requirements. I decided which findings to act on, then verified the fixes myself.

## What went wrong and what I changed

These are described generically. The specifics are private.

- **Messy legacy data.** Imported history used different units and exercise names. *Change:* normalise at the boundary, keep an explicit alias registry, and protect records that were recovered by hand.
- **Exercise identity drift.** Similar exercises were being merged or split inconsistently. *Change:* exact-match aliases only, and unknown names flagged for a human.
- **Runs stopping part-way.** A long run hit an account usage limit before finishing. *Change:* checkpoints only advance on completed runs, the next scheduled run recovers safely, and expensive full recalculations are reserved for when they're justified.
- **Platform constraints.** Some scheduled tasks could only be edited by hand. *Change:* versioned specifications that I paste in, and verification of the stored version afterwards.

## Results

I am deliberately not quoting performance numbers or business outcomes. The system is in daily use and in maintenance mode, and its value to me is qualitative:

- one reliable source of truth for training history;
- progress and recommendations I can trust because the rules forbid guessing.

## What this demonstrates

- Turning a vague goal into explicit, testable requirements.
- Designing data models and automation workflows.
- Directing AI tools effectively, and checking their work.
- Prioritising data integrity, privacy and cost control.

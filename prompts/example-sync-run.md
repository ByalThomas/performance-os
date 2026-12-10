# Example: nightly sync run (sanitised example, not a production prompt)

Sync new and changed workouts from `{{SOURCE_API}}` into `{{WORKSPACE}}`.

## Procedure
1. Read the last checkpoint from the run log. If there is none, do a full read.
2. Read workouts updated since the checkpoint minus a short look-back window (for example 3 days), page by page.
3. For each workout:
   - Skip it if it was already seen in this run.
   - Deleted at the source → mark it removed. Never delete the stored record.
   - Unchanged → skip.
   - Otherwise normalise each set: convert units to pounds. An unknown weight stays empty. Never write 0.
   - Resolve exercise names by exact match against the registry and its aliases. An unknown name is flagged, never guessed.
   - Upsert sets by `workout_id:exercise_index:set_index`.
4. Recompute statistics only for exercises that changed.

## Finish
- Write a run-log entry: mode, status, counts (added, updated, unchanged, removed, sets written, duplicates skipped) and issues.
- Advance the checkpoint only if the run completed.
- End with one line: `Health: duplicates 0 · orphans 0 · unmapped N · …`

## Never
- Modify the source app's data.
- Invent values or "fix" data without logging it.

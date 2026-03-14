# Mobile History Fixes (Attempt 3)

## 1. Forced VALD "Jumps" to Single Value

- **Issue**: ForceDecks CMJ tests were showing "L: ... R: ..." because they had bilateral data.
- **Fix**: Updated `history/[type].tsx` to explicitly EXCLUDE tests with "Jump", "Salto", or "CMJ" in their name from the Left/Right split view. They will now use the single value display (max height) and show 'cm'.

## 2. Fixed External Load Aggregation

- **Issue**: Timestamps in `created_at` or `date` were causing unique keys for every record, preventing aggregation.
- **Fix**: Updated the grouping logic to strictly use `YYYY-MM-DD` by stripping time information from both `item.date` and `item.created_at`. This forces all records from the same day to merge.

## 3. Translation Verification

- **Action**: Updated `physio_staff` to "Staff Técnico" in `es.ts` to verify that translation updates are propagating to the device. If you see "Staff Técnico", the translations are working.

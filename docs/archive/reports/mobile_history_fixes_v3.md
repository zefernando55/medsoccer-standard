# Mobile History & Translations Fixes

## 1. Fixed Internal Load (RPE) Translations

- **Problem**: RPE history items were showing raw keys like `mobile.history.types.team_training`.
- **Fix**: Updated `lib/i18n/dictionaries/es.ts` to include the missing `history` section under `mobile` with all necessary keys for session types (`team_training`, `match`, etc.) and details labels.

## 2. Fixed External Load Aggregation

- **Problem**: Multiple entries for the same date were appearing in External Load history.
- **Fix**: Implemented client-side aggregation in `history/[type].tsx`:
  - Groups records by `date` (or `created_at` date part).
  - Sums up `total_distance`, `hsr_distance`, `accelerations`, `decelerations`.
  - Takes `max_speed` as the maximum value of the group.
  - Displays one aggregated card per day.

## 3. Improved External Load Filtering

- **Check**: Verified the query uses `.eq('player_id', player.id)`, ensuring only the current player's data is fetched. The aggregation logic respects this dataset.

## 4. Enhanced VALD (ForceDecks/Dynamo) Display

- **Problem**: ForceDecks CMJ tests were showing "L: value R: value N" which is incorrect for a jump height test, and units were wrong.
- **Fix**: Updated `history/[type].tsx` rendering logic for VALD cards:
  - Smart detection of L/R values: Only shows "L: ... R: ..." if *both* left and right values exist.
  - Specific handling for CMJ/Jump tests: If `test_type` includes "Jump" or "Salto", it prioritizes `max_value` (which maps to jump height usually) or falls back to bilateral value, and uses 'cm' as the unit.
  - Correct units: Uses '°' for ROM tests, 'cm' for jumps, and 'N' for force tests.

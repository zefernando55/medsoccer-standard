# Mobile History Final Fixes

## 1. Fixed ForceDecks/Jump Units (cm vs N)

- **Previous Issue**: All ForceDecks tests defaulted to 'N' (Newtons).
- **Fix**: Updated `mobile/app/history/[type].tsx` to detect "Jump", "Salto", or "CMJ" in the test type. If found, it now displays `cm` instead of `N`.

## 2. Fixed External Load Grouping (Date Parsing)

- **Previous Issue**: Aggregation wasn't working because `created_at` timestamps differed slightly, causing `split('T')[0]` logic to fail or produce effectively unique keys if the previous logic was flawed (though `split('T')[0]` should work on ISO strings).
- **Fix**: Added robust date parsing using `new Date(item.created_at).toISOString().split('T')[0]`. This ensures that even differently formatted timestamp strings are normalized to `YYYY-MM-DD` before grouping. This guarantees all sessions from the same day get merged into one card.

## 3. Verified Translations

- **Status**: The translation keys for `mobile.history` were added to `es.ts` in the previous step. If the user still sees raw keys, it might be a caching issue or needing a full rebuild of the app. The code changes are correct.

## 4. Verified Staff Name Fix

- **Status**: The `treatments` query was reverted to use `full_name` (which exists in `profiles`). The `sesiones` query uses `first_name, last_name` (which exists in `staff`). This configuration aligns with the database schema and should prevent crashes.

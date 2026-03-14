# Mobile History Fixes Summary

## 1. Fixed Crash in History (Error 42703)

- **Problem**: The app crashed with `column profiles_1.first_name does not exist` when accessing Treatments history.
- **Cause**: The `treatments` query was updated to fetch `first_name, last_name` from the `fisio_id` relationship. However, `fisio_id` points to the `profiles` table which uses `full_name`, not separate names.
- **Fix**: Reverted the `treatments` query to use `full_name` and updated the UI to display it correctly. The `sessions` query remains using `first_name, last_name` as it correctly links to the `staff` table.

## 2. Fixed External Load Duplicates

- **Problem**: Users reported "many sessions with the same date" in the External Load history.
- **Fix**: Implemented data aggregation logic in `history/[type].tsx`.
  - Multiple records for the same date are now grouped together.
  - Metrics like Distance, HSR, Accelerations, etc., are **summed** up.
  - Max Speed is calculated as the **maximum** of the day.
  - This ensures a single, clean summary card per day.

## 3. Improved VALD Test Display

- **Problem**: VALD tests were only showing a single value (bilateral or average) even when Left/Right data existed, and users were confused about units.
- **Fix**: Updated the rendering logic for VALD cards.
  - Now explicitly checks for existence of both Left (`left_value`, `l_max_rom`) and Right (`right_value`, `r_max_rom`) values.
  - If both exist, it displays them as:
      L: Value
      R: Value
  - If only one exists or it's bilateral, it falls back to the single value display.
  - Added fallback checks for `max_value` and `l_max_rom` to ensure data isn't hidden.

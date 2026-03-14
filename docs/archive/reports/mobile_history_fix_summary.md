# Mobile App History Fix

## Issue

The user reported an error `column staff_1.full_name does not exist` when viewing history in the mobile app.

## Root Cause

The `history/[type].tsx` file was attempting to fetch `full_name` from the `staff` table (via `fisio_id` and `staff_id` relationships). However, the `staff` table schema only contains `first_name` and `last_name` columns, not `full_name`.

## Fix

1. **Updated Supabase Queries**: Modified the queries for `tratamientos` and `sesiones` types in `mobile/app/history/[type].tsx` to select `first_name` and `last_name` instead of `full_name`.
    * Change: `.select('*, profile:fisio_id(full_name)')` -> `.select('*, profile:fisio_id(first_name, last_name)')`
    * Change: `.select('*, profile:staff_id(full_name)')` -> `.select('*, profile:staff_id(first_name, last_name)')`
2. **Updated UI Rendering**: Updated the component rendering logic to concatenate `first_name` and `last_name` when displaying the staff member's name.

## Verification

The error `column staff_1.full_name does not exist` should no longer appear when navigating to "Tratamientos" or "Sesiones" history in the mobile app. The names of physios and staff should display correctly.

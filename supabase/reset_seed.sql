-- supabase/reset_seed.sql
-- Removes all seeded test records created by supabase/seed.sql in one safe transaction.
-- Real production rows (random UUIDs) are untouched.

BEGIN;

DELETE FROM notifications WHERE profile_id::text LIKE '00000000-0000-4000-a000-%';
DELETE FROM change_requests WHERE id::text LIKE '00000000-0000-4000-a000-%' OR requested_by::text LIKE '00000000-0000-4000-a000-%';
DELETE FROM area_coordinators WHERE profile_id::text LIKE '00000000-0000-4000-a000-%';
DELETE FROM profile_areas WHERE profile_id::text LIKE '00000000-0000-4000-a000-%';
DELETE FROM payment_allocations WHERE payment_id::text LIKE '00000000-0000-4000-a000-%';
DELETE FROM transactions WHERE payment_id::text LIKE '00000000-0000-4000-a000-%' OR id::text LIKE '00000000-0000-4000-a000-%';
DELETE FROM payments WHERE id::text LIKE '00000000-0000-4000-a000-%';
DELETE FROM subscription_dues WHERE id::text LIKE '00000000-0000-4000-a000-%';
DELETE FROM life_events WHERE id::text LIKE '00000000-0000-4000-a000-%';
DELETE FROM posts WHERE id::text LIKE '00000000-0000-4000-a000-%';
DELETE FROM people WHERE id::text LIKE '00000000-0000-4000-a000-%';
DELETE FROM committees WHERE id::text LIKE '00000000-0000-4000-a000-%';
DELETE FROM profiles WHERE id::text LIKE '00000000-0000-4000-a000-%';
DELETE FROM auth.users WHERE id::text LIKE '00000000-0000-4000-a000-%';
UPDATE households SET head_member_id = NULL WHERE id::text LIKE '00000000-0000-4000-a000-%';
DELETE FROM members WHERE id::text LIKE '00000000-0000-4000-a000-%';
DELETE FROM households WHERE id::text LIKE '00000000-0000-4000-a000-%';
DELETE FROM account_heads WHERE id::text LIKE '00000000-0000-4000-a000-%';
DELETE FROM money_accounts WHERE id::text LIKE '00000000-0000-4000-a000-%';
DELETE FROM funds WHERE id::text LIKE '00000000-0000-4000-a000-%';
DELETE FROM fee_categories WHERE id::text LIKE '00000000-0000-4000-a000-%';
DELETE FROM areas WHERE id::text LIKE '00000000-0000-4000-a000-%';
DELETE FROM mahallu_settings WHERE id::text LIKE '00000000-0000-4000-a000-%';

COMMIT;

-- 0011_function_search_paths.sql
-- Pin search_path on remaining functions (Supabase security advisor)
ALTER FUNCTION enforce_max_household_phones() SET search_path = public;
ALTER FUNCTION set_audit_timestamps() SET search_path = public;
ALTER FUNCTION global_search(text) SET search_path = public;

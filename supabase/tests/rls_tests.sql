-- supabase/tests/rls_tests.sql
-- Comprehensive RLS verification suite across anon, household, coordinator, and committee_admin roles.
-- Run with: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_tests.sql

BEGIN;

-- ============================================================================
-- TEST 1: Public (anon) isolation & view privacy
-- ============================================================================
SET LOCAL ROLE anon;
DO $$
DECLARE cnt int;
BEGIN
  SELECT count(*) INTO cnt FROM households;
  IF cnt <> 0 THEN RAISE EXCEPTION 'FAIL[1a]: anon read % households', cnt; END IF;

  SELECT count(*) INTO cnt FROM members;
  IF cnt <> 0 THEN RAISE EXCEPTION 'FAIL[1b]: anon read % members', cnt; END IF;

  SELECT count(*) INTO cnt FROM public_people_v;
  IF cnt < 1 THEN RAISE EXCEPTION 'FAIL[1c]: public_people_v returned 0 rows'; END IF;

  SELECT count(*) INTO cnt FROM public_people_v WHERE phone_visibility <> 'public' AND phone IS NOT NULL;
  IF cnt <> 0 THEN RAISE EXCEPTION 'FAIL[1d]: % non-public phones leaked in public_people_v', cnt; END IF;
END $$;
RESET ROLE;

-- ============================================================================
-- TEST 2: Household user (PMC-127, profile 0905)
--   - Sees ONLY own household (1 row) and own members
--   - Cannot directly UPDATE households
--   - Cannot escalate own profiles.role to super_admin
--   - Cannot SELECT pin_hash from profiles
--   - Can INSERT change_requests for own household, CANNOT for another household
-- ============================================================================
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-a000-000000000905', true);

DO $$
DECLARE
  cnt int;
  other_cnt int;
  updated_rows int;
  blocked boolean := false;
BEGIN
  SELECT count(*) INTO cnt FROM households;
  IF cnt <> 1 THEN
    RAISE EXCEPTION 'FAIL[2a]: household user saw % households (expected 1)', cnt;
  END IF;

  SELECT count(*) INTO other_cnt FROM members WHERE household_id <> '00000000-0000-4000-a000-000000010001';
  IF other_cnt <> 0 THEN
    RAISE EXCEPTION 'FAIL[2b]: household user saw % members from other households', other_cnt;
  END IF;

  -- Direct update on households must affect 0 rows
  UPDATE households SET house_name = 'Hacked House' WHERE id = '00000000-0000-4000-a000-000000010001';
  GET DIAGNOSTICS updated_rows = ROW_COUNT;
  IF updated_rows <> 0 THEN
    RAISE EXCEPTION 'FAIL[2c]: household user directly updated % households', updated_rows;
  END IF;

  -- Escalating own role must fail (column-level privilege + RLS WITH CHECK)
  BEGIN
    UPDATE profiles SET role = 'super_admin' WHERE id = '00000000-0000-4000-a000-000000000905';
  EXCEPTION WHEN insufficient_privilege OR check_violation THEN
    blocked := true;
  END;
  IF NOT blocked THEN
    RAISE EXCEPTION 'FAIL[2d]: household user was NOT blocked from escalating own role';
  END IF;

  -- Reading pin_hash must fail
  blocked := false;
  BEGIN
    PERFORM pin_hash FROM profiles LIMIT 1;
  EXCEPTION WHEN insufficient_privilege THEN
    blocked := true;
  END;
  IF NOT blocked THEN
    RAISE EXCEPTION 'FAIL[2e]: authenticated user was able to select pin_hash';
  END IF;

  -- Inserting change_request for ANOTHER household must fail
  blocked := false;
  BEGIN
    INSERT INTO change_requests (household_id, requested_by, entity, action, new_data)
    VALUES ('00000000-0000-4000-a000-000000010002', '00000000-0000-4000-a000-000000000905', 'household', 'update', '{"landmark":"x"}'::jsonb);
  EXCEPTION WHEN insufficient_privilege OR check_violation THEN
    blocked := true;
  END;
  IF NOT blocked THEN
    RAISE EXCEPTION 'FAIL[2f]: household user inserted change_request for another household';
  END IF;

  -- Inserting change_request for OWN household must succeed
  INSERT INTO change_requests (household_id, requested_by, entity, action, new_data)
  VALUES ('00000000-0000-4000-a000-000000010001', '00000000-0000-4000-a000-000000000905', 'household', 'update', '{"landmark":"Verified Gate"}'::jsonb);
END $$;
RESET ROLE;

-- ============================================================================
-- TEST 3: Coordinator (profile 0904, assigned strictly to A1 & A2)
--   - Sees ONLY households in A1 & A2 (10 of 40)
--   - Sees 0 households outside A1 & A2
-- ============================================================================
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-a000-000000000904', true);

DO $$
DECLARE
  total_seen int;
  outside_seen int;
BEGIN
  SELECT count(*) INTO total_seen FROM households;
  SELECT count(*) INTO outside_seen FROM households
  WHERE area_id NOT IN ('00000000-0000-4000-a000-000000000101', '00000000-0000-4000-a000-000000000102');

  IF total_seen <> 10 THEN
    RAISE EXCEPTION 'FAIL[3a]: coordinator saw % households (expected 10 in A1 & A2)', total_seen;
  END IF;
  IF outside_seen <> 0 THEN
    RAISE EXCEPTION 'FAIL[3b]: coordinator saw % households outside assigned areas', outside_seen;
  END IF;
END $$;
RESET ROLE;

-- ============================================================================
-- TEST 4: Committee Admin / Secretary (profile 0902)
--   - Sees all 40 households
-- ============================================================================
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-a000-000000000902', true);

DO $$
DECLARE cnt int;
BEGIN
  SELECT count(*) INTO cnt FROM households;
  IF cnt < 40 THEN
    RAISE EXCEPTION 'FAIL[4a]: committee_admin saw only % households (expected >= 40)', cnt;
  END IF;
END $$;
RESET ROLE;

-- ============================================================================
-- TEST 5: Data Integrity — unique house codes & exactly one active head per house
-- ============================================================================
DO $$
DECLARE bad_heads int;
BEGIN
  SELECT count(*) INTO bad_heads FROM (
    SELECT h.id, count(m.id) FILTER (WHERE m.relation_to_head = 'head' AND m.is_alive AND m.deleted_at IS NULL) AS heads
    FROM households h
    LEFT JOIN members m ON m.household_id = h.id
    WHERE h.deleted_at IS NULL
    GROUP BY h.id
    HAVING count(m.id) FILTER (WHERE m.relation_to_head = 'head' AND m.is_alive AND m.deleted_at IS NULL) <> 1
  ) t;
  IF bad_heads <> 0 THEN
    RAISE EXCEPTION 'FAIL[5]: % households do not have exactly 1 active head', bad_heads;
  END IF;
END $$;

ROLLBACK;

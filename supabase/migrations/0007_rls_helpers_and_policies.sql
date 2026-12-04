-- 0007_rls_helpers_and_policies.sql
-- Security-definer auth helpers, RLS policies for all tables, and storage buckets

CREATE OR REPLACE FUNCTION auth_role()
RETURNS app_role LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(
    (SELECT role FROM profiles WHERE id = auth.uid() AND is_active = true AND deleted_at IS NULL),
    'public'::app_role
  );
$$;

CREATE OR REPLACE FUNCTION auth_household_id()
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT household_id FROM profiles WHERE id = auth.uid() AND is_active = true AND deleted_at IS NULL;
$$;

CREATE OR REPLACE FUNCTION auth_area_ids()
RETURNS uuid[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(array_agg(area_id), '{}')
  FROM profile_areas
  WHERE profile_id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION can_access_household(hid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE auth_role()
    WHEN 'super_admin' THEN true
    WHEN 'committee_admin' THEN true
    WHEN 'treasurer' THEN true
    WHEN 'coordinator' THEN EXISTS (
      SELECT 1 FROM households h
      WHERE h.id = hid AND h.area_id = ANY(auth_area_ids()) AND h.deleted_at IS NULL
    )
    WHEN 'household' THEN hid = auth_household_id()
    ELSE false
  END;
$$;

-- Enable RLS on all tables
DO $$
DECLARE
  tbl text;
  all_tables text[] := ARRAY[
    'mahallu_settings', 'areas', 'fee_categories', 'fee_category_history',
    'funds', 'account_heads', 'money_accounts', 'number_sequences',
    'households', 'members', 'profiles', 'profile_areas', 'area_coordinators',
    'life_events', 'change_requests', 'otp_challenges',
    'subscription_dues', 'payments', 'payment_allocations', 'transactions', 'fund_transfers',
    'committees', 'people', 'posts', 'wa_templates', 'wa_batches', 'wa_messages',
    'grave_plots', 'graves', 'nikahs', 'certificate_requests', 'welfare_cases',
    'complaints', 'assets', 'audit_log', 'notifications'
  ];
BEGIN
  FOREACH tbl IN ARRAY all_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
  END LOOP;
END;
$$;

-- 1. mahallu_settings
CREATE POLICY settings_select_authenticated ON mahallu_settings
  FOR SELECT USING (auth_role() IN ('super_admin', 'committee_admin', 'treasurer', 'coordinator', 'household'));
CREATE POLICY settings_write_admin ON mahallu_settings
  FOR ALL USING (auth_role() = 'super_admin') WITH CHECK (auth_role() = 'super_admin');
CREATE POLICY settings_update_committee_treasurer ON mahallu_settings
  FOR UPDATE USING (auth_role() IN ('committee_admin', 'treasurer'));

-- 2. areas & fee_categories
CREATE POLICY areas_select_all ON areas FOR SELECT USING (deleted_at IS NULL);
CREATE POLICY areas_manage ON areas FOR ALL
  USING (auth_role() IN ('super_admin', 'committee_admin'))
  WITH CHECK (auth_role() IN ('super_admin', 'committee_admin'));

CREATE POLICY fee_cat_select_auth ON fee_categories FOR SELECT
  USING (auth_role() <> 'public' AND deleted_at IS NULL);
CREATE POLICY fee_cat_manage ON fee_categories FOR ALL
  USING (auth_role() IN ('super_admin', 'treasurer'))
  WITH CHECK (auth_role() IN ('super_admin', 'treasurer'));

CREATE POLICY fee_hist_select ON fee_category_history FOR SELECT
  USING (auth_role() IN ('super_admin', 'committee_admin', 'treasurer', 'coordinator'));
CREATE POLICY fee_hist_manage ON fee_category_history FOR ALL
  USING (auth_role() IN ('super_admin', 'treasurer'))
  WITH CHECK (auth_role() IN ('super_admin', 'treasurer'));

-- 3. funds, account_heads, money_accounts
CREATE POLICY finance_config_select ON funds FOR SELECT
  USING (auth_role() IN ('super_admin', 'committee_admin', 'treasurer', 'coordinator'));
CREATE POLICY finance_config_manage ON funds FOR ALL
  USING (auth_role() IN ('super_admin', 'treasurer'))
  WITH CHECK (auth_role() IN ('super_admin', 'treasurer'));

CREATE POLICY heads_select ON account_heads FOR SELECT
  USING (auth_role() IN ('super_admin', 'committee_admin', 'treasurer'));
CREATE POLICY heads_manage ON account_heads FOR ALL
  USING (auth_role() IN ('super_admin', 'treasurer'))
  WITH CHECK (auth_role() IN ('super_admin', 'treasurer'));

CREATE POLICY money_acc_select ON money_accounts FOR SELECT
  USING (auth_role() IN ('super_admin', 'committee_admin', 'treasurer', 'coordinator'));
CREATE POLICY money_acc_manage ON money_accounts FOR ALL
  USING (auth_role() IN ('super_admin', 'treasurer'))
  WITH CHECK (auth_role() IN ('super_admin', 'treasurer'));

-- 4. households
CREATE POLICY households_select ON households FOR SELECT
  USING (
    (deleted_at IS NULL OR auth_role() = 'super_admin')
    AND can_access_household(id)
  );
CREATE POLICY households_insert ON households FOR INSERT
  WITH CHECK (auth_role() IN ('super_admin', 'committee_admin'));
CREATE POLICY households_update ON households FOR UPDATE
  USING (auth_role() IN ('super_admin', 'committee_admin'));
-- Hard delete denied by omission

-- 5. members
CREATE POLICY members_select ON members FOR SELECT
  USING (
    (deleted_at IS NULL OR auth_role() = 'super_admin')
    AND can_access_household(household_id)
  );
CREATE POLICY members_insert ON members FOR INSERT
  WITH CHECK (auth_role() IN ('super_admin', 'committee_admin'));
CREATE POLICY members_update ON members FOR UPDATE
  USING (auth_role() IN ('super_admin', 'committee_admin'));

-- 6. life_events
CREATE POLICY life_events_select ON life_events FOR SELECT
  USING (deleted_at IS NULL AND can_access_household(household_id));
CREATE POLICY life_events_write ON life_events FOR ALL
  USING (auth_role() IN ('super_admin', 'committee_admin'))
  WITH CHECK (auth_role() IN ('super_admin', 'committee_admin'));

-- 7. profiles, profile_areas, area_coordinators
CREATE POLICY profiles_select ON profiles FOR SELECT
  USING (
    id = auth.uid()
    OR (household_id IS NOT NULL AND household_id = auth_household_id())
    OR auth_role() IN ('super_admin', 'committee_admin', 'treasurer', 'coordinator')
  );
CREATE POLICY profiles_update_self ON profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND role = auth_role());
CREATE POLICY profiles_manage_super ON profiles FOR ALL
  USING (auth_role() = 'super_admin')
  WITH CHECK (auth_role() = 'super_admin');

CREATE POLICY profile_areas_select ON profile_areas FOR SELECT
  USING (profile_id = auth.uid() OR auth_role() IN ('super_admin', 'committee_admin'));
CREATE POLICY profile_areas_manage ON profile_areas FOR ALL
  USING (auth_role() IN ('super_admin', 'committee_admin'))
  WITH CHECK (auth_role() IN ('super_admin', 'committee_admin'));

CREATE POLICY area_coord_select ON area_coordinators FOR SELECT USING (true);
CREATE POLICY area_coord_manage ON area_coordinators FOR ALL
  USING (auth_role() IN ('super_admin', 'committee_admin'))
  WITH CHECK (auth_role() IN ('super_admin', 'committee_admin'));

-- 8. change_requests
CREATE POLICY cr_select ON change_requests FOR SELECT
  USING (
    deleted_at IS NULL AND (
      auth_role() IN ('super_admin', 'committee_admin')
      OR (auth_role() = 'coordinator' AND can_access_household(household_id))
      OR (auth_role() = 'household' AND household_id = auth_household_id())
    )
  );
CREATE POLICY cr_insert ON change_requests FOR INSERT
  WITH CHECK (
    (auth_role() = 'household' AND household_id = auth_household_id() AND requested_by = auth.uid())
    OR (auth_role() = 'coordinator' AND can_access_household(household_id) AND requested_by = auth.uid())
    OR auth_role() IN ('super_admin', 'committee_admin')
  );
CREATE POLICY cr_review ON change_requests FOR UPDATE
  USING (auth_role() IN ('super_admin', 'committee_admin'));

-- 9. subscription_dues, payments, payment_allocations
CREATE POLICY dues_select ON subscription_dues FOR SELECT
  USING (deleted_at IS NULL AND can_access_household(household_id));
CREATE POLICY dues_manage ON subscription_dues FOR ALL
  USING (auth_role() IN ('super_admin', 'treasurer'))
  WITH CHECK (auth_role() IN ('super_admin', 'treasurer'));

CREATE POLICY payments_select ON payments FOR SELECT
  USING (
    deleted_at IS NULL AND (
      auth_role() IN ('super_admin', 'committee_admin', 'treasurer')
      OR (household_id IS NOT NULL AND can_access_household(household_id))
    )
  );
CREATE POLICY payments_insert ON payments FOR INSERT
  WITH CHECK (
    auth_role() IN ('super_admin', 'treasurer')
    OR (auth_role() = 'coordinator' AND method = 'cash' AND can_access_household(household_id))
  );
CREATE POLICY payments_update ON payments FOR UPDATE
  USING (auth_role() IN ('super_admin', 'treasurer'));

CREATE POLICY alloc_select ON payment_allocations FOR SELECT
  USING (EXISTS (SELECT 1 FROM payments p WHERE p.id = payment_id AND (auth_role() IN ('super_admin','committee_admin','treasurer') OR can_access_household(p.household_id))));
CREATE POLICY alloc_insert ON payment_allocations FOR INSERT
  WITH CHECK (auth_role() IN ('super_admin', 'treasurer', 'coordinator'));

-- 10. transactions & fund_transfers
CREATE POLICY tx_select ON transactions FOR SELECT
  USING (deleted_at IS NULL AND auth_role() IN ('super_admin', 'treasurer', 'committee_admin'));
CREATE POLICY tx_manage ON transactions FOR ALL
  USING (auth_role() IN ('super_admin', 'treasurer'))
  WITH CHECK (auth_role() IN ('super_admin', 'treasurer'));

CREATE POLICY transfers_select ON fund_transfers FOR SELECT
  USING (deleted_at IS NULL AND auth_role() IN ('super_admin', 'treasurer', 'committee_admin'));
CREATE POLICY transfers_manage ON fund_transfers FOR ALL
  USING (auth_role() IN ('super_admin', 'treasurer'))
  WITH CHECK (auth_role() IN ('super_admin', 'treasurer'));

-- 11. committees, people, posts
-- Direct people/posts SELECT restricted for anon/household; public/members read via security-barrier views
CREATE POLICY committees_select_all ON committees FOR SELECT USING (deleted_at IS NULL);
CREATE POLICY committees_manage ON committees FOR ALL
  USING (auth_role() IN ('super_admin', 'committee_admin'))
  WITH CHECK (auth_role() IN ('super_admin', 'committee_admin'));

CREATE POLICY people_select_admin ON people FOR SELECT
  USING (deleted_at IS NULL AND auth_role() IN ('super_admin', 'committee_admin', 'treasurer', 'coordinator'));
CREATE POLICY people_manage ON people FOR ALL
  USING (auth_role() IN ('super_admin', 'committee_admin'))
  WITH CHECK (auth_role() IN ('super_admin', 'committee_admin'));

CREATE POLICY posts_select_auth ON posts FOR SELECT
  USING (
    deleted_at IS NULL AND (
      auth_role() IN ('super_admin', 'committee_admin', 'treasurer', 'coordinator')
      OR (
        auth_role() = 'household'
        AND visibility IN ('public', 'members')
        AND publish_at <= now()
        AND (expires_at IS NULL OR expires_at > now())
        AND (
          audience = 'all'
          OR (audience = 'areas' AND (SELECT area_id FROM households WHERE id = auth_household_id()) = ANY(audience_area_ids))
        )
      )
    )
  );
CREATE POLICY posts_manage ON posts FOR ALL
  USING (auth_role() IN ('super_admin', 'committee_admin'))
  WITH CHECK (auth_role() IN ('super_admin', 'committee_admin'));

-- 12. WhatsApp, Extra modules, Audit, Notifications
CREATE POLICY wa_admin ON wa_templates FOR ALL
  USING (auth_role() IN ('super_admin', 'committee_admin')) WITH CHECK (auth_role() IN ('super_admin', 'committee_admin'));
CREATE POLICY wa_batches_admin ON wa_batches FOR ALL
  USING (auth_role() IN ('super_admin', 'committee_admin', 'treasurer')) WITH CHECK (auth_role() IN ('super_admin', 'committee_admin', 'treasurer'));
CREATE POLICY wa_messages_select ON wa_messages FOR SELECT
  USING (auth_role() IN ('super_admin', 'committee_admin', 'treasurer') OR (household_id IS NOT NULL AND can_access_household(household_id)));
CREATE POLICY wa_messages_manage ON wa_messages FOR INSERT
  WITH CHECK (auth_role() IN ('super_admin', 'committee_admin', 'treasurer', 'coordinator'));

CREATE POLICY welfare_private ON welfare_cases FOR ALL
  USING (auth_role() IN ('super_admin', 'committee_admin')) WITH CHECK (auth_role() IN ('super_admin', 'committee_admin'));

CREATE POLICY cert_select ON certificate_requests FOR SELECT
  USING (deleted_at IS NULL AND (auth_role() IN ('super_admin', 'committee_admin') OR household_id = auth_household_id()));
CREATE POLICY cert_insert ON certificate_requests FOR INSERT
  WITH CHECK (
    (auth_role() = 'household' AND household_id = auth_household_id())
    OR auth_role() IN ('super_admin', 'committee_admin')
  );
CREATE POLICY cert_manage ON certificate_requests FOR UPDATE
  USING (auth_role() IN ('super_admin', 'committee_admin'));

CREATE POLICY graves_select ON graves FOR SELECT USING (deleted_at IS NULL AND auth_role() <> 'public');
CREATE POLICY graves_manage ON graves FOR ALL USING (auth_role() IN ('super_admin', 'committee_admin')) WITH CHECK (auth_role() IN ('super_admin', 'committee_admin'));
CREATE POLICY grave_plots_select ON grave_plots FOR SELECT USING (deleted_at IS NULL AND auth_role() <> 'public');
CREATE POLICY grave_plots_manage ON grave_plots FOR ALL USING (auth_role() IN ('super_admin', 'committee_admin')) WITH CHECK (auth_role() IN ('super_admin', 'committee_admin'));

CREATE POLICY nikahs_select ON nikahs FOR SELECT USING (deleted_at IS NULL AND auth_role() IN ('super_admin', 'committee_admin'));
CREATE POLICY nikahs_manage ON nikahs FOR ALL USING (auth_role() IN ('super_admin', 'committee_admin')) WITH CHECK (auth_role() IN ('super_admin', 'committee_admin'));

CREATE POLICY complaints_select ON complaints FOR SELECT
  USING (deleted_at IS NULL AND (auth_role() IN ('super_admin', 'committee_admin') OR household_id = auth_household_id()));
CREATE POLICY complaints_insert ON complaints FOR INSERT
  WITH CHECK (auth_role() = 'household' AND household_id = auth_household_id());
CREATE POLICY complaints_manage ON complaints FOR UPDATE
  USING (auth_role() IN ('super_admin', 'committee_admin'));

CREATE POLICY assets_admin ON assets FOR ALL
  USING (auth_role() IN ('super_admin', 'committee_admin', 'treasurer'))
  WITH CHECK (auth_role() IN ('super_admin', 'committee_admin', 'treasurer'));

CREATE POLICY audit_select ON audit_log FOR SELECT
  USING (auth_role() IN ('super_admin', 'committee_admin', 'treasurer'));
-- Insert into audit_log is performed by SECURITY DEFINER trigger; updates/deletes denied

CREATE POLICY notif_own ON notifications FOR ALL
  USING (profile_id = auth.uid()) WITH CHECK (profile_id = auth.uid());

-- Storage Buckets (safe idempotent creation when storage schema exists)
INSERT INTO storage.buckets (id, name, public)
VALUES ('public-media', 'public-media', true), ('private-docs', 'private-docs', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY storage_public_read ON storage.objects FOR SELECT
  USING (bucket_id = 'public-media');
CREATE POLICY storage_public_write ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'public-media' AND auth_role() IN ('super_admin', 'committee_admin'));
CREATE POLICY storage_private_read ON storage.objects FOR SELECT
  USING (bucket_id = 'private-docs' AND auth_role() IN ('super_admin', 'committee_admin', 'treasurer', 'coordinator', 'household'));
CREATE POLICY storage_private_write ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'private-docs' AND auth_role() IN ('super_admin', 'committee_admin', 'treasurer'));

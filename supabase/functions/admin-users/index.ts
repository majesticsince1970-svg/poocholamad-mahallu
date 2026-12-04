// supabase/functions/admin-users/index.ts
// Super-Admin User & Role Management Edge Function
// Creates real auth.users + profiles rows, hashes admin PINs server-side, manages coordinator areas.
// Deploy: supabase functions deploy admin-users

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const ADMIN_ROLES = new Set(['super_admin', 'committee_admin', 'treasurer', 'coordinator'])

function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '')
  if (digits.length === 10) return `+91${digits}`
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`
  return `+${digits}`
}

function phoneToInternalEmail(e164Phone: string): string {
  return `${e164Phone.replace(/\D/g, '')}@phone.poocholamad.local`
}

async function sha256(text: string): Promise<string> {
  const data = new TextEncoder().encode(text)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function jsonRes(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    const authHeader = req.headers.get('Authorization') ?? ''

    const adminClient = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    // Verify caller JWT & enforce super_admin role
    const token = authHeader.replace(/^Bearer\s+/i, '')
    const { data: callerAuth, error: callerErr } = await adminClient.auth.getUser(token)
    if (callerErr || !callerAuth?.user) {
      return jsonRes({ error: 'Unauthorized' }, 401)
    }

    const { data: callerProfile } = await adminClient
      .from('profiles')
      .select('role, is_active')
      .eq('id', callerAuth.user.id)
      .single()

    if (!callerProfile?.is_active || callerProfile.role !== 'super_admin') {
      return jsonRes({ error: 'Only super_admin can manage users and PINs.' }, 403)
    }

    const body = await req.json()
    const { action } = body

    if (action === 'create') {
      const phone = normalizePhone(body.phone || '')
      const displayName = String(body.display_name || '').trim()
      const role = String(body.role || 'household')
      const householdId = body.household_id || null
      const areaIds: string[] = Array.isArray(body.area_ids) ? body.area_ids : []
      const rawPin = body.pin ? String(body.pin).trim() : null

      if (!displayName || !/^\+91[6-9][0-9]{9}$/.test(phone)) {
        return jsonRes({ error: 'Valid display name and Indian phone number are required.' }, 400)
      }
      if (ADMIN_ROLES.has(role) && rawPin && !/^[0-9]{4}$/.test(rawPin)) {
        return jsonRes({ error: 'Admin PIN must be exactly 4 digits.' }, 400)
      }

      const email = phoneToInternalEmail(phone)
      const { data: createdAuth, error: createErr } = await adminClient.auth.admin.createUser({
        email,
        phone: phone.replace('+', ''),
        email_confirm: true,
        phone_confirm: true,
        user_metadata: { display_name: displayName },
      })

      if (createErr || !createdAuth?.user) {
        return jsonRes({ error: createErr?.message ?? 'Failed to create auth user.' }, 400)
      }

      const userId = createdAuth.user.id
      const pinHash = ADMIN_ROLES.has(role) && rawPin
        ? await sha256(`pmc-pin-v1:${userId}:${rawPin}`)
        : null

      const { data: prof, error: profErr } = await adminClient
        .from('profiles')
        .insert({
          id: userId,
          phone,
          display_name: displayName,
          role,
          household_id: householdId,
          is_active: true,
          pin_hash: pinHash,
          language: 'ml',
          created_by: callerAuth.user.id,
          updated_by: callerAuth.user.id,
        })
        .select('id, phone, display_name, role, household_id, is_active, language, last_login_at')
        .single()

      if (profErr) {
        await adminClient.auth.admin.deleteUser(userId)
        return jsonRes({ error: profErr.message }, 400)
      }

      if (role === 'coordinator' && areaIds.length > 0) {
        await adminClient
          .from('profile_areas')
          .insert(areaIds.map((area_id) => ({ profile_id: userId, area_id })))
        await adminClient
          .from('area_coordinators')
          .insert(areaIds.map((area_id) => ({ profile_id: userId, area_id })))
      }

      return jsonRes({ ok: true, profile: { ...prof, area_ids: areaIds } })
    }

    if (action === 'toggle_active') {
      const { user_id, is_active } = body
      const { error } = await adminClient
        .from('profiles')
        .update({ is_active: Boolean(is_active), updated_by: callerAuth.user.id })
        .eq('id', user_id)
      if (error) return jsonRes({ error: error.message }, 400)
      return jsonRes({ ok: true })
    }

    if (action === 'reset_pin') {
      const { user_id, pin } = body
      const cleanPin = String(pin || '').trim()
      if (!/^[0-9]{4}$/.test(cleanPin)) {
        return jsonRes({ error: 'PIN must be exactly 4 digits.' }, 400)
      }
      const pinHash = await sha256(`pmc-pin-v1:${user_id}:${cleanPin}`)
      const { error } = await adminClient
        .from('profiles')
        .update({ pin_hash: pinHash, updated_by: callerAuth.user.id })
        .eq('id', user_id)
      if (error) return jsonRes({ error: error.message }, 400)
      return jsonRes({ ok: true })
    }

    return jsonRes({ error: 'Unsupported action' }, 400)
  } catch (err) {
    return jsonRes({ error: String(err) }, 500)
  }
})

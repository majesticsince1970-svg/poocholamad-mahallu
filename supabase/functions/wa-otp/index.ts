// supabase/functions/wa-otp/index.ts
// Official WhatsApp Business Cloud API OTP + Server-side Admin PIN verification + Real Supabase Auth Session issuance
// Deploy: supabase functions deploy wa-otp --no-verify-jwt
// Required secrets in Supabase: WA_TOKEN, WA_PHONE_NUMBER_ID, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY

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

function secureOtp(): string {
  const buf = new Uint32Array(1)
  crypto.getRandomValues(buf)
  return String(100000 + (buf[0] % 900000))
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
    if (!supabaseUrl || !serviceKey) {
      return jsonRes({ error: 'Server auth configuration missing.' }, 500)
    }

    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const { action, phone: rawPhone, otp, pin } = await req.json()
    const phone = normalizePhone(rawPhone || '')
    const ip = req.headers.get('x-forwarded-for') ?? 'unknown'

    // Rate limit FIRST (before revealing anything about the number): max 3 OTP requests per phone per 10 minutes
    if (action === 'send') {
      const tenMinsAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString()
      const { count } = await supabase
        .from('otp_challenges')
        .select('id', { count: 'exact', head: true })
        .eq('phone', phone)
        .gte('created_at', tenMinsAgo)
      if ((count ?? 0) >= 3) {
        return jsonRes({ error: 'Too many OTP requests. Please try again in 10 minutes.' }, 429)
      }
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('id, phone, display_name, role, household_id, is_active, pin_hash, pin_failed_count, pin_locked_until, language')
      .eq('phone', phone)
      .eq('is_active', true)
      .is('deleted_at', null)
      .maybeSingle()

    // Same answer for registered and unregistered numbers, so nobody can check who is a member
    if (!profile) {
      if (action === 'send') {
        await supabase.from('otp_challenges').insert({
          phone,
          otp_hash: await sha256(`pmc-otp-v1:${phone}:${secureOtp()}:unregistered`),
          ip_address: ip,
          expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
        })
        return jsonRes({ ok: true, channel: 'whatsapp', needsPin: false, mustSetPin: false })
      }
      return jsonRes({ error: 'Invalid OTP code.' }, 400)
    }

    const isAdmin = ADMIN_ROLES.has(profile.role)

    if (action === 'send') {
      // Temporary test login (before WhatsApp is connected): a fixed code stored as a hash in dev_test_logins
      const { data: testLogin } = await supabase
        .from('dev_test_logins')
        .select('otp_hash, expires_at')
        .eq('phone', phone)
        .gt('expires_at', new Date().toISOString())
        .maybeSingle()
      if (testLogin) {
        await supabase.from('otp_challenges').insert({
          phone,
          otp_hash: testLogin.otp_hash,
          ip_address: ip,
          expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
        })
        return jsonRes({ ok: true, channel: 'test', needsPin: isAdmin, mustSetPin: isAdmin && !profile.pin_hash })
      }

      const code = secureOtp()
      const otpHash = await sha256(`pmc-otp-v1:${phone}:${code}`)
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString()

      const waToken = Deno.env.get('WA_TOKEN')
      const waPhoneId = Deno.env.get('WA_PHONE_NUMBER_ID')
      const channel = 'whatsapp'
      const sendError = jsonRes(
        { error: 'Could not send the login code on WhatsApp. Please contact the Mahallu office.' },
        503
      )

      if (!waToken || !waPhoneId) {
        return sendError
      }

      const waRes = await fetch(`https://graph.facebook.com/v20.0/${waPhoneId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${waToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: phone.replace('+', ''),
          type: 'template',
          template: {
            name: 'otp_login',
            language: { code: profile.language === 'en' ? 'en' : 'ml' },
            components: [
              { type: 'body', parameters: [{ type: 'text', text: code }] },
              { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: code }] },
            ],
          },
        }),
      })
      if (!waRes.ok) {
        // TODO (optional): send the SAME code by SMS through MSG91/Twilio here, using a Supabase secret.
        return sendError
      }

      // Store the challenge only after WhatsApp accepted the message, so failed sends do not use up the rate limit
      await supabase.from('otp_challenges').insert({
        phone,
        otp_hash: otpHash,
        ip_address: ip,
        expires_at: expiresAt,
      })

      return jsonRes({
        ok: true,
        channel,
        needsPin: isAdmin,
        mustSetPin: isAdmin && !profile.pin_hash,
      })
    }

    if (action === 'verify') {
      const otpHash = await sha256(`pmc-otp-v1:${phone}:${String(otp || '').trim()}`)
      const { data: challenge } = await supabase
        .from('otp_challenges')
        .select('*')
        .eq('phone', phone)
        .is('consumed_at', null)
        .gte('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false })
        .limit(1)
        .single()

      if (!challenge || challenge.attempts >= 5) {
        return jsonRes({ error: 'OTP expired or maximum attempts exceeded. Request a new OTP.' }, 400)
      }

      if (challenge.otp_hash !== otpHash) {
        await supabase
          .from('otp_challenges')
          .update({ attempts: challenge.attempts + 1 })
          .eq('id', challenge.id)
        return jsonRes({ error: 'Invalid OTP code.' }, 400)
      }

      // Server-side 4-digit PIN verification for admin roles (never verified in browser)
      if (isAdmin) {
        if (profile.pin_locked_until && new Date(profile.pin_locked_until) > new Date()) {
          return jsonRes({ error: 'Admin PIN is locked for 30 minutes after too many wrong attempts.' }, 423)
        }
        const cleanPin = String(pin || '').trim()
        if (!/^[0-9]{4}$/.test(cleanPin)) {
          return jsonRes({ error: 'A valid 4-digit Admin PIN is required.' }, 400)
        }
        const computedPinHash = await sha256(`pmc-pin-v1:${profile.id}:${cleanPin}`)
        if (!profile.pin_hash) {
          // First-time admin PIN setup
          await supabase.from('profiles').update({ pin_hash: computedPinHash, pin_failed_count: 0 }).eq('id', profile.id)
        } else if (profile.pin_hash !== computedPinHash) {
          // Wrong PIN counts against the OTP and against the PIN lock
          await supabase
            .from('otp_challenges')
            .update({ attempts: challenge.attempts + 1 })
            .eq('id', challenge.id)
          const failed = (profile.pin_failed_count ?? 0) + 1
          await supabase
            .from('profiles')
            .update({
              pin_failed_count: failed >= 5 ? 0 : failed,
              pin_locked_until: failed >= 5 ? new Date(Date.now() + 30 * 60 * 1000).toISOString() : null,
            })
            .eq('id', profile.id)
          return jsonRes({ error: 'Invalid 4-digit Admin PIN.' }, 401)
        } else if ((profile.pin_failed_count ?? 0) > 0) {
          await supabase.from('profiles').update({ pin_failed_count: 0, pin_locked_until: null }).eq('id', profile.id)
        }
      }

      // Consume OTP challenge
      await supabase
        .from('otp_challenges')
        .update({ consumed_at: new Date().toISOString() })
        .eq('id', challenge.id)

      // Ensure auth.users record exists and mint a real Supabase Auth session via magiclink token_hash
      const email = phoneToInternalEmail(phone)
      const { data: existingAuthUser } = await supabase.auth.admin.getUserById(profile.id)
      if (!existingAuthUser?.user) {
        await supabase.auth.admin.createUser({
          id: profile.id,
          email,
          phone: phone.replace('+', ''),
          email_confirm: true,
          phone_confirm: true,
          user_metadata: { display_name: profile.display_name },
        })
      } else if (existingAuthUser.user.email !== email) {
        await supabase.auth.admin.updateUserById(profile.id, {
          email,
          email_confirm: true,
        })
      }

      const { data: linkData, error: linkErr } = await supabase.auth.admin.generateLink({
        type: 'magiclink',
        email,
      })

      if (linkErr || !linkData?.properties?.hashed_token) {
        return jsonRes({ error: `Could not issue session: ${linkErr?.message ?? 'unknown error'}` }, 500)
      }

      await supabase
        .from('profiles')
        .update({ last_login_at: new Date().toISOString() })
        .eq('id', profile.id)

      // Never return pin_hash to client
      const { pin_hash: _omit, pin_failed_count: _f, pin_locked_until: _l, ...safeProfile } = profile
      return jsonRes({
        ok: true,
        token_hash: linkData.properties.hashed_token,
        email,
        profile: safeProfile,
      })
    }

    return jsonRes({ error: 'Unsupported action' }, 400)
  } catch (err) {
    return jsonRes({ error: String(err) }, 500)
  }
})

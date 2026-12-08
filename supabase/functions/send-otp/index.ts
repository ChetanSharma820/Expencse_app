// Supabase Edge Function: send-otp
// Deploy with: supabase functions deploy send-otp
// Set secrets in Supabase Dashboard -> Edge Functions -> Secrets:
//   RESEND_API_KEY, RESEND_FROM_EMAIL (for Email OTP)
//   FAST2SMS_API_KEY (for Indian Mobile SMS OTP) or TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { identifier, channel } = await req.json()
    if (!identifier || !['email', 'mobile'].includes(channel)) {
      return new Response(JSON.stringify({ error: 'Invalid identifier or channel' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const col = channel === 'email' ? 'email' : 'mobile_no'
    const { data: otpRow, error: otpErr } = await supabaseAdmin
      .from('otp_codes')
      .select('otp_code, email, mobile_no')
      .eq('channel', channel)
      .ilike(col, identifier.trim())
      .eq('verified', false)
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .limit(1)
      .single()

    if (otpErr || !otpRow) {
      return new Response(JSON.stringify({ error: 'Active OTP not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    if (channel === 'email') {
      const resendKey = Deno.env.get('RESEND_API_KEY')
      const fromEmail = Deno.env.get('RESEND_FROM_EMAIL') || 'onboarding@resend.dev'
      if (!resendKey) {
        return new Response(JSON.stringify({ delivered: false, reason: 'RESEND_API_KEY not set' }), {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }

      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [otpRow.email],
          subject: 'My Expense Manager - Password Reset OTP',
          html: `<p>Your password reset OTP is: <strong style="font-size:20px">${otpRow.otp_code}</strong></p><p>This OTP expires in 10 minutes.</p>`,
        }),
      })

      if (!res.ok) {
        const errText = await res.text()
        return new Response(JSON.stringify({ error: `Email send failed: ${errText}` }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }

      return new Response(JSON.stringify({ delivered: true, channel: 'email' }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Mobile SMS via Fast2SMS or Twilio
    const fast2smsKey = Deno.env.get('FAST2SMS_API_KEY')
    if (fast2smsKey) {
      const cleanNumber = otpRow.mobile_no.replace(/\D/g, '').slice(-10)
      const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: {
          authorization: fast2smsKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          route: 'q',
          message: `Your My Expense Manager OTP is ${otpRow.otp_code}. Valid for 10 minutes.`,
          numbers: cleanNumber,
        }),
      })
      if (!res.ok) {
        const errText = await res.text()
        return new Response(JSON.stringify({ error: `SMS send failed: ${errText}` }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }
      return new Response(JSON.stringify({ delivered: true, channel: 'mobile' }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const twilioSid = Deno.env.get('TWILIO_ACCOUNT_SID')
    const twilioToken = Deno.env.get('TWILIO_AUTH_TOKEN')
    const twilioFrom = Deno.env.get('TWILIO_FROM_NUMBER')
    if (twilioSid && twilioToken && twilioFrom) {
      const toNum = otpRow.mobile_no.startsWith('+') ? otpRow.mobile_no : `+91${otpRow.mobile_no}`
      const params = new URLSearchParams({
        To: toNum,
        From: twilioFrom,
        Body: `Your My Expense Manager OTP is ${otpRow.otp_code}. Valid for 10 minutes.`,
      })
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${btoa(`${twilioSid}:${twilioToken}`)}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: params.toString(),
        }
      )
      if (!res.ok) {
        const errText = await res.text()
        return new Response(JSON.stringify({ error: `Twilio SMS failed: ${errText}` }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }
      return new Response(JSON.stringify({ delivered: true, channel: 'mobile' }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    return new Response(
      JSON.stringify({ delivered: false, reason: 'SMS provider secrets not configured' }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})

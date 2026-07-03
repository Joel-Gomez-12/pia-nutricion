import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders } from '../_shared/cors.ts'

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'No autorizado' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Client with caller's JWT — for role verification via RLS
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    )

    // Admin client — for creating users
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )

    // Verify caller is a nutritionist
    const { data: { user: caller } } = await supabaseClient.auth.getUser()
    if (!caller) {
      return new Response(JSON.stringify({ error: 'No autorizado' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { data: callerProfile } = await supabaseAdmin
      .from('profiles')
      .select('role, clinic_id')
      .eq('id', caller.id)
      .single()

    if (callerProfile?.role !== 'nutritionist' || !callerProfile.clinic_id) {
      return new Response(JSON.stringify({ error: 'Solo nutricionistas pueden invitar pacientes' }), {
        status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const body = await req.json()
    const {
      email, full_name, goal = null, target_kcal = null,
      weight_kg = null, activity_level = null, intolerances = [],
    } = body

    if (!email || !full_name) {
      return new Response(JSON.stringify({ error: 'Email y nombre son obligatorios' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Invite patient — sends email with magic link
    const siteUrl = req.headers.get('origin') ?? Deno.env.get('SITE_URL') ?? ''
    const { data: inviteData, error: inviteError } = await supabaseAdmin.auth.admin.inviteUserByEmail(
      email,
      {
        redirectTo: `${siteUrl}/auth/callback`,
        data: { full_name },
      }
    )

    if (inviteError) {
      return new Response(JSON.stringify({ error: inviteError.message }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const newUserId = inviteData.user.id

    // Set role + name + clinic on the auto-created profile
    await supabaseAdmin
      .from('profiles')
      .update({ role: 'patient', full_name, clinic_id: callerProfile.clinic_id })
      .eq('id', newUserId)

    // Create patient record
    const { data: patient, error: patientError } = await supabaseAdmin
      .from('patients')
      .insert({
        profile_id: newUserId,
        clinic_id: callerProfile.clinic_id,
        nutritionist_id: caller.id,
        goal,
        target_kcal: target_kcal ? Number(target_kcal) : null,
        weight_kg: weight_kg ? Number(weight_kg) : null,
        activity_level,
        intolerances,
      })
      .select('id')
      .single()

    if (patientError) {
      return new Response(JSON.stringify({ error: patientError.message }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    return new Response(
      JSON.stringify({ success: true, patient_id: patient.id }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (err) {
    console.error(err)
    return new Response(JSON.stringify({ error: 'Error interno del servidor' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

// Public endpoint (the payment page has no login) — reached only by someone
// holding the charge's random token. Uses the service-role key deliberately,
// so it can decide exactly which fields are safe to return (never
// access_token, never other patients'/professionals' data), instead of
// exposing the `charges` table to anonymous reads via RLS.
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

export async function GET(_req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!token || token.length < 10) return NextResponse.json({ error: 'Link inválido.' }, { status: 400 })

  const { data: charge, error } = await supabaseAdmin
    .from('charges')
    .select('token, amount, description, status, provider, pix_copy_paste, manual_link, expires_at, paid_at, created_at, appointment_id, professional_id')
    .eq('token', token)
    .single()

  if (error || !charge) return NextResponse.json({ error: 'Cobrança não encontrada.' }, { status: 404 })

  let appointment: { appt_date: string, appt_time: string, appointment_type: string | null, client_name: string, appointment_price: number | null } | null = null
  if (charge.appointment_id) {
    const { data: appt } = await supabaseAdmin
      .from('appointments').select('appt_date, appt_time, appointment_type, client_name, appointment_price')
      .eq('id', charge.appointment_id).single()
    appointment = appt
  }

  const { data: professional } = await supabaseAdmin
    .from('profiles').select('name, profession, photo_url, slug').eq('id', charge.professional_id).single()

  const isExpired = charge.status === 'pending' && charge.expires_at && new Date(charge.expires_at) < new Date()

  return NextResponse.json({
    ok: true,
    charge: {
      amount: charge.amount,
      description: charge.description,
      status: isExpired ? 'expired' : charge.status,
      provider: charge.provider,
      pix_copy_paste: charge.provider !== 'manual_link' ? charge.pix_copy_paste : null,
      manual_link: charge.provider === 'manual_link' ? charge.manual_link : null,
      paid_at: charge.paid_at,
      created_at: charge.created_at,
    },
    appointment,
    professional,
  })
}

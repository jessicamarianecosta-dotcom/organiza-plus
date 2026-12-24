import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

// Depois de um agendamento público (feito por visitante sem login), liga o
// agendamento a um cadastro de paciente — criando-o se for a primeira vez
// desse telefone com esse profissional. A função SQL só usa dados que já
// estão na própria linha do agendamento (nome/telefone/e-mail), nunca um
// valor arbitrário vindo do corpo da requisição, então não há superfície
// para um chamador malicioso sobrescrever dado de outro paciente.
export async function POST(req: NextRequest) {
  const { appointment_id } = await req.json().catch(() => ({}))
  if (!appointment_id) return NextResponse.json({ error: 'appointment_id obrigatório.' }, { status: 400 })

  const admin = supabaseAdmin()
  const { data, error } = await admin.rpc('upsert_patient_from_appointment', { p_appointment_id: appointment_id })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ patient_id: data })
}

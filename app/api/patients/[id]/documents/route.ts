import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

// Documentos administrativos do paciente ficam em bucket privado — toda
// escrita e leitura passa por aqui, nunca por URL pública direta.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: patientId } = await params
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
  )
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 })

  const admin = supabaseAdmin()
  const { data: patient } = await admin.from('patients').select('id, professional_id').eq('id', patientId).single()
  if (!patient || patient.professional_id !== user.id) return NextResponse.json({ error: 'Paciente não encontrado.' }, { status: 404 })

  const formData = await req.formData()
  const file = formData.get('file') as File | null
  if (!file) return NextResponse.json({ error: 'Nenhum arquivo enviado.' }, { status: 400 })
  if (file.size > 10 * 1024 * 1024) return NextResponse.json({ error: 'Arquivo muito grande. Máximo 10MB.' }, { status: 400 })

  const ALLOWED_TYPES = ['documento','encaminhamento','relatorio','consentimento','contrato','exame','atestado','receita','foto_clinica','comprovante_vacinacao']
  const rawType = formData.get('document_type')
  const document_type = typeof rawType === 'string' && ALLOWED_TYPES.includes(rawType) ? rawType : 'documento'
  const rawExamId = formData.get('exam_id')
  let exam_id = typeof rawExamId === 'string' && rawExamId ? rawExamId : null
  if (exam_id) {
    const { data: exam } = await admin.from('medical_exams').select('id').eq('id', exam_id).eq('patient_id', patientId).eq('professional_id', user.id).maybeSingle()
    if (!exam) exam_id = null
  }

  const bytes = await file.arrayBuffer()
  const path = `${user.id}/${patientId}/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`
  const { error: upErr } = await admin.storage.from('patient-documents').upload(path, bytes, { contentType: file.type || 'application/octet-stream' })
  if (upErr) return NextResponse.json({ error: `Erro no envio: ${upErr.message}` }, { status: 500 })

  const { data: doc, error: insErr } = await admin.from('patient_documents').insert({
    patient_id: patientId, professional_id: user.id,
    file_url: path, file_name: file.name, file_type: file.type || null, file_size_bytes: file.size,
    document_type, exam_id,
  }).select('*').single()
  if (insErr) return NextResponse.json({ error: 'Erro ao registrar documento.' }, { status: 500 })

  return NextResponse.json({ document: doc })
}

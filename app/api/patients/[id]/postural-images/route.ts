import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

// Fotos da avaliação postural (Fisioterapia, Quiropraxia e Osteopatia) ficam
// em bucket privado próprio (postural-images): toda escrita e leitura passa
// por aqui, nunca por URL pública direta. Nenhuma análise automática da foto.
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
  if (!(file.type || '').startsWith('image/')) return NextResponse.json({ error: 'Envie uma foto (imagem).' }, { status: 400 })
  if (file.size > 15 * 1024 * 1024) return NextResponse.json({ error: 'Arquivo muito grande. Máximo 15MB.' }, { status: 400 })

  const ALLOWED_VIEWS = ['frente', 'lado_direito', 'lado_esquerdo', 'costas', 'outro']
  const rawView = formData.get('view')
  const view = typeof rawView === 'string' && ALLOWED_VIEWS.includes(rawView) ? rawView : 'outro'
  const notes = (formData.get('notes') as string) || null
  const rawEval = formData.get('evaluation_id')
  let evaluation_id: string | null = null
  if (typeof rawEval === 'string' && rawEval) {
    const { data: ev } = await admin.from('postural_evaluations').select('id, patient_id, professional_id').eq('id', rawEval).single()
    if (ev && ev.patient_id === patientId && ev.professional_id === user.id) evaluation_id = ev.id
  }

  const bytes = await file.arrayBuffer()
  const path = `${user.id}/${patientId}/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`
  const { error: upErr } = await admin.storage.from('postural-images').upload(path, bytes, { contentType: file.type || 'application/octet-stream' })
  if (upErr) return NextResponse.json({ error: `Erro no envio: ${upErr.message}` }, { status: 500 })

  const { data: image, error: insErr } = await admin.from('postural_images').insert({
    patient_id: patientId, professional_id: user.id, evaluation_id,
    view, storage_path: path, file_size_bytes: file.size, notes,
  }).select('*').single()
  if (insErr) {
    await admin.storage.from('postural-images').remove([path])
    return NextResponse.json({ error: 'Erro ao registrar a foto.' }, { status: 500 })
  }

  return NextResponse.json({ image })
}

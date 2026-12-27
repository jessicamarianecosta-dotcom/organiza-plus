import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

// Fotografias clínicas e radiografias ficam em bucket privado próprio
// (dental-images) — toda escrita e leitura passa por aqui, nunca por URL
// pública direta. Nenhuma interpretação/diagnóstico automático da imagem.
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
  if (file.size > 15 * 1024 * 1024) return NextResponse.json({ error: 'Arquivo muito grande. Máximo 15MB.' }, { status: 400 })

  const ALLOWED_TYPES = ['foto_intraoral', 'foto_extraoral', 'radiografia', 'panoramica', 'outro']
  const rawType = formData.get('image_type')
  const image_type = typeof rawType === 'string' && ALLOWED_TYPES.includes(rawType) ? rawType : 'outro'
  const tooth_code = (formData.get('tooth_code') as string) || null
  const region = (formData.get('region') as string) || null
  const notes = (formData.get('notes') as string) || null
  const rawTakenAt = formData.get('taken_at') as string | null
  const taken_at = rawTakenAt && /^\d{4}-\d{2}-\d{2}$/.test(rawTakenAt) ? rawTakenAt : undefined

  const bytes = await file.arrayBuffer()
  const path = `${user.id}/${patientId}/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`
  const { error: upErr } = await admin.storage.from('dental-images').upload(path, bytes, { contentType: file.type || 'application/octet-stream' })
  if (upErr) return NextResponse.json({ error: `Erro no envio: ${upErr.message}` }, { status: 500 })

  const { data: image, error: insErr } = await admin.from('dental_images').insert({
    patient_id: patientId, professional_id: user.id,
    tooth_code, region, image_type, storage_path: path, file_size_bytes: file.size,
    notes, ...(taken_at ? { taken_at } : {}),
  }).select('*').single()
  if (insErr) return NextResponse.json({ error: 'Erro ao registrar imagem.' }, { status: 500 })

  return NextResponse.json({ image })
}

import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { requireVerifiedSession } from '@/lib/jornadaAuth'
import { checkStorageCapacity } from '@/lib/entitlements'

const MAX_PHOTO_BYTES = 4 * 1024 * 1024 // 4MB — limite de tamanho exigido para fotos da Jornada

function detectImageType(head: Uint8Array): string | null {
  if (head[0] === 0xFF && head[1] === 0xD8 && head[2] === 0xFF) return 'image/jpeg'
  if (head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4E && head[3] === 0x47) return 'image/png'
  if (head[0] === 0x52 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x46
    && head[8] === 0x57 && head[9] === 0x45 && head[10] === 0x42 && head[11] === 0x50) return 'image/webp'
  return null
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const admin = supabaseAdmin()
  const { journey, error } = await requireVerifiedSession(admin, req, token)
  if (!journey) return NextResponse.json({ error }, { status: 401 })
  if (!journey.consent_accepted_at) {
    return NextResponse.json({ error: 'É necessário aceitar o termo de consentimento antes de enviar fotos.' }, { status: 403 })
  }

  const formData = await req.formData()
  const file = formData.get('file') as File | null
  const entryId = (formData.get('entry_id') as string | null) || null
  const caption = (formData.get('caption') as string | null) || null
  if (!file) return NextResponse.json({ error: 'Nenhum arquivo enviado.' }, { status: 400 })
  if (file.size > MAX_PHOTO_BYTES) {
    return NextResponse.json({ error: 'Foto muito grande. Máximo 4MB.' }, { status: 400 })
  }

  const bytes = await file.arrayBuffer()
  const head = new Uint8Array(bytes.slice(0, 12))
  const mime = detectImageType(head)
  if (!mime) return NextResponse.json({ error: 'Arquivo não é uma imagem válida (JPEG, PNG ou WebP).' }, { status: 400 })

  const capacity = await checkStorageCapacity(admin, journey.professional_id, file.size)
  if (!capacity.allowed) return NextResponse.json({ error: capacity.reason }, { status: 403 })

  const path = `${journey.id}/${Date.now()}.${mime.split('/')[1]}`
  const { error: upErr } = await admin.storage.from('journey-photos').upload(path, bytes, { contentType: mime, upsert: false })
  if (upErr) return NextResponse.json({ error: `Erro no envio: ${upErr.message}` }, { status: 500 })

  const { data: photo, error: insErr } = await admin.from('journey_photos').insert({
    journey_id: journey.id, entry_id: entryId, storage_path: path, caption, file_size_bytes: file.size,
  }).select('*').single()
  if (insErr) return NextResponse.json({ error: 'Erro ao registrar foto.' }, { status: 500 })

  return NextResponse.json({ photo })
}

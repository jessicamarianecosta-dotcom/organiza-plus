import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { requireVerifiedSession } from '@/lib/jornadaAuth'
import { checkStorageCapacity } from '@/lib/entitlements'

const MAX_VIDEO_BYTES = 80 * 1024 * 1024 // 80MB — limite de tamanho exigido para vídeos da Jornada

function detectVideoType(head: Uint8Array): string | null {
  // MP4/MOV: ftyp box a partir do byte 4
  if (head[4] === 0x66 && head[5] === 0x74 && head[6] === 0x79 && head[7] === 0x70) {
    const brand = String.fromCharCode(head[8], head[9], head[10], head[11])
    if (brand.startsWith('qt')) return 'video/quicktime'
    return 'video/mp4'
  }
  // WebM/Matroska container (gravação via MediaRecorder no navegador)
  if (head[0] === 0x1A && head[1] === 0x45 && head[2] === 0xDF && head[3] === 0xA3) return 'video/webm'
  return null
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const admin = supabaseAdmin()
  const { journey, error } = await requireVerifiedSession(admin, req, token)
  if (!journey) return NextResponse.json({ error }, { status: 401 })
  if (!journey.consent_accepted_at) {
    return NextResponse.json({ error: 'É necessário aceitar o termo de consentimento antes de enviar vídeos.' }, { status: 403 })
  }

  const formData = await req.formData()
  const file = formData.get('file') as File | null
  const entryId = (formData.get('entry_id') as string | null) || null
  const caption = (formData.get('caption') as string | null) || null
  if (!file) return NextResponse.json({ error: 'Nenhum arquivo enviado.' }, { status: 400 })
  if (file.size > MAX_VIDEO_BYTES) {
    return NextResponse.json({ error: 'Vídeo muito grande. Máximo 80MB.' }, { status: 400 })
  }

  const bytes = await file.arrayBuffer()
  const head = new Uint8Array(bytes.slice(0, 12))
  const mime = detectVideoType(head)
  if (!mime) return NextResponse.json({ error: 'Arquivo não é um vídeo válido (MP4, MOV ou WebM).' }, { status: 400 })

  const capacity = await checkStorageCapacity(admin, journey.professional_id, file.size)
  if (!capacity.allowed) return NextResponse.json({ error: capacity.reason }, { status: 403 })

  const ext = mime === 'video/mp4' ? 'mp4' : mime === 'video/quicktime' ? 'mov' : 'webm'
  const path = `${journey.id}/${Date.now()}.${ext}`
  const { error: upErr } = await admin.storage.from('journey-video').upload(path, bytes, { contentType: mime, upsert: false })
  if (upErr) return NextResponse.json({ error: `Erro no envio: ${upErr.message}` }, { status: 500 })

  const { data: video, error: insErr } = await admin.from('journey_videos').insert({
    journey_id: journey.id, entry_id: entryId, storage_path: path, caption, file_size_bytes: file.size,
  }).select('*').single()
  if (insErr) return NextResponse.json({ error: 'Erro ao registrar vídeo.' }, { status: 500 })

  return NextResponse.json({ video })
}

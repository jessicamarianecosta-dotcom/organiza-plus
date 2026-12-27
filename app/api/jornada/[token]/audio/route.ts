import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { requireVerifiedSession } from '@/lib/jornadaAuth'
import { checkStorageCapacity } from '@/lib/entitlements'

const MAX_AUDIO_BYTES = 15 * 1024 * 1024 // 15MB — limite de tamanho exigido para áudios da Jornada

function detectAudioType(head: Uint8Array): string | null {
  // MP3: ID3 tag ou frame sync direto
  if (head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33) return 'audio/mpeg'
  if (head[0] === 0xFF && (head[1] & 0xE0) === 0xE0) return 'audio/mpeg'
  // WAV: "RIFF"...."WAVE"
  if (head[0] === 0x52 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x46
    && head[8] === 0x57 && head[9] === 0x41 && head[10] === 0x56 && head[11] === 0x45) return 'audio/wav'
  // WebM/Matroska container (gravação via MediaRecorder no navegador)
  if (head[0] === 0x1A && head[1] === 0x45 && head[2] === 0xDF && head[3] === 0xA3) return 'audio/webm'
  // MP4/M4A: ftyp box a partir do byte 4
  if (head[4] === 0x66 && head[5] === 0x74 && head[6] === 0x79 && head[7] === 0x70) return 'audio/mp4'
  return null
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const admin = supabaseAdmin()
  const { journey, error } = await requireVerifiedSession(admin, req, token)
  if (!journey) return NextResponse.json({ error }, { status: 401 })
  if (!journey.consent_accepted_at) {
    return NextResponse.json({ error: 'É necessário aceitar o termo de consentimento antes de enviar áudios.' }, { status: 403 })
  }

  const formData = await req.formData()
  const file = formData.get('file') as File | null
  const entryId = (formData.get('entry_id') as string | null) || null
  const caption = (formData.get('caption') as string | null) || null
  if (!file) return NextResponse.json({ error: 'Nenhum arquivo enviado.' }, { status: 400 })
  if (file.size > MAX_AUDIO_BYTES) {
    return NextResponse.json({ error: 'Áudio muito grande. Máximo 15MB.' }, { status: 400 })
  }

  const bytes = await file.arrayBuffer()
  const head = new Uint8Array(bytes.slice(0, 12))
  const mime = detectAudioType(head)
  if (!mime) return NextResponse.json({ error: 'Arquivo não é um áudio válido (MP3, WAV, WebM ou M4A).' }, { status: 400 })

  const capacity = await checkStorageCapacity(admin, journey.professional_id, file.size)
  if (!capacity.allowed) return NextResponse.json({ error: capacity.reason }, { status: 403 })

  const ext = mime === 'audio/mpeg' ? 'mp3' : mime === 'audio/wav' ? 'wav' : mime === 'audio/mp4' ? 'm4a' : 'webm'
  const path = `${journey.id}/${Date.now()}.${ext}`
  const { error: upErr } = await admin.storage.from('journey-audio').upload(path, bytes, { contentType: mime, upsert: false })
  if (upErr) return NextResponse.json({ error: `Erro no envio: ${upErr.message}` }, { status: 500 })

  const { data: audio, error: insErr } = await admin.from('journey_audio').insert({
    journey_id: journey.id, entry_id: entryId, storage_path: path, caption, file_size_bytes: file.size,
  }).select('*').single()
  if (insErr) return NextResponse.json({ error: 'Erro ao registrar áudio.' }, { status: 500 })

  return NextResponse.json({ audio })
}

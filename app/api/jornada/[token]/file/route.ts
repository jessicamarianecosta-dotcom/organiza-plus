import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { requireVerifiedSession } from '@/lib/jornadaAuth'
import { checkStorageCapacity } from '@/lib/entitlements'

const MAX_FILE_BYTES = 20 * 1024 * 1024 // 20MB — exames/documentos em PDF ou imagem

function detectFileType(head: Uint8Array): string | null {
  // PDF
  if (head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46) return 'application/pdf'
  // JPEG
  if (head[0] === 0xFF && head[1] === 0xD8 && head[2] === 0xFF) return 'image/jpeg'
  // PNG
  if (head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4E && head[3] === 0x47) return 'image/png'
  return null
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const admin = supabaseAdmin()
  const { journey, error } = await requireVerifiedSession(admin, req, token)
  if (!journey) return NextResponse.json({ error }, { status: 401 })
  if (!journey.consent_accepted_at) {
    return NextResponse.json({ error: 'É necessário aceitar o termo de consentimento antes de enviar arquivos.' }, { status: 403 })
  }

  const formData = await req.formData()
  const file = formData.get('file') as File | null
  const entryId = (formData.get('entry_id') as string | null) || null
  const caption = (formData.get('caption') as string | null) || null
  if (!file) return NextResponse.json({ error: 'Nenhum arquivo enviado.' }, { status: 400 })
  if (file.size > MAX_FILE_BYTES) {
    return NextResponse.json({ error: 'Arquivo muito grande. Máximo 20MB.' }, { status: 400 })
  }

  const bytes = await file.arrayBuffer()
  const head = new Uint8Array(bytes.slice(0, 8))
  const mime = detectFileType(head)
  if (!mime) return NextResponse.json({ error: 'Arquivo não suportado. Envie um PDF, JPEG ou PNG.' }, { status: 400 })

  const capacity = await checkStorageCapacity(admin, journey.professional_id, file.size)
  if (!capacity.allowed) return NextResponse.json({ error: capacity.reason }, { status: 403 })

  const ext = mime === 'application/pdf' ? 'pdf' : mime === 'image/jpeg' ? 'jpg' : 'png'
  const path = `${journey.id}/${Date.now()}.${ext}`
  const { error: upErr } = await admin.storage.from('journey-files').upload(path, bytes, { contentType: mime, upsert: false })
  if (upErr) return NextResponse.json({ error: `Erro no envio: ${upErr.message}` }, { status: 500 })

  const { data: journeyFile, error: insErr } = await admin.from('journey_files').insert({
    journey_id: journey.id, entry_id: entryId, storage_path: path, caption, file_size_bytes: file.size,
  }).select('*').single()
  if (insErr) return NextResponse.json({ error: 'Erro ao registrar arquivo.' }, { status: 500 })

  return NextResponse.json({ file: journeyFile })
}

import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

const MAX_GALLERY_PHOTOS = 6
const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const MAX_VIDEO_BYTES = 20 * 1024 * 1024

function detectImageType(head: Uint8Array): string | null {
  if (head[0] === 0xFF && head[1] === 0xD8 && head[2] === 0xFF) return 'image/jpeg'
  if (head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4E && head[3] === 0x47) return 'image/png'
  if (head[0] === 0x52 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x46
    && head[8] === 0x57 && head[9] === 0x45 && head[10] === 0x42 && head[11] === 0x50) return 'image/webp'
  return null
}

function detectVideoType(head: Uint8Array): string | null {
  // MP4 / MOV family: 'ftyp' at bytes 4-7
  if (head[4] === 0x66 && head[5] === 0x74 && head[6] === 0x79 && head[7] === 0x70) return 'video/mp4'
  // WebM: EBML header 1A 45 DF A3
  if (head[0] === 0x1A && head[1] === 0x45 && head[2] === 0xDF && head[3] === 0xA3) return 'video/webm'
  return null
}

export async function POST(req: NextRequest) {
  try {
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
    )

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 })

    // Gallery and intro video are Premium-only features — checked server-side
    // since the dashboard UI gate is not a security boundary on its own.
    const { data: profile } = await supabase
      .from('profiles')
      .select('plan, plan_active, gallery_urls')
      .eq('id', user.id)
      .single()

    if (!(profile?.plan === 'premium' && profile?.plan_active)) {
      return NextResponse.json({ error: 'Galeria de fotos e vídeo são recursos exclusivos do plano Premium.' }, { status: 403 })
    }

    const formData = await req.formData()
    const kind = formData.get('kind') as string | null
    const file = formData.get('file') as File | null
    if (!file || (kind !== 'gallery' && kind !== 'video')) {
      return NextResponse.json({ error: 'Requisição inválida.' }, { status: 400 })
    }

    const bytes = await file.arrayBuffer()
    const head = new Uint8Array(bytes.slice(0, 12))
    const ts = Date.now()

    if (kind === 'gallery') {
      if (file.size > MAX_IMAGE_BYTES) {
        return NextResponse.json({ error: 'Imagem muito grande. Máximo 5MB.' }, { status: 400 })
      }
      const mime = detectImageType(head)
      if (!mime) {
        return NextResponse.json({ error: 'Arquivo não é uma imagem válida (JPEG, PNG ou WebP).' }, { status: 400 })
      }
      const existing = profile?.gallery_urls ?? []
      if (existing.length >= MAX_GALLERY_PHOTOS) {
        return NextResponse.json({ error: `Limite de ${MAX_GALLERY_PHOTOS} fotos na galeria atingido.` }, { status: 400 })
      }

      const path = `gallery/${user.id}_${ts}.jpg`
      const { error: upErr } = await supabase.storage.from('gallery').upload(path, bytes, { contentType: mime, upsert: false })
      if (upErr) return NextResponse.json({ error: `Erro no Storage: ${upErr.message}` }, { status: 500 })

      const { data: { publicUrl } } = supabase.storage.from('gallery').getPublicUrl(path)
      const updated = [...existing, publicUrl]
      const { error: dbErr } = await supabase.from('profiles').update({ gallery_urls: updated }).eq('id', user.id)
      if (dbErr) return NextResponse.json({ error: `Erro ao salvar: ${dbErr.message}` }, { status: 500 })

      return NextResponse.json({ url: publicUrl, gallery_urls: updated })
    }

    // kind === 'video'
    if (file.size > MAX_VIDEO_BYTES) {
      return NextResponse.json({ error: 'Vídeo muito grande. Máximo 20MB.' }, { status: 400 })
    }
    const mime = detectVideoType(head)
    if (!mime) {
      return NextResponse.json({ error: 'Arquivo não é um vídeo válido (MP4 ou WebM).' }, { status: 400 })
    }
    const ext = mime === 'video/webm' ? 'webm' : 'mp4'
    const path = `videos/${user.id}_${ts}.${ext}`
    const { error: upErr } = await supabase.storage.from('gallery').upload(path, bytes, { contentType: mime, upsert: true })
    if (upErr) return NextResponse.json({ error: `Erro no Storage: ${upErr.message}` }, { status: 500 })

    const { data: { publicUrl } } = supabase.storage.from('gallery').getPublicUrl(path)
    const { error: dbErr } = await supabase.from('profiles').update({ intro_video_url: publicUrl }).eq('id', user.id)
    if (dbErr) return NextResponse.json({ error: `Erro ao salvar: ${dbErr.message}` }, { status: 500 })

    return NextResponse.json({ url: publicUrl })
  } catch (err) {
    console.error('[upload-media] Unexpected error:', err)
    return NextResponse.json({ error: `Erro inesperado: ${String(err)}` }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
    )
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 })

    const body = await req.json().catch(() => ({}))
    const { kind, url } = body as { kind?: string; url?: string }

    if (kind === 'video') {
      const { error } = await supabase.from('profiles').update({ intro_video_url: null }).eq('id', user.id)
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      return NextResponse.json({ ok: true })
    }

    if (kind === 'gallery' && url) {
      const { data: profile } = await supabase.from('profiles').select('gallery_urls').eq('id', user.id).single()
      const updated = (profile?.gallery_urls ?? []).filter((u: string) => u !== url)
      const { error } = await supabase.from('profiles').update({ gallery_urls: updated }).eq('id', user.id)
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      return NextResponse.json({ ok: true, gallery_urls: updated })
    }

    return NextResponse.json({ error: 'Requisição inválida.' }, { status: 400 })
  } catch (err) {
    return NextResponse.json({ error: `Erro inesperado: ${String(err)}` }, { status: 500 })
  }
}

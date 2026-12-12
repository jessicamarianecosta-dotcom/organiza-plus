import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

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

    const formData = await req.formData()
    const file = formData.get('file') as File | null
    if (!file) return NextResponse.json({ error: 'Nenhum arquivo enviado.' }, { status: 400 })

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: 'Arquivo muito grande. Máximo 5MB.' }, { status: 400 })
    }

    // Always store as JPEG with a cache-bust timestamp to force CDN refresh
    const ts   = Date.now()
    const path = `avatars/${user.id}_${ts}.jpg`

    const bytes = await file.arrayBuffer()

    // The response is always served with contentType 'image/jpeg' below, so
    // this isn't an XSS vector either way — but without checking the actual
    // bytes, any file (not just an image) would be accepted and silently
    // fail to render as a photo. Check the magic bytes of the three formats
    // the cropper can realistically produce (JPEG/PNG/WebP) before upload.
    const head = new Uint8Array(bytes.slice(0, 12))
    const isJpeg = head[0] === 0xFF && head[1] === 0xD8 && head[2] === 0xFF
    const isPng  = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4E && head[3] === 0x47
    const isWebp = head[0] === 0x52 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x46
                && head[8] === 0x57 && head[9] === 0x45 && head[10] === 0x42 && head[11] === 0x50
    if (!isJpeg && !isPng && !isWebp) {
      return NextResponse.json({ error: 'Arquivo não é uma imagem válida (JPEG, PNG ou WebP).' }, { status: 400 })
    }

    const { error: upErr } = await supabase.storage
      .from('profiles')
      .upload(path, bytes, { contentType: 'image/jpeg', upsert: true })

    if (upErr) {
      console.error('[upload] Storage error:', upErr)
      return NextResponse.json({ error: `Erro no Storage: ${upErr.message}` }, { status: 500 })
    }

    const { data: { publicUrl } } = supabase.storage.from('profiles').getPublicUrl(path)

    const { error: dbErr } = await supabase
      .from('profiles')
      .update({ photo_url: publicUrl })
      .eq('id', user.id)

    if (dbErr) {
      console.error('[upload] DB update error:', dbErr)
      // Return the URL anyway — the photo was uploaded; the caller can retry saving
    }

    return NextResponse.json({ url: publicUrl })
  } catch (err) {
    console.error('[upload] Unexpected error:', err)
    return NextResponse.json({ error: `Erro inesperado: ${String(err)}` }, { status: 500 })
  }
}

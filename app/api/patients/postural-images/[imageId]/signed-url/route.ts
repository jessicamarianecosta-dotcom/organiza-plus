import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export async function GET(req: NextRequest, { params }: { params: Promise<{ imageId: string }> }) {
  const { imageId } = await params
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
  )
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 })

  const admin = supabaseAdmin()
  const { data: image } = await admin.from('postural_images').select('*').eq('id', imageId).single()
  if (!image || image.professional_id !== user.id) return NextResponse.json({ error: 'Foto não encontrada.' }, { status: 404 })

  const { data: signed, error } = await admin.storage.from('postural-images').createSignedUrl(image.storage_path, 180)
  if (error || !signed) return NextResponse.json({ error: 'Erro ao gerar link.' }, { status: 500 })

  return NextResponse.json({ url: signed.signedUrl })
}

import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

// Fotos da Jornada ficam em bucket privado. O profissional só recebe uma
// signed URL de curta duração, e só depois de confirmarmos que a foto
// pertence a uma Jornada dele — nunca uma URL pública permanente.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
  )
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 })

  const admin = supabaseAdmin()
  const { data: photo } = await admin.from('journey_photos').select('*, journeys!inner(professional_id)').eq('id', id).single()
  const ownerId = (photo as unknown as { journeys: { professional_id: string } } | null)?.journeys.professional_id
  if (!photo || ownerId !== user.id) {
    return NextResponse.json({ error: 'Foto não encontrada.' }, { status: 404 })
  }

  const { data: signed, error } = await admin.storage.from('journey-photos').createSignedUrl(photo.storage_path, 300)
  if (error || !signed) return NextResponse.json({ error: 'Erro ao gerar link da foto.' }, { status: 500 })

  return NextResponse.json({ url: signed.signedUrl })
}

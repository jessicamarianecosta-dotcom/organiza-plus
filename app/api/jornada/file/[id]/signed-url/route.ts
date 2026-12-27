import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

// Arquivos da Jornada ficam em bucket privado. O profissional só recebe uma
// signed URL de curta duração, e só depois de confirmarmos que o arquivo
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
  const { data: file } = await admin.from('journey_files').select('*, journeys!inner(professional_id)').eq('id', id).single()
  const ownerId = (file as unknown as { journeys: { professional_id: string } } | null)?.journeys.professional_id
  if (!file || ownerId !== user.id) {
    return NextResponse.json({ error: 'Arquivo não encontrado.' }, { status: 404 })
  }

  const { data: signed, error } = await admin.storage.from('journey-files').createSignedUrl(file.storage_path, 300)
  if (error || !signed) return NextResponse.json({ error: 'Erro ao gerar link do arquivo.' }, { status: 500 })

  return NextResponse.json({ url: signed.signedUrl })
}

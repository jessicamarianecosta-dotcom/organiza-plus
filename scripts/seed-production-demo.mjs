// Seed de dados FICTÍCIOS para o projeto Supabase REAL do Organiza+.
// Roda com as credenciais do projeto real, lidas de variáveis de ambiente (nunca hardcoded). NÃO toca em nenhum usuário/paciente/agendamento já existente: cria um profissional de demonstração novo, com e-mail próprio, e todos os dados ficam amarrados a ele (professional_id).
import { createClient } from '@supabase/supabase-js'

// Rode assim, com as credenciais do projeto REAL (nunca commitadas):
//   SUPABASE_URL=https://fqxwmvcxxhtgbxsuqaty.supabase.co \
//   SUPABASE_SERVICE_ROLE_KEY=xxxx \
//   DEMO_PASSWORD=uma-senha-sua \
//   node scripts/seed-production-demo.mjs
const URL = process.env.SUPABASE_URL
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!URL || !SERVICE_KEY) {
  console.error('Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY (do projeto real) antes de rodar.')
  process.exit(1)
}

const admin = createClient(URL, SERVICE_KEY, { auth: { autoRefreshToken: false, persistSession: false } })

async function main() {
  const email = 'demo.nutri@organizaplus.test'
  const password = process.env.DEMO_PASSWORD
  if (!password) { console.error('Defina DEMO_PASSWORD (a senha que a conta de teste vai ter) antes de rodar.'); process.exit(1) }

  const { data: existing } = await admin.auth.admin.listUsers()
  let user = existing.users.find(u => u.email === email)
  if (!user) {
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
    if (error) throw error
    user = data.user
  }
  console.log('Usuário demo:', user.id, email)

  await admin.from('profiles').upsert({
    id: user.id,
    name: 'Dra. Helena Martins',
    slug: 'helena-martins',
    profession: 'Nutricionista',
    bio: 'Nutricionista clínica e esportiva, especialista em reeducação alimentar.',
    whatsapp: '11987654321',
    city: 'São Paulo', state: 'SP',
    specialties: ['Emagrecimento', 'Nutrição Funcional'],
    online: true, in_person: true,
    plan: 'premium', plan_active: true,
    online_price: 180, presential_price: 220,
    onboarding_done: true,
    email,
  })

  const patientsSeed = [
    { name: 'Mariana Alves', phone: '11988887777', email: 'mariana@example.com', birth_date: '1990-04-12' },
    { name: 'Carlos Eduardo', phone: '11977776666', email: 'carlos@example.com', birth_date: '1985-09-01' },
    { name: 'Juliana Prado', phone: '11966665555', email: null, birth_date: '1998-01-20' },
  ]
  const patientIds = []
  for (const p of patientsSeed) {
    const { data, error } = await admin.from('patients')
      .upsert({ professional_id: user.id, ...p }, { onConflict: 'professional_id,phone' })
      .select('id').single()
    if (error) throw error
    patientIds.push(data.id)
  }
  console.log('Pacientes:', patientIds.length)

  const servicesSeed = [
    { name: 'Consulta inicial', description: 'Avaliação completa + plano alimentar', duration_minutes: 60, price: 220, modality: 'ambos', sort_order: 1 },
    { name: 'Retorno', description: 'Acompanhamento mensal', duration_minutes: 30, price: 120, modality: 'ambos', sort_order: 2 },
    { name: 'Avaliação esportiva', description: 'Foco em performance e hipertrofia', duration_minutes: 50, price: 180, modality: 'presencial', sort_order: 3 },
  ]
  for (const s of servicesSeed) {
    await admin.from('services').insert({ professional_id: user.id, ...s })
  }
  console.log('Serviços:', servicesSeed.length)

  // Jornada ativa para a primeira paciente, com template de nutrição.
  const { data: journey, error: jErr } = await admin.from('journeys').insert({
    professional_id: user.id,
    patient_id: patientIds[0],
    profession_template: 'nutricao',
    verification_method: 'birth_date',
    consent_accepted_at: new Date().toISOString(),
    consent_version: 'v1',
  }).select('id, access_token').single()
  if (jErr) throw jErr
  console.log('Jornada criada. Token de acesso (para teste local):', journey.access_token)

  const activityTypes = [
    { type_key: 'meal_log', label: 'Refeição', sort_order: 1 },
    { type_key: 'water_log', label: 'Água', sort_order: 2 },
    { type_key: 'mood_log', label: 'Humor', sort_order: 3 },
  ]
  for (const a of activityTypes) {
    await admin.from('journey_activity_types').insert({ journey_id: journey.id, ...a })
  }

  await admin.from('journey_goals').insert([
    { journey_id: journey.id, kind: 'goal', title: 'Beber 2L de água por dia', target_value: 2000, unit: 'ml', frequency: 'daily' },
    { journey_id: journey.id, kind: 'challenge', title: 'Registrar 5 refeições esta semana', target_value: 5, unit: 'refeições', frequency: 'weekly' },
  ])

  await admin.from('journey_entries').insert([
    { journey_id: journey.id, type_key: 'water_log', data: { ml: 1500 } },
    { journey_id: journey.id, type_key: 'meal_log', data: { description: 'Salada com frango grelhado' } },
  ])

  // Segunda jornada, sem consentimento ainda aceito — para testar a tela
  // de consentimento isoladamente.
  const { data: journey2 } = await admin.from('journeys').insert({
    professional_id: user.id, patient_id: patientIds[1],
    profession_template: 'nutricao', verification_method: 'phone_last4',
  }).select('id, access_token').single()
  await admin.from('journey_activity_types').insert(activityTypes.map(a => ({ journey_id: journey2.id, ...a })))
  console.log('Jornada 2 (sem consentimento) token:', journey2.access_token)

  console.log('\nSeed concluído.')
  console.log('Login demo -> email:', email, '(senha: a que você passou em DEMO_PASSWORD)')
  console.log('Link de Jornada demo -> /jornada/' + journey.access_token)
}

main().catch(e => { console.error(e); process.exit(1) })

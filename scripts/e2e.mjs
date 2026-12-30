import { chromium } from 'playwright'

const BASE = 'http://localhost:3000'
const EMAIL = 'demo.nutri@organizaplus.test'
const PASSWORD = process.env.DEMO_PASSWORD
if (!PASSWORD) { console.error('Defina DEMO_PASSWORD (senha da conta de teste) antes de rodar.'); process.exit(1) }

function log(step) { console.log('==>', step) }

async function main() {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', headless: true, args: ['--no-sandbox'] })
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push('pageerror: ' + e.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push('console: ' + msg.text()) })

  log('login')
  await page.goto(BASE + '/login')
  await page.fill('input[type=email]', EMAIL)
  await page.fill('input[type=password]', PASSWORD)
  await page.click('button[type=submit]')
  await page.waitForURL('**/dashboard**', { timeout: 15000 })
  await page.waitForLoadState('networkidle')
  await page.screenshot({ path: '/tmp/e2e-01-dashboard.png' })

  log('pacientes list')
  await page.goto(BASE + '/dashboard/pacientes', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('text=Pacientes')
  await page.screenshot({ path: '/tmp/e2e-02-pacientes.png' })

  log('open first patient')
  await page.click('text=Mariana Alves')
  await page.waitForSelector('text=Histórico de agendamentos')
  await page.screenshot({ path: '/tmp/e2e-03-paciente-detail.png' })

  log('servicos')
  await page.goto(BASE + '/dashboard/servicos', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('text=Consulta inicial')
  await page.screenshot({ path: '/tmp/e2e-04-servicos.png' })

  log('jornada list')
  await page.goto(BASE + '/dashboard/jornada', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('text=Organiza+ Jornada')
  await page.screenshot({ path: '/tmp/e2e-05-jornada-list.png' })

  log('open journey detail (Mariana Alves — verificação por data de nascimento)')
  const journeyLink = page.locator('a[href^="/dashboard/jornada/"]', { hasText: 'Mariana Alves' })
  await journeyLink.click()
  await page.waitForSelector('text=Link de acesso do paciente')
  await page.screenshot({ path: '/tmp/e2e-06-jornada-detail.png' })

  const linkInput = await page.locator('input[readonly]').first().inputValue()
  console.log('Journey link:', linkInput)
  const token = linkInput.split('/jornada/')[1]

  log('planos page (pricing + addon infra)')
  await page.goto(BASE + '/planos', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('text=Essencial')
  await page.screenshot({ path: '/tmp/e2e-07-planos.png' })

  await page.close()

  log('patient-facing journey flow (new context, no professional session)')
  const page2 = await browser.newPage()
  page2.on('pageerror', e => errors.push('pageerror(patient): ' + e.message))
  await page2.goto(BASE + '/jornada/' + token)
  await page2.waitForSelector('text=Bem-vindo')
  await page2.screenshot({ path: '/tmp/e2e-08-jornada-verify.png' })

  // verification method is birth_date for this seeded journey
  await page2.fill('input[type=date]', '1990-04-12')
  await page2.click('text=Continuar')

  // O seed já aceitou o consentimento para esta Jornada (fluxo normal é
  // pedir consentimento na primeira vez; aqui testamos o caso "já aceito").
  await page2.waitForSelector('text=O que você quer registrar hoje?', { timeout: 10000 })
  await page2.screenshot({ path: '/tmp/e2e-10-jornada-home.png' })

  log('register a water entry')
  await page2.click('text=Água')
  await page2.waitForSelector('text=Quantidade (ml)')
  await page2.fill('input[type=number]', '500')
  await page2.click('text=Salvar registro')
  await page2.waitForSelector('text=O que você quer registrar hoje?', { timeout: 10000 })
  await page2.screenshot({ path: '/tmp/e2e-11-jornada-after-entry.png' })

  await page2.close()
  await browser.close()

  if (errors.length) {
    console.log('\n--- ERROS DE CONSOLE/PÁGINA ---')
    errors.forEach(e => console.log(e))
    process.exitCode = 1
  } else {
    console.log('\nTudo certo, sem erros de console/página.')
  }
}

main().catch(e => { console.error('FALHA:', e); process.exit(1) })

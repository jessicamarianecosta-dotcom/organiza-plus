import { chromium } from 'playwright'
const BASE = 'http://localhost:3000'
const DEMO_PASSWORD = process.env.DEMO_PASSWORD
if (!DEMO_PASSWORD) { console.error('Defina DEMO_PASSWORD (senha da conta de teste) antes de rodar.'); process.exit(1) }

async function main() {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', headless: true, args: ['--no-sandbox'] })
  const page = await browser.newPage()

  await page.goto(BASE + '/login')
  await page.fill('input[type=email]', 'demo.nutri@organizaplus.test')
  await page.fill('input[type=password]', DEMO_PASSWORD)
  await page.click('button[type=submit]')
  await page.waitForURL('**/dashboard**')
  await page.waitForLoadState('networkidle')

  // Juliana Prado (3º paciente) ainda não tem Jornada — tentar criar uma
  // agora que o limite (2) já está no máximo deve ser bloqueado pelo servidor.
  await page.goto(BASE + '/dashboard/pacientes', { waitUntil: 'domcontentloaded' })
  await page.click('text=Juliana Prado')
  await page.waitForSelector('text=Criar Jornada')
  await page.click('text=Criar Jornada')
  await page.waitForSelector('text=Limite de', { timeout: 5000 })
  console.log('OK: bloqueado pelo limite do servidor, como esperado.')
  await page.screenshot({ path: '/tmp/e2e-13-limit-blocked.png' })

  await browser.close()
}
main().catch(e => { console.error('FALHA:', e); process.exit(1) })

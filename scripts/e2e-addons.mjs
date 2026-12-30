import { chromium } from 'playwright'
const BASE = 'http://localhost:3000'
const DEMO_PASSWORD = process.env.DEMO_PASSWORD
if (!DEMO_PASSWORD) { console.error('Defina DEMO_PASSWORD (senha da conta de teste) antes de rodar.'); process.exit(1) }

async function main() {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', headless: true, args: ['--no-sandbox'] })
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))

  await page.goto(BASE + '/login')
  await page.fill('input[type=email]', 'demo.nutri@organizaplus.test')
  await page.fill('input[type=password]', DEMO_PASSWORD)
  await page.click('button[type=submit]')
  await page.waitForURL('**/dashboard**')
  await page.waitForLoadState('networkidle')

  await page.goto(BASE + '/dashboard/jornada/complementos', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('text=Ampliar minha Jornada')
  await page.screenshot({ path: '/tmp/e2e-12-complementos.png' })

  await browser.close()
  if (errors.length) { console.log('ERRORS', errors); process.exit(1) }
  console.log('OK complementos')
}
main().catch(e => { console.error('FALHA:', e); process.exit(1) })

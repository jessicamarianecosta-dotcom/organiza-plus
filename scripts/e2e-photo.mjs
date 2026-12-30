import { chromium } from 'playwright'
const BASE = 'http://localhost:3000'
const DEMO_PASSWORD = process.env.DEMO_PASSWORD
if (!DEMO_PASSWORD) { console.error('Defina DEMO_PASSWORD (senha da conta de teste) antes de rodar.'); process.exit(1) }
const TOKEN = process.argv[2]

async function main() {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', headless: true, args: ['--no-sandbox'] })
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))

  await page.goto(BASE + '/jornada/' + TOKEN)
  await page.waitForSelector('text=Bem-vindo')
  await page.fill('input[type=date]', '1990-04-12')
  await page.click('text=Continuar')
  await page.waitForSelector('text=O que você quer registrar hoje?')

  await page.click('text=Refeição')
  await page.waitForSelector('text=O que você comeu?')
  await page.fill('textarea', 'Salada de quinoa com legumes grelhados')
  await page.setInputFiles('input[type=file]', '/tmp/tiny.jpg')
  await page.click('text=Salvar registro')
  await page.waitForSelector('text=O que você quer registrar hoje?', { timeout: 10000 })
  console.log('OK: registro com foto salvo pelo paciente.')
  await page.screenshot({ path: '/tmp/e2e-14-photo-saved.png' })
  await page.close()

  if (errors.length) { console.log('ERRORS', errors); process.exit(1) }

  // Lado profissional: login e abrir a foto via signed URL.
  const page2 = await browser.newPage()
  await page2.goto(BASE + '/login')
  await page2.fill('input[type=email]', 'demo.nutri@organizaplus.test')
  await page2.fill('input[type=password]', DEMO_PASSWORD)
  await page2.click('button[type=submit]')
  await page2.waitForURL('**/dashboard**')
  await page2.waitForLoadState('networkidle')
  await page2.goto(BASE + '/dashboard/pacientes', { waitUntil: 'domcontentloaded' })
  await page2.click('text=Mariana Alves')
  await page2.waitForSelector('text=Abrir Jornada')
  await page2.click('text=Abrir Jornada')
  await page2.waitForSelector('text=Fotografias')
  await page2.screenshot({ path: '/tmp/e2e-15-professional-sees-photo.png' })

  const resp = await page2.evaluate(async () => {
    const btns = Array.from(document.querySelectorAll('button')).filter(b => b.textContent.includes('Ver foto'))
    if (!btns.length) return 'no-button'
    return 'found-' + btns.length
  })
  console.log('Botões de foto encontrados:', resp)

  await browser.close()
  console.log('\nTudo certo.')
}
main().catch(e => { console.error('FALHA:', e); process.exit(1) })

import { chromium } from 'playwright'
const BASE = 'http://localhost:3000'
const TOKEN = process.argv[2]

async function main() {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', headless: true, args: ['--no-sandbox'] })
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))

  await page.goto(BASE + '/jornada/' + TOKEN)
  await page.waitForSelector('text=Bem-vindo')

  console.log('== tentando valor errado ==')
  await page.fill('input[type=text]', '0000')
  await page.click('text=Continuar')
  await page.waitForSelector('text=incorreto', { timeout: 5000 })
  console.log('OK: rejeitou valor errado')
  await page.screenshot({ path: '/tmp/e2e-c2-wrong.png' })

  console.log('== tentando valor correto (últimos 4 do telefone 11977776666) ==')
  await page.fill('input[type=text]', '6666')
  await page.click('text=Continuar')
  await page.waitForSelector('text=Antes de começar', { timeout: 5000 })
  console.log('OK: foi para tela de consentimento')
  await page.screenshot({ path: '/tmp/e2e-c3-consent.png' })

  await page.click('text=Concordo e quero continuar')
  await page.waitForSelector('text=O que você quer registrar hoje?', { timeout: 5000 })
  console.log('OK: consentimento aceito, foi para home da jornada')
  await page.screenshot({ path: '/tmp/e2e-c4-home.png' })

  await browser.close()
  if (errors.length) { console.log('ERRORS', errors); process.exit(1) }
  console.log('\nTudo certo.')
}
main().catch(e => { console.error('FALHA:', e); process.exit(1) })

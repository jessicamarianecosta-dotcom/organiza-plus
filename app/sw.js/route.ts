// Service worker servido como rota dinâmica (em vez de public/sw.js estático)
// justamente para que o conteúdo mude a cada deploy. O navegador só detecta
// "tem versão nova" quando os bytes do próprio sw.js mudam — um arquivo
// estático idêntico em todo deploy nunca dispara esse aviso.
export const dynamic = 'force-dynamic'

const BUILD_ID =
  process.env.VERCEL_GIT_COMMIT_SHA ||
  process.env.VERCEL_DEPLOYMENT_ID ||
  String(Date.now())

const SW_SOURCE = `// build: ${BUILD_ID}
// Continua minimalista: não cacheia nada, só existe pra (a) tornar o app
// instalável e (b) avisar quando há uma versão nova, via o fluxo de
// "waiting" abaixo.
self.addEventListener('install', () => {
  // Não chama skipWaiting() aqui de propósito: o novo worker fica em
  // "waiting" até o cliente confirmar (clique no aviso "Atualizar").
})

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('fetch', () => {
  // No-op: intencionalmente não intercepta nem cacheia requisições.
})
`

export async function GET() {
  return new Response(SW_SOURCE, {
    headers: {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Cache-Control': 'no-cache',
      'Service-Worker-Allowed': '/',
    },
  })
}

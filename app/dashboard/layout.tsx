import { RegisterServiceWorker } from '../register-sw'

// Layout exclusivo da área logada (/dashboard e sub-rotas). O service worker
// só é registrado aqui de propósito: o aviso de "nova versão disponível"
// não deve aparecer pra quem só está visitando a página pública (landing).
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <RegisterServiceWorker />
    </>
  )
}

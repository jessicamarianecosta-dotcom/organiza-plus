'use client'
import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase, getUserSafe, AddonCatalogItem, SubscriptionAddon, AccountEntitlements, AccountUsage } from '@/lib/supabase'
import { T, GlobalStyles, Btn, Alert } from '@/lib/ds'
import { ArrowLeft, Package } from 'lucide-react'

export default function Complementos() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [catalog, setCatalog] = useState<AddonCatalogItem[]>([])
  const [active, setActive] = useState<SubscriptionAddon[]>([])
  const [ent, setEnt] = useState<AccountEntitlements | null>(null)
  const [usage, setUsage] = useState<AccountUsage | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    const { user } = await getUserSafe()
    if (!user) { router.push('/login'); return }
    const [{ data: c }, { data: a }, { data: e }, { data: u }] = await Promise.all([
      supabase.from('addon_catalog').select('*').eq('active', true).order('sort_order'),
      supabase.from('subscription_addons').select('*').eq('professional_id', user.id).eq('status', 'active'),
      supabase.from('account_entitlements').select('*').eq('professional_id', user.id).single(),
      supabase.from('account_usage').select('*').eq('professional_id', user.id).single(),
    ])
    setCatalog((c || []) as AddonCatalogItem[])
    setActive((a || []) as SubscriptionAddon[])
    setEnt(e as AccountEntitlements | null)
    setUsage(u as AccountUsage | null)
    setLoading(false)
  }, [router])

  useEffect(() => { load() }, [load])

  async function subscribe(addonId: string) {
    setBusy(addonId); setErr('')
    const res = await fetch('/api/addons/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ addon_id: addonId }) })
    const json = await res.json()
    setBusy(null)
    if (!res.ok) { setErr(json.error); return }
    load()
  }

  async function cancel(id: string) {
    if (!confirm('Cancelar este adicional? Seus registros não serão apagados.')) return
    setBusy(id); setErr('')
    await fetch('/api/addons/cancel', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subscription_addon_id: id }) })
    setBusy(null)
    load()
  }

  if (loading) return <div style={{ minHeight:'100vh', background:T.off }} />

  const storageUsedMb = usage ? Math.round(usage.storage_used_bytes / (1024*1024)) : 0

  return (
    <div style={{ minHeight:'100vh', background:T.off, fontFamily:T.fontSans }}>
      <GlobalStyles/>
      <div style={{ background:T.white, borderBottom:`1px solid ${T.nude}`, padding:'0 24px', position:'sticky', top:0, zIndex:10 }}>
        <div style={{ maxWidth:1080, margin:'0 auto', height:60, display:'flex', alignItems:'center', gap:16 }}>
          <Link href="/dashboard/jornada" style={{ display:'flex', alignItems:'center', gap:6, fontSize:13, color:T.muted, textDecoration:'none', fontWeight:500 }}><ArrowLeft size={15}/> Jornada</Link>
        </div>
      </div>

      <div style={{ maxWidth:720, margin:'0 auto', padding:'32px 24px 64px' }}>
        <h1 style={{ fontFamily:T.fontSerif, fontSize:30, color:T.dark, margin:'0 0 4px' }}>Ampliar minha Jornada</h1>
        <p style={{ fontSize:14, color:T.muted, marginBottom:24 }}>Contrate capacidade extra sem precisar trocar de plano.</p>

        {ent && usage && (
          <div style={{ background:T.white, borderRadius:T.r16, boxShadow:T.shadowCard, padding:20, marginBottom:24, display:'flex', gap:24, flexWrap:'wrap' }}>
            <div>
              <p style={{ fontSize:11, color:T.muted, margin:0, textTransform:'uppercase', letterSpacing:'.04em' }}>Pacientes na Jornada</p>
              <p style={{ fontSize:22, fontWeight:700, color:T.dark, margin:0 }}>{usage.active_journeys} / {ent.journey_patient_limit}</p>
            </div>
            <div>
              <p style={{ fontSize:11, color:T.muted, margin:0, textTransform:'uppercase', letterSpacing:'.04em' }}>Armazenamento</p>
              <p style={{ fontSize:22, fontWeight:700, color:T.dark, margin:0 }}>{storageUsedMb} / {ent.storage_limit_mb} MB</p>
            </div>
          </div>
        )}

        {err && <Alert>{err}</Alert>}

        <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
          {catalog.map(a => {
            const owned = active.find(x => x.addon_id === a.id)
            return (
              <div key={a.id} style={{ background:T.white, borderRadius:T.r16, boxShadow:T.shadowCard, padding:20, display:'flex', alignItems:'center', gap:16 }}>
                <div style={{ width:44, height:44, borderRadius:T.r12, background:T.sageG, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                  <Package size={20} color={T.sage}/>
                </div>
                <div style={{ flex:1 }}>
                  <p style={{ fontWeight:700, fontSize:14, color:T.dark, margin:0 }}>{a.label}</p>
                  <p style={{ fontSize:12, color:T.muted, margin:'2px 0 0' }}>{a.description}</p>
                  <p style={{ fontSize:12, fontWeight:600, color:T.sage, margin:'4px 0 0' }}>
                    {a.monthly_price_cents ? `R$ ${(a.monthly_price_cents/100).toLocaleString('pt-BR',{minimumFractionDigits:2})}/mês` : 'Preço a definir — em breve'}
                  </p>
                </div>
                {owned ? (
                  <Btn size="sm" variant="outline" onClick={() => cancel(owned.id)} loading={busy===owned.id}>Cancelar</Btn>
                ) : (
                  <Btn size="sm" onClick={() => subscribe(a.id)} loading={busy===a.id} disabled={!a.monthly_price_cents}>Contratar</Btn>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

'use client'
import { useState, useEffect, useCallback, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { format, startOfMonth, addDays as addDaysLocal } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { supabase, getUserSafe, withTimeout, Profile, Appointment, Testimonial, PAYMENT_METHOD_LABELS, BillingPolicy, computeAdvanceAmount } from '@/lib/supabase'
import { panelForProfession } from '@/lib/panels'
import { PALETTE_GROUPS } from '@/lib/palettes'
import { FONT_OPTIONS } from '@/lib/fonts'
import { T, GlobalStyles, Btn, Badge, Input, Alert, ProgressBar } from '@/lib/ds'
import DynamicSpecialties from '@/lib/DynamicSpecialties'
import PhotoCropper from '@/lib/PhotoCropper'
import { AgendaBlocksSection, AgendaBlock } from '@/lib/ScheduleConfig'
import { buildWaLink } from '@/lib/whatsapp'
import { buildPixPayload } from '@/lib/pix'
import type { WaMessageType, WaData } from '@/lib/whatsapp'
import { LayoutDashboard, Calendar, Users, Clock, Settings, Globe, LogOut, TrendingUp, CreditCard, ExternalLink, X, Menu, ChevronRight, ChevronDown, Bell, MessageCircle, Wallet, Sparkles, Briefcase, Lock, FileText } from 'lucide-react'
import { useDiscreteMode, maskName } from '@/lib/discreteMode'

const DAYS = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb']

type Tab = 'dashboard'|'agenda'|'clientes'|'horarios'|'perfil'

// Menu único: mesmos itens, mesma ordem, no lateral (desktop) e no de
// baixo (mobile) — nada que exista em um e não exista no outro.
// 'route' navega para uma página própria; 'tab' troca a aba interna do
// dashboard (sem tela própria).
const NAV_ITEMS: { id:string, label:string, icon:any, kind:'route'|'tab', href?:string }[] = [
  { id:'dashboard', label:'Dashboard',  icon:LayoutDashboard, kind:'tab',   href:'dashboard' },
  { id:'agenda',    label:'Agenda',     icon:Calendar,        kind:'route', href:'/dashboard/agenda' },
  { id:'pacientes', label:'Pacientes',  icon:Users,           kind:'route', href:'/dashboard/pacientes' },
  { id:'jornada',   label:'Jornada',    icon:Sparkles,        kind:'route', href:'/dashboard/jornada' },
  { id:'servicos',  label:'Serviços',   icon:Briefcase,       kind:'route', href:'/dashboard/servicos' },
  { id:'financeiro',label:'Financeiro', icon:Wallet,          kind:'route', href:'/dashboard/financeiro' },
  { id:'recibos',   label:'Recibos',    icon:FileText,        kind:'route', href:'/dashboard/recibos' },
  { id:'analytics', label:'Analytics',  icon:TrendingUp,      kind:'route', href:'/dashboard/analytics' },
  { id:'horarios',  label:'Horários',   icon:Clock,           kind:'tab',   href:'horarios' },
  { id:'perfil',    label:'Meu perfil', icon:Settings,        kind:'tab',   href:'perfil' },
]

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { bg:string, color:string, label:string }> = {
    pending:   { bg:'rgba(217,119,6,0.1)',  color:T.amber, label:'Pendente' },
    confirmed: { bg:T.sageG,                color:T.sage,  label:'Confirmado' },
    cancelled: { bg:T.redL,                 color:T.red,   label:'Cancelado' },
    completed: { bg:T.blueL,                color:T.blue,  label:'Concluído' },
    no_show:   { bg:'rgba(147,51,234,0.1)', color:'#9333ea', label:'Falta' },
  }
  const s = map[status] || map.pending
  return (
    <span style={{ fontSize:10, fontWeight:700, padding:'3px 9px', borderRadius:T.r100, background:s.bg, color:s.color, whiteSpace:'nowrap' }}>
      {s.label}
    </span>
  )
}

function greeting(name: string | null | undefined): string {
  const h = new Date().getHours()
  const base = h >= 5 && h < 12 ? '🌞 Bom dia' : h < 18 ? '☀️ Boa tarde' : '🌙 Boa noite'
  return name ? `${base}, ${name}!` : 'Olá! 👋'
}

function DashboardContent() {
  const router = useRouter()
  const params = useSearchParams()
  const [profile, setProfile] = useState<Profile|null>(null)
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<Tab>('dashboard')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [toast, setToast] = useState('')
  const [notifErrors, setNotifErrors] = useState<Record<string, string>>({})
  const [confirmModal, setConfirmModal] = useState<Appointment|null>(null)
  const [confirmType, setConfirmType] = useState<'presencial'|'online'>('presencial')
  const [meetingLink, setMeetingLink] = useState('')
  const [mlError, setMlError] = useState('')
  const [cancelModal, setCancelModal] = useState<Appointment|null>(null)
  const [editingLink, setEditingLink] = useState<{id:string,value:string}|null>(null)
  const [paymentModal, setPaymentModal] = useState<{appt:Appointment, kind:'advance'|'balance'}|null>(null)
  const [paymentSaving, setPaymentSaving] = useState(false)
  const [chargeOn, setChargeOn] = useState(false)
  const [policies, setPolicies] = useState<BillingPolicy[]>([])
  const [chargePolicyId, setChargePolicyId] = useState<string>('')
  const [chargeMethods, setChargeMethods] = useState<string[]>(['pix'])
  const [isPsych, setIsPsych] = useState(false)
  const [isNutri, setIsNutri] = useState(false)
  const [isPersonal, setIsPersonal] = useState(false)
  const [isFisio, setIsFisio] = useState(false)
  const [isFono, setIsFono] = useState(false)
  const [isTO, setIsTO] = useState(false)
  const [isMed, setIsMed] = useState(false)
  const [isOdonto, setIsOdonto] = useState(false)
  const [isVet, setIsVet] = useState(false)
  const [patientStats, setPatientStats] = useState({ activePatients:0, newThisMonth:0, pendencias:0 })
  const [nutriStats, setNutriStats] = useState({ activePatients:0, newThisMonth:0, evaluationsThisMonth:0, journeyEntriesRecent:0 })
  const [personalStats, setPersonalStats] = useState({ activeStudents:0, activeWorkoutPlans:0, newThisMonth:0, evaluationsThisMonth:0, journeyEntriesRecent:0, inactiveStudents:0 })
  const [fisioStats, setFisioStats] = useState({ activePatients:0, newThisMonth:0, evaluationsThisMonth:0, activeTreatmentPlans:0, activeWorkoutPlans:0, journeyEntriesRecent:0, inactivePatients:0 })
  const [fonoStats, setFonoStats] = useState({ activePatients:0, newThisMonth:0, evaluationsThisMonth:0, activeTreatmentPlans:0, goalsInProgress:0, journeyEntriesRecent:0, guardianEntriesRecent:0 })
  const [toStats, setToStats] = useState({ activePatients:0, newThisMonth:0, evaluationsThisMonth:0, activeTreatmentPlans:0, skillMatrixThisMonth:0, journeyEntriesRecent:0, guardianEntriesRecent:0 })
  const [medStats, setMedStats] = useState({ activePatients:0, newThisMonth:0, consultationsThisMonth:0, examsAwaitingReview:0, prescriptionsThisMonth:0, activeConditions:0, journeyUnviewedRecent:0, apptsToday:0 })
  const [odontoStats, setOdontoStats] = useState({ activePatients:0, newThisMonth:0, apptsToday:0, activeTreatmentPlans:0, pendingItems:0, budgetsAwaitingApproval:0, pendingPayments:0, journeyUnviewedRecent:0 })
  const [vetStats, setVetStats] = useState({ activeAnimals:0, newThisMonth:0, apptsToday:0, apptsNext7:0, activeTreatments:0, examsPending:0, vaccinesDueSoon:0, vaccinesOverdue:0 })
  const [discreet, setDiscreet] = useDiscreteMode()

  const load = useCallback(async () => {
    try {
      const { user } = await getUserSafe()
      if (!user) { router.push('/login'); return }
      const { data: p } = await withTimeout(
        supabase.from('profiles').select('*').eq('id', user.id).single()
      )
      if (!p) { router.push('/onboarding'); return }
      if (!p.onboarding_done) { router.push('/onboarding'); return }
      setProfile(p)
      const panel = panelForProfession(p.profession)
      const psych = panel === 'psicologia'
      const nutri = panel === 'nutricao'
      const personal = panel === 'personal'
      const fisio = panel === 'fisioterapia'
      const fono = panel === 'fonoaudiologia'
      const to = panel === 'terapia_ocupacional'
      const med = panel === 'medicina'
      const odonto = panel === 'odontologia'
      const vet = panel === 'veterinaria'
      setIsPsych(psych)
      setIsNutri(nutri)
      setIsPersonal(personal)
      setIsFisio(fisio)
      setIsFono(fono)
      setIsTO(to)
      setIsMed(med)
      setIsOdonto(odonto)
      setIsVet(vet)
      const [{ data: a }, { data: bp }] = await Promise.all([
        supabase.from('appointments').select('*').eq('professional_id', user.id).order('appt_date',{ascending:true}).order('appt_time',{ascending:true}).limit(100),
        supabase.from('billing_policies').select('*').eq('professional_id', user.id).order('sort_order',{ascending:true}).order('created_at',{ascending:true}),
      ])
      setAppointments(a || [])
      setPolicies(bp || [])
      setLoading(false)
      if (psych) {
        const monthStart = format(startOfMonth(new Date()), 'yyyy-MM-dd')
        const [{ count: activePatients }, { count: newThisMonth }, { count: pendencias }] = await Promise.all([
          supabase.from('patients').select('id', { count:'exact', head:true }).eq('professional_id', user.id).eq('status','active').eq('follow_up_status','active'),
          supabase.from('patients').select('id', { count:'exact', head:true }).eq('professional_id', user.id).gte('created_at', monthStart),
          supabase.from('patients').select('id', { count:'exact', head:true }).eq('professional_id', user.id).eq('follow_up_status','paused'),
        ])
        setPatientStats({ activePatients: activePatients||0, newThisMonth: newThisMonth||0, pendencias: pendencias||0 })
      }
      if (nutri) {
        const monthStart = format(startOfMonth(new Date()), 'yyyy-MM-dd')
        const recentSince = format(addDaysLocal(new Date(), -7), 'yyyy-MM-dd')
        const [{ count: activePatients }, { count: newThisMonth }, { count: evaluationsThisMonth }, { count: journeyEntriesRecent }] = await Promise.all([
          supabase.from('patients').select('id', { count:'exact', head:true }).eq('professional_id', user.id).eq('status','active'),
          supabase.from('patients').select('id', { count:'exact', head:true }).eq('professional_id', user.id).gte('created_at', monthStart),
          supabase.from('anthropometric_evaluations').select('id', { count:'exact', head:true }).eq('professional_id', user.id).gte('evaluation_date', monthStart),
          supabase.from('journey_entries').select('id, journeys!inner(professional_id)', { count:'exact', head:true }).eq('journeys.professional_id', user.id).gte('entry_date', recentSince),
        ])
        setNutriStats({ activePatients: activePatients||0, newThisMonth: newThisMonth||0, evaluationsThisMonth: evaluationsThisMonth||0, journeyEntriesRecent: journeyEntriesRecent||0 })
      }
      if (personal) {
        const monthStart = format(startOfMonth(new Date()), 'yyyy-MM-dd')
        const recentSince = format(addDaysLocal(new Date(), -7), 'yyyy-MM-dd')
        const inactiveSince = format(addDaysLocal(new Date(), -14), 'yyyy-MM-dd')
        const [{ count: activeStudents }, { count: newThisMonth }, { count: activeWorkoutPlans }, { count: evaluationsThisMonth }, { count: journeyEntriesRecent }, { data: activeJourneys }, { data: recentLogs }] = await Promise.all([
          supabase.from('patients').select('id', { count:'exact', head:true }).eq('professional_id', user.id).eq('status','active'),
          supabase.from('patients').select('id', { count:'exact', head:true }).eq('professional_id', user.id).gte('created_at', monthStart),
          supabase.from('workout_plans').select('id', { count:'exact', head:true }).eq('professional_id', user.id).eq('status','active'),
          supabase.from('physical_evaluations').select('id', { count:'exact', head:true }).eq('professional_id', user.id).gte('evaluation_date', monthStart),
          supabase.from('workout_session_logs').select('id', { count:'exact', head:true }).eq('professional_id', user.id).gte('performed_at', recentSince),
          supabase.from('journeys').select('patient_id').eq('professional_id', user.id).eq('status','active'),
          supabase.from('workout_session_logs').select('patient_id').eq('professional_id', user.id).gte('performed_at', inactiveSince),
        ])
        const recentPatientIds = new Set((recentLogs || []).map((l: any) => l.patient_id))
        const inactiveStudents = (activeJourneys || []).filter((j: any) => !recentPatientIds.has(j.patient_id)).length
        setPersonalStats({ activeStudents: activeStudents||0, activeWorkoutPlans: activeWorkoutPlans||0, newThisMonth: newThisMonth||0, evaluationsThisMonth: evaluationsThisMonth||0, journeyEntriesRecent: journeyEntriesRecent||0, inactiveStudents })
      }
      if (fisio) {
        const monthStart = format(startOfMonth(new Date()), 'yyyy-MM-dd')
        const recentSince = format(addDaysLocal(new Date(), -7), 'yyyy-MM-dd')
        const inactiveSince = format(addDaysLocal(new Date(), -14), 'yyyy-MM-dd')
        const [{ count: activePatients }, { count: newThisMonth }, { count: evaluationsThisMonth }, { count: activeTreatmentPlans }, { count: activeWorkoutPlans }, { count: journeyEntriesFromLogs }, { count: journeyEntriesFromEntries }, { data: activeJourneys }, { data: recentLogs }, { data: recentEntries }] = await Promise.all([
          supabase.from('patients').select('id', { count:'exact', head:true }).eq('professional_id', user.id).eq('status','active'),
          supabase.from('patients').select('id', { count:'exact', head:true }).eq('professional_id', user.id).gte('created_at', monthStart),
          supabase.from('functional_evaluations').select('id', { count:'exact', head:true }).eq('professional_id', user.id).gte('evaluation_date', monthStart),
          supabase.from('treatment_plans').select('id', { count:'exact', head:true }).eq('professional_id', user.id).eq('status','active'),
          supabase.from('workout_plans').select('id', { count:'exact', head:true }).eq('professional_id', user.id).eq('status','active'),
          supabase.from('workout_session_logs').select('id', { count:'exact', head:true }).eq('professional_id', user.id).gte('performed_at', recentSince),
          supabase.from('journey_entries').select('id, journeys!inner(professional_id)', { count:'exact', head:true }).eq('journeys.professional_id', user.id).in('type_key', ['pain_checkin','post_session_checkin','task_log']).gte('entry_date', recentSince),
          supabase.from('journeys').select('patient_id').eq('professional_id', user.id).eq('status','active'),
          supabase.from('workout_session_logs').select('patient_id').eq('professional_id', user.id).gte('performed_at', inactiveSince),
          supabase.from('journey_entries').select('journeys!inner(professional_id, patient_id)').eq('journeys.professional_id', user.id).gte('entry_date', inactiveSince),
        ])
        const recentPatientIds = new Set((recentLogs || []).map((l: any) => l.patient_id))
        ;(recentEntries || []).forEach((e: any) => recentPatientIds.add(e.journeys?.patient_id))
        const inactivePatients = (activeJourneys || []).filter((j: any) => !recentPatientIds.has(j.patient_id)).length
        setFisioStats({
          activePatients: activePatients||0, newThisMonth: newThisMonth||0, evaluationsThisMonth: evaluationsThisMonth||0,
          activeTreatmentPlans: activeTreatmentPlans||0, activeWorkoutPlans: activeWorkoutPlans||0,
          journeyEntriesRecent: (journeyEntriesFromLogs||0) + (journeyEntriesFromEntries||0), inactivePatients,
        })
      }
      if (fono) {
        const monthStart = format(startOfMonth(new Date()), 'yyyy-MM-dd')
        const recentSince = format(addDaysLocal(new Date(), -7), 'yyyy-MM-dd')
        const [{ count: activePatients }, { count: newThisMonth }, { count: evaluationsThisMonth }, { count: activeTreatmentPlans }, { count: goalsInProgress }, { count: journeyEntriesRecent }, { count: guardianEntriesRecent }] = await Promise.all([
          supabase.from('patients').select('id', { count:'exact', head:true }).eq('professional_id', user.id).eq('status','active'),
          supabase.from('patients').select('id', { count:'exact', head:true }).eq('professional_id', user.id).gte('created_at', monthStart),
          supabase.from('speech_evaluations').select('id', { count:'exact', head:true }).eq('professional_id', user.id).gte('evaluation_date', monthStart),
          supabase.from('treatment_plans').select('id', { count:'exact', head:true }).eq('professional_id', user.id).eq('status','active'),
          supabase.from('speech_goals').select('id', { count:'exact', head:true }).eq('professional_id', user.id).eq('status','em_andamento'),
          supabase.from('journey_entries').select('id, journeys!inner(professional_id)', { count:'exact', head:true }).eq('journeys.professional_id', user.id).gte('entry_date', recentSince),
          supabase.from('journey_entries').select('id, journeys!inner(professional_id)', { count:'exact', head:true }).eq('journeys.professional_id', user.id).eq('submitted_by','responsavel').gte('entry_date', recentSince),
        ])
        setFonoStats({
          activePatients: activePatients||0, newThisMonth: newThisMonth||0, evaluationsThisMonth: evaluationsThisMonth||0,
          activeTreatmentPlans: activeTreatmentPlans||0, goalsInProgress: goalsInProgress||0,
          journeyEntriesRecent: journeyEntriesRecent||0, guardianEntriesRecent: guardianEntriesRecent||0,
        })
      }
      if (to) {
        const monthStart = format(startOfMonth(new Date()), 'yyyy-MM-dd')
        const recentSince = format(addDaysLocal(new Date(), -7), 'yyyy-MM-dd')
        const [{ count: activePatients }, { count: newThisMonth }, { count: evaluationsThisMonth }, { count: activeTreatmentPlans }, { count: skillMatrixThisMonth }, { count: journeyEntriesRecent }, { count: guardianEntriesRecent }] = await Promise.all([
          supabase.from('patients').select('id', { count:'exact', head:true }).eq('professional_id', user.id).eq('status','active'),
          supabase.from('patients').select('id', { count:'exact', head:true }).eq('professional_id', user.id).gte('created_at', monthStart),
          supabase.from('occupational_evaluations').select('id', { count:'exact', head:true }).eq('professional_id', user.id).gte('evaluation_date', monthStart),
          supabase.from('treatment_plans').select('id', { count:'exact', head:true }).eq('professional_id', user.id).eq('status','active'),
          supabase.from('skill_matrix_entries').select('id', { count:'exact', head:true }).eq('professional_id', user.id).gte('assessed_date', monthStart),
          supabase.from('journey_entries').select('id, journeys!inner(professional_id)', { count:'exact', head:true }).eq('journeys.professional_id', user.id).gte('entry_date', recentSince),
          supabase.from('journey_entries').select('id, journeys!inner(professional_id)', { count:'exact', head:true }).eq('journeys.professional_id', user.id).eq('submitted_by','responsavel').gte('entry_date', recentSince),
        ])
        setToStats({
          activePatients: activePatients||0, newThisMonth: newThisMonth||0, evaluationsThisMonth: evaluationsThisMonth||0,
          activeTreatmentPlans: activeTreatmentPlans||0, skillMatrixThisMonth: skillMatrixThisMonth||0,
          journeyEntriesRecent: journeyEntriesRecent||0, guardianEntriesRecent: guardianEntriesRecent||0,
        })
      }
      if (med) {
        const monthStart = format(startOfMonth(new Date()), 'yyyy-MM-dd')
        const recentSince = format(addDaysLocal(new Date(), -7), 'yyyy-MM-dd')
        const today = format(new Date(), 'yyyy-MM-dd')
        const [{ count: activePatients }, { count: newThisMonth }, { count: consultationsThisMonth }, { count: examsAwaitingReview }, { count: prescriptionsThisMonth }, { count: activeConditions }, { count: journeyUnviewedRecent }, { count: apptsToday }] = await Promise.all([
          supabase.from('patients').select('id', { count:'exact', head:true }).eq('professional_id', user.id).eq('status','active'),
          supabase.from('patients').select('id', { count:'exact', head:true }).eq('professional_id', user.id).gte('created_at', monthStart),
          supabase.from('medical_consultations').select('id', { count:'exact', head:true }).eq('professional_id', user.id).gte('consultation_date', monthStart),
          supabase.from('medical_exams').select('id', { count:'exact', head:true }).eq('professional_id', user.id).neq('status','revisado'),
          supabase.from('prescriptions').select('id', { count:'exact', head:true }).eq('professional_id', user.id).gte('issued_at', monthStart),
          supabase.from('medical_conditions').select('id', { count:'exact', head:true }).eq('professional_id', user.id).eq('status','confirmado'),
          supabase.from('journey_entries').select('id, journeys!inner(professional_id)', { count:'exact', head:true }).eq('journeys.professional_id', user.id).is('viewed_at', null).gte('entry_date', recentSince),
          supabase.from('appointments').select('id', { count:'exact', head:true }).eq('professional_id', user.id).eq('appt_date', today),
        ])
        setMedStats({
          activePatients: activePatients||0, newThisMonth: newThisMonth||0, consultationsThisMonth: consultationsThisMonth||0,
          examsAwaitingReview: examsAwaitingReview||0, prescriptionsThisMonth: prescriptionsThisMonth||0, activeConditions: activeConditions||0,
          journeyUnviewedRecent: journeyUnviewedRecent||0, apptsToday: apptsToday||0,
        })
      }
      if (odonto) {
        const recentSince = format(addDaysLocal(new Date(), -7), 'yyyy-MM-dd')
        const monthStart = format(startOfMonth(new Date()), 'yyyy-MM-dd')
        const today = format(new Date(), 'yyyy-MM-dd')
        const [{ count: activePatients }, { count: newThisMonth }, { count: apptsToday }, { count: activeTreatmentPlans }, { count: pendingItems }, { count: budgetsAwaitingApproval }, { count: pendingPayments }, { count: journeyUnviewedRecent }] = await Promise.all([
          supabase.from('patients').select('id', { count:'exact', head:true }).eq('professional_id', user.id).eq('status','active'),
          supabase.from('patients').select('id', { count:'exact', head:true }).eq('professional_id', user.id).gte('created_at', monthStart),
          supabase.from('appointments').select('id', { count:'exact', head:true }).eq('professional_id', user.id).eq('appt_date', today),
          supabase.from('dental_treatment_plans').select('id', { count:'exact', head:true }).eq('professional_id', user.id).eq('status','ativo'),
          supabase.from('dental_treatment_items').select('id, dental_treatment_plans!inner(professional_id)', { count:'exact', head:true }).eq('dental_treatment_plans.professional_id', user.id).in('status', ['planejado','em_andamento']),
          supabase.from('dental_budgets').select('id', { count:'exact', head:true }).eq('professional_id', user.id).eq('status','enviado'),
          supabase.from('charges').select('id', { count:'exact', head:true }).eq('professional_id', user.id).eq('status','pending'),
          supabase.from('journey_entries').select('id, journeys!inner(professional_id)', { count:'exact', head:true }).eq('journeys.professional_id', user.id).is('viewed_at', null).gte('entry_date', recentSince),
        ])
        setOdontoStats({
          activePatients: activePatients||0, newThisMonth: newThisMonth||0, apptsToday: apptsToday||0,
          activeTreatmentPlans: activeTreatmentPlans||0, pendingItems: pendingItems||0,
          budgetsAwaitingApproval: budgetsAwaitingApproval||0, pendingPayments: pendingPayments||0,
          journeyUnviewedRecent: journeyUnviewedRecent||0,
        })
      }
      if (vet) {
        const monthStart = format(startOfMonth(new Date()), 'yyyy-MM-dd')
        const today = format(new Date(), 'yyyy-MM-dd')
        const next7 = format(addDaysLocal(new Date(), 7), 'yyyy-MM-dd')
        const dueSoon = format(addDaysLocal(new Date(), 30), 'yyyy-MM-dd')
        const [{ count: activeAnimals }, { count: newThisMonth }, { count: apptsToday }, { count: apptsNext7 }, { count: activeTreatments }, { count: examsPending }, { count: vaccinesDueSoon }, { count: vaccinesOverdue }] = await Promise.all([
          supabase.from('patients').select('id', { count:'exact', head:true }).eq('professional_id', user.id).eq('status','active'),
          supabase.from('patients').select('id', { count:'exact', head:true }).eq('professional_id', user.id).gte('created_at', monthStart),
          supabase.from('appointments').select('id', { count:'exact', head:true }).eq('professional_id', user.id).eq('appt_date', today),
          supabase.from('appointments').select('id', { count:'exact', head:true }).eq('professional_id', user.id).gte('appt_date', today).lte('appt_date', next7),
          supabase.from('medications').select('id', { count:'exact', head:true }).eq('professional_id', user.id).eq('status','ativo'),
          supabase.from('medical_exams').select('id', { count:'exact', head:true }).eq('professional_id', user.id).in('status', ['solicitado','aguardando_resultado']),
          supabase.from('vet_preventive_care').select('id', { count:'exact', head:true }).eq('professional_id', user.id).gte('next_due_date', today).lte('next_due_date', dueSoon),
          supabase.from('vet_preventive_care').select('id', { count:'exact', head:true }).eq('professional_id', user.id).lt('next_due_date', today),
        ])
        setVetStats({
          activeAnimals: activeAnimals||0, newThisMonth: newThisMonth||0, apptsToday: apptsToday||0, apptsNext7: apptsNext7||0,
          activeTreatments: activeTreatments||0, examsPending: examsPending||0,
          vaccinesDueSoon: vaccinesDueSoon||0, vaccinesOverdue: vaccinesOverdue||0,
        })
      }
      if (params.get('payment') === 'success') setToast('🎉 Pagamento confirmado! Plano ativado.')
    } catch {
      router.push('/login')
    }
  }, [router, params])

  useEffect(() => { load() }, [load])

  function openWa(phone: string, type: WaMessageType, data: WaData) {
    window.open(buildWaLink(phone, type, data), '_blank')
  }

  async function updateStatus(id: string, status: string, mLink?: string, modalityOverride?: string, sendWa?: boolean, billing?: { amount: number, methodsLabel?: string, pixCopiaCola?: string, policy?: BillingPolicy }) {
    const updates: Record<string, unknown> = { status }
    if (status === 'confirmed') {
      updates.confirmed_at = new Date().toISOString()
      if (mLink) updates.meeting_link = mLink
    }
    await supabase.from('appointments').update(updates).eq('id', id)
    setAppointments(prev => prev.map(a => a.id===id ? {...a, status: status as any, ...(mLink ? {meeting_link: mLink} : {})} : a))

    if (status === 'confirmed') {
      const appt = appointments.find(a => a.id === id)
      if (!appt || !profile) return

      const modality = modalityOverride
        || (appt.appointment_type === 'online' ? 'Online'
        : appt.appointment_type === 'presencial' ? 'Presencial'
        : profile.online && !profile.in_person ? 'Online'
        : !profile.online && profile.in_person ? 'Presencial' : undefined)
      const fmtApptPrice = appt.appointment_price ? `R$ ${appt.appointment_price.toLocaleString('pt-BR',{minimumFractionDigits:2})}` : undefined

      const errors: string[] = []
      const advanceRequired = !!(billing && billing.amount > 0)

      // Cobrança é uma escolha explícita no momento da confirmação (modal), não automática.
      let paymentLink: string | undefined
      if (advanceRequired && billing) {
        const snapshot = billing.policy ? {
          id: billing.policy.id, name: billing.policy.name, type: billing.policy.type,
          fixed_value: billing.policy.fixed_value, percent: billing.policy.percent,
        } : null
        await supabase.from('appointments').update({
          advance_requested: billing.amount, payment_status: 'pending_advance',
          billing_policy_id: billing.policy?.id || null, billing_policy_snapshot: snapshot,
        }).eq('id', id)
        setAppointments(prev => prev.map(a => a.id===id ? {...a, advance_requested: billing.amount, payment_status:'pending_advance', billing_policy_id: billing.policy?.id || null, billing_policy_snapshot: snapshot} : a))

        try {
          const chargeRes = await fetch('/api/charges/create', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ appointment_id: id, billing_policy_id: billing.policy?.id }),
          })
          const chargeData = await chargeRes.json()
          if (chargeData.ok && chargeData.url) paymentLink = chargeData.url
        } catch { /* fallback to inline pix below */ }
      }

      // Nunca envia "agendamento confirmado" antes do adiantamento exigido ser
      // pago de verdade — enquanto houver cobrança pendente, o e-mail correto
      // é "pagamento pendente"; "confirmado" só vai quando o pagamento é
      // identificado (webhook) ou marcado manualmente, ou quando não há
      // adiantamento a cobrar.
      if (appt.client_email) {
        const emailPayload: Record<string, unknown> = advanceRequired && billing ? {
          type: 'payment_pending',
          appointment_id: id,
          professional_id: profile.id,
          client: appt.client_name,
          professional: profile.name,
          date: appt.appt_date,
          time: appt.appt_time.slice(0,5),
          modality,
          advance_value: `R$ ${billing.amount.toLocaleString('pt-BR',{minimumFractionDigits:2})}`,
          payment_link: paymentLink,
        } : {
          type: 'appointment_confirmed',
          appointment_id: id,
          professional_id: profile.id,
          client: appt.client_name,
          professional: profile.name,
          date: appt.appt_date,
          time: appt.appt_time.slice(0,5),
          modality,
          price: fmtApptPrice,
        }
        if (!advanceRequired) {
          if (modality === 'Online' && mLink) emailPayload.meeting_link = mLink
          if (modality === 'Presencial') {
            if (profile.clinic_name) emailPayload.clinic_name = profile.clinic_name
            if (profile.clinic_address) emailPayload.clinic_address = profile.clinic_address
            if (profile.clinic_maps_link) emailPayload.clinic_maps_link = profile.clinic_maps_link
          }
        }
        const emailRes = await fetch('/api/email', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(emailPayload) })
        const emailData = await emailRes.json()
        if (!emailData.ok) errors.push(`E-mail: ${emailData.error || 'falha'}`)
      }

      if (errors.length > 0) {
        setNotifErrors(prev => ({ ...prev, [id]: errors.join(' · ') }))
      } else {
        setNotifErrors(prev => { const n = {...prev}; delete n[id]; return n })
        setToast(advanceRequired ? '💸 Pré-confirmado! Paciente notificado do pagamento pendente.' : '✅ Consulta confirmada! Paciente notificado por e-mail.')
      }

      if (advanceRequired && billing) {
        if (sendWa && profile.whatsapp && appt.client_phone) {
          openWa(appt.client_phone, 'confirmed_with_charge', {
            client_name: appt.client_name,
            professional_name: profile.name,
            appt_date: format(new Date(appt.appt_date+'T12:00'), "dd/MM/yyyy", {locale:ptBR}),
            appt_time: appt.appt_time.slice(0,5),
            modality,
            price: fmtApptPrice,
            meeting_link: modality === 'Online' ? (mLink || undefined) : undefined,
            clinic_name: modality === 'Presencial' ? (profile.clinic_name || undefined) : undefined,
            address: modality === 'Presencial' ? (profile.clinic_address || undefined) : undefined,
            advance_value: `R$ ${billing.amount.toLocaleString('pt-BR',{minimumFractionDigits:2})}`,
            payment_methods_label: billing.methodsLabel,
            payment_link: paymentLink,
            pix_copia_cola: paymentLink ? undefined : billing.pixCopiaCola,
          })
        }
      } else if (sendWa && profile.whatsapp && appt.client_phone) {
        openWa(appt.client_phone, 'confirmed', {
          client_name: appt.client_name,
          professional_name: profile.name,
          appt_date: format(new Date(appt.appt_date+'T12:00'), "dd/MM/yyyy", {locale:ptBR}),
          appt_time: appt.appt_time.slice(0,5),
          modality,
          price: fmtApptPrice,
          meeting_link: modality === 'Online' ? (mLink || undefined) : undefined,
          clinic_name: modality === 'Presencial' ? (profile.clinic_name || undefined) : undefined,
          address: modality === 'Presencial' ? (profile.clinic_address || undefined) : undefined,
          maps_link: modality === 'Presencial' ? (profile.clinic_maps_link || undefined) : undefined,
        })
      }
    }

    if (status === 'cancelled') {
      const appt = appointments.find(a => a.id === id)
      if (!appt || !profile) return
      const modality = appt.appointment_type === 'online' ? 'Online' : appt.appointment_type === 'presencial' ? 'Presencial' : undefined
      if (appt.client_email) {
        await fetch('/api/email', { method:'POST', headers:{'Content-Type':'application/json'},
          body: JSON.stringify({ type:'appointment_cancelled', to:appt.client_email, appointment_id:id, professional_id:profile.id, client:appt.client_name, professional:profile.name, date:appt.appt_date, time:appt.appt_time.slice(0,5), modality })
        })
      }
      setToast('🚫 Agendamento cancelado.')
      if (sendWa && profile.whatsapp && appt.client_phone) {
        openWa(appt.client_phone, 'cancelled', {
          client_name: appt.client_name,
          professional_name: profile.name,
          appt_date: format(new Date(appt.appt_date+'T12:00'), "dd/MM/yyyy", {locale:ptBR}),
          appt_time: appt.appt_time.slice(0,5),
        })
      }
    }
  }

  async function updateMeetingLink(id: string, link: string) {
    await supabase.from('appointments').update({ meeting_link: link }).eq('id', id)
    setAppointments(prev => prev.map(a => a.id === id ? {...a, meeting_link: link} : a))
    setEditingLink(null)
    const appt = appointments.find(a => a.id === id)
    if (!appt || !profile) return
    if (appt.client_email) {
      await fetch('/api/email', { method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ type:'meeting_link_updated', to:appt.client_email, appointment_id:id, professional_id:profile.id, client:appt.client_name, professional:profile.name, date:appt.appt_date, time:appt.appt_time.slice(0,5), meeting_link:link })
      })
    }
    if (profile.whatsapp && appt.client_phone) {
      openWa(appt.client_phone, 'link_updated', {
        client_name: appt.client_name,
        professional_name: profile.name,
        appt_date: format(new Date(appt.appt_date+'T12:00'), "dd/MM/yyyy", {locale:ptBR}),
        appt_time: appt.appt_time.slice(0,5),
        meeting_link: link,
      })
    }
    setToast('🔗 Link atualizado! WhatsApp aberto para notificar o paciente.')
  }

  async function confirmPayment(method: string) {
    if (!paymentModal || !profile) return
    setPaymentSaving(true)
    const { appt, kind } = paymentModal
    const { data, error } = await supabase.rpc('confirm_appointment_payment', {
      p_appointment_id: appt.id, p_kind: kind, p_method: method, p_amount: null,
    })
    setPaymentSaving(false)
    if (error) { setToast(`❌ ${error.message || 'Não foi possível registrar o pagamento.'}`); return }
    setPaymentModal(null)
    setAppointments(prev => prev.map(a => a.id===appt.id ? { ...a, ...data } : a))
    setToast('💰 Pagamento registrado no financeiro!')
    const paidNow = (data?.advance_paid ?? 0) - (appt.advance_paid ?? 0)
    const balance = data?.payment_status === 'paid_full' ? undefined : `R$ ${((appt.appointment_price||0) - (data?.advance_paid ?? 0)).toLocaleString('pt-BR',{minimumFractionDigits:2})}`

    // Pagamento confirmado manualmente também confirma o agendamento (regra D)
    // — mesmos e-mails de "pagamento identificado" + "agendamento confirmado"
    // disparados pelo webhook automático, aqui para o fluxo manual.
    if (appt.client_email && paidNow > 0) {
      const modality = appt.appointment_type === 'online' ? 'Online' : appt.appointment_type === 'presencial' ? 'Presencial' : undefined
      await fetch('/api/email', { method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ type:'payment_received', appointment_id:appt.id, professional_id:profile.id, client:appt.client_name,
          advance_value: `R$ ${paidNow.toLocaleString('pt-BR',{minimumFractionDigits:2})}`, balance_value: balance })
      }).catch(()=>{})
      await fetch('/api/email', { method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ type:'appointment_confirmed', appointment_id:appt.id, professional_id:profile.id, client:appt.client_name,
          professional:profile.name, date:appt.appt_date, time:appt.appt_time.slice(0,5), modality,
          meeting_link: modality === 'Online' ? (appt.meeting_link || undefined) : undefined,
          clinic_name: modality === 'Presencial' ? (profile.clinic_name || undefined) : undefined,
          clinic_address: modality === 'Presencial' ? (profile.clinic_address || undefined) : undefined,
          clinic_maps_link: modality === 'Presencial' ? (profile.clinic_maps_link || undefined) : undefined })
      }).catch(()=>{})
    }
    if (profile.whatsapp && appt.client_phone) {
      openWa(appt.client_phone, 'payment_received', {
        client_name: appt.client_name, professional_name: profile.name,
        advance_value: `R$ ${paidNow.toLocaleString('pt-BR',{minimumFractionDigits:2})}`,
        balance_value: balance,
      })
      if (data?.payment_status === 'paid_full' || data?.payment_status === 'advance_paid') {
        openWa(appt.client_phone, 'confirmed', {
          client_name: appt.client_name, professional_name: profile.name,
          appt_date: format(new Date(appt.appt_date+'T12:00'), "dd/MM/yyyy", {locale:ptBR}),
          appt_time: appt.appt_time.slice(0,5),
          meeting_link: appt.meeting_link || undefined,
          clinic_name: profile.clinic_name || undefined,
          address: profile.clinic_address || undefined,
          maps_link: profile.clinic_maps_link || undefined,
        })
      }
    }
  }

  function onClickConfirm(a: Appointment) {
    const type = a.appointment_type === 'online' ? 'online'
      : a.appointment_type === 'presencial' ? 'presencial'
      : profile?.online && !profile?.in_person ? 'online'
      : 'presencial'
    setConfirmModal(a)
    setConfirmType(type as 'presencial'|'online')
    setMeetingLink(a.meeting_link || '')
    setMlError('')
    const hasBillable = profile?.plan === 'premium' && !!a.appointment_price && a.payment_status === 'none'
    const billablePolicies = policies.filter(p => p.type !== 'none')
    const defaultPolicy = policies.find(p => p.is_default && p.type !== 'none') || billablePolicies[0]
    setChargeOn(!!hasBillable && !!defaultPolicy)
    setChargePolicyId(defaultPolicy?.id || '')
    setChargeMethods(['pix'])
  }

  function computeChargeAmount(appt: Appointment): number {
    const price = appt.appointment_price || 0
    const policy = policies.find(p => p.id === chargePolicyId)
    if (!policy) return 0
    const r = computeAdvanceAmount(policy.type, policy.fixed_value, policy.percent, price)
    return r?.amount || 0
  }

  function onClickCancel(a: Appointment) {
    setCancelModal(a)
  }

  async function retryNotification(id: string) {
    setNotifErrors(prev => { const n = {...prev}; delete n[id]; return n })
    const appt = appointments.find(a => a.id === id)
    await updateStatus(id, 'confirmed', appt?.meeting_link || undefined)
  }

  async function logout() { await supabase.auth.signOut(); router.push('/') }

  if (loading) return (
    <div style={{ minHeight:'100vh', background:T.off, display:'flex', alignItems:'center', justifyContent:'center', fontFamily:T.fontSans }}>
      <GlobalStyles/>
      <div style={{ textAlign:'center' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-square-dark.png" alt="Organiza+" style={{ height:60, width:'auto', marginBottom:12 }}/>
        <div style={{ width:32, height:32, border:`3px solid ${T.sageP}`, borderTopColor:T.sage, borderRadius:'50%', animation:'spin 0.8s linear infinite', margin:'0 auto' }}/>
      </div>
    </div>
  )

  const now = new Date()
  const today = now.toISOString().split('T')[0]
  const todayAppts = appointments.filter(a => a.appt_date === today)
  const pending = appointments.filter(a => a.status === 'pending')

  const in7Str = new Date(now.getTime() + 7*24*60*60*1000).toISOString().split('T')[0]
  const upcomingAppts = appointments.filter(a => a.appt_date > today && a.appt_date <= in7Str && a.status !== 'cancelled')

  const sidebarW = 224

  return (
    <div style={{ minHeight:'100vh', background:T.off, fontFamily:T.fontSans, color:T.dark }}>
      <GlobalStyles/>
      {/* ── Confirmation modal ── */}
      {confirmModal && (
        <div style={{ position:'fixed', inset:0, zIndex:300, background:'rgba(0,0,0,0.55)', display:'flex', alignItems:'center', justifyContent:'center', padding:16, backdropFilter:'blur(4px)' }}>
          <div style={{ background:T.white, borderRadius:T.r20, padding:28, width:'100%', maxWidth:480, boxShadow:T.shadowXl }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:20 }}>
              <div>
                <h2 style={{ fontFamily:T.fontSerif, fontSize:20, color:T.dark, margin:0 }}>Confirmar agendamento</h2>
                <p style={{ fontSize:13, color:T.muted, margin:'4px 0 0' }}>{confirmModal.client_name}</p>
              </div>
              <button onClick={()=>setConfirmModal(null)} style={{ background:'none', border:'none', cursor:'pointer', color:T.muted, padding:4 }}><X size={18}/></button>
            </div>

            {/* Appointment summary */}
            <div style={{ background:T.off, borderRadius:T.r14, padding:'14px 16px', marginBottom:20, display:'flex', flexDirection:'column', gap:6 }}>
              <div style={{ display:'flex', gap:10 }}>
                <span style={{ fontSize:13, color:T.muted, minWidth:70 }}>Paciente</span>
                <span style={{ fontSize:13, fontWeight:600, color:T.dark }}>{confirmModal.client_name}</span>
              </div>
              <div style={{ display:'flex', gap:10 }}>
                <span style={{ fontSize:13, color:T.muted, minWidth:70 }}>Data</span>
                <span style={{ fontSize:13, fontWeight:600, color:T.dark }}>{format(new Date(confirmModal.appt_date+'T12:00'), "dd/MM/yyyy", {locale:ptBR})}</span>
              </div>
              <div style={{ display:'flex', gap:10 }}>
                <span style={{ fontSize:13, color:T.muted, minWidth:70 }}>Horário</span>
                <span style={{ fontSize:13, fontWeight:600, color:T.dark }}>{confirmModal.appt_time.slice(0,5)}</span>
              </div>
            </div>

            {/* Type selector */}
            <div style={{ marginBottom:18 }}>
              <p style={{ fontSize:12, fontWeight:700, color:T.muted, margin:'0 0 8px', textTransform:'uppercase', letterSpacing:'0.06em' }}>Tipo de atendimento</p>
              <div style={{ display:'flex', gap:10 }}>
                {(['presencial','online'] as const).map(t => (
                  <button key={t} onClick={()=>{setConfirmType(t);setMlError('')}}
                    style={{ flex:1, padding:'10px 14px', borderRadius:T.r12, border:`2px solid ${confirmType===t?T.sage:T.nude}`, background:confirmType===t?T.sageG:T.white, color:confirmType===t?T.sage:T.muted, fontSize:13, fontWeight:600, cursor:'pointer', fontFamily:T.fontSans, transition:'all 0.15s' }}>
                    {t === 'presencial' ? '📍 Presencial' : '💻 Online'}
                  </button>
                ))}
              </div>
            </div>

            {/* Presencial: show address */}
            {confirmType === 'presencial' && (
              <div style={{ background:T.sageG, borderRadius:T.r12, padding:'12px 14px', marginBottom:18, border:`1px solid ${T.sageP}` }}>
                <p style={{ fontSize:12, fontWeight:700, color:T.sage, margin:'0 0 4px' }}>📍 Local</p>
                {profile?.clinic_name && <p style={{ fontSize:13, color:T.dark, margin:0, fontWeight:600 }}>{profile.clinic_name}</p>}
                {profile?.clinic_address
                  ? <p style={{ fontSize:13, color:T.dark, margin:0 }}>{profile.clinic_address}</p>
                  : <p style={{ fontSize:12, color:T.muted, margin:0, fontStyle:'italic' }}>Endereço não cadastrado — adicione em Meu perfil → Modalidades</p>}
              </div>
            )}

            {/* Online: meeting link */}
            {confirmType === 'online' && (
              <div style={{ marginBottom:18 }}>
                <label style={{ display:'block', fontSize:13, fontWeight:700, color:T.dark, marginBottom:8 }}>Link da reunião <span style={{ fontSize:11, color:T.muted, fontWeight:400 }}>(opcional)</span></label>
                <input
                  value={meetingLink}
                  onChange={e=>{setMeetingLink(e.target.value);setMlError('')}}
                  placeholder="https://meet.google.com/abc-defg-hij"
                  style={{ width:'100%', padding:'12px 16px', fontSize:14, color:T.dark, background:T.off, border:`2px solid ${mlError?T.red:T.nude}`, borderRadius:T.r12, outline:'none', fontFamily:T.fontSans, boxSizing:'border-box' }}
                  onFocus={e=>e.target.style.borderColor=mlError?T.red:T.sage}
                  onBlur={e=>e.target.style.borderColor=mlError?T.red:T.nude}
                />
                {mlError && <p style={{ fontSize:12, color:T.red, margin:'6px 0 0', fontWeight:500 }}>{mlError}</p>}
              </div>
            )}

            {/* Cobrança junto com a confirmação (Premium) */}
            {profile?.plan === 'premium' && !!confirmModal.appointment_price && confirmModal.payment_status === 'none' && (
              <div style={{ background:T.off, border:`1px solid ${T.nude}`, borderRadius:T.r14, padding:'14px 16px', marginBottom:18 }}>
                <label style={{ display:'flex', alignItems:'center', gap:8, fontSize:13, fontWeight:700, color:T.dark, cursor:'pointer', marginBottom: chargeOn?12:0 }}>
                  <input type="checkbox" checked={chargeOn} onChange={e=>setChargeOn(e.target.checked)} style={{ width:16, height:16 }}/>
                  💸 Incluir cobrança junto com a confirmação
                </label>
                {chargeOn && (
                  policies.length === 0 ? (
                    <p style={{ fontSize:12, color:T.amber, margin:0 }}>Cadastre uma política de cobrança em Meu perfil → Política de Cobrança.</p>
                  ) : (
                  <>
                    <p style={{ fontSize:11, fontWeight:700, color:T.muted, margin:'0 0 6px', textTransform:'uppercase', letterSpacing:'0.05em' }}>Política de cobrança para este agendamento</p>
                    <div style={{ display:'flex', flexDirection:'column', gap:6, marginBottom:12 }}>
                      {policies.map(p => (
                        <button key={p.id} type="button" onClick={()=>setChargePolicyId(p.id)}
                          style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'9px 12px', borderRadius:T.r10, border:`1.5px solid ${chargePolicyId===p.id?T.sage:T.nude}`, background:chargePolicyId===p.id?T.sageG:T.white, color:chargePolicyId===p.id?T.sage:T.dark, fontSize:12, fontWeight:600, cursor:'pointer', fontFamily:T.fontSans, textAlign:'left' }}>
                          <span>{p.name}</span>
                          <span style={{ fontSize:11, fontWeight:700 }}>
                            {p.type==='none' ? 'Sem cobrança' : p.type==='full' ? 'Integral' : p.type==='percent' ? `${p.percent}%` : `R$ ${(p.fixed_value||0).toLocaleString('pt-BR',{minimumFractionDigits:2})}`}
                          </span>
                        </button>
                      ))}
                    </div>
                    <p style={{ fontSize:12, color:T.sage, fontWeight:700, margin:'0 0 10px' }}>
                      Valor a cobrar: R$ {computeChargeAmount(confirmModal).toLocaleString('pt-BR',{minimumFractionDigits:2})}
                    </p>
                    <p style={{ fontSize:11, fontWeight:700, color:T.muted, margin:'0 0 6px', textTransform:'uppercase', letterSpacing:'0.05em' }}>Formas de pagamento aceitas</p>
                    <div style={{ display:'flex', flexWrap:'wrap', gap:6, marginBottom: chargeMethods.includes('pix') ? 12 : 0 }}>
                      {Object.entries(PAYMENT_METHOD_LABELS).map(([k,label]) => (
                        <button key={k} type="button" onClick={()=>setChargeMethods(p => p.includes(k) ? p.filter(x=>x!==k) : [...p,k])}
                          style={{ padding:'6px 11px', borderRadius:T.r100, border:`1.5px solid ${chargeMethods.includes(k)?T.sage:T.nude}`, background:chargeMethods.includes(k)?T.sageG:T.white, color:chargeMethods.includes(k)?T.sage:T.muted, fontSize:11, fontWeight:600, cursor:'pointer', fontFamily:T.fontSans }}>
                          {label}
                        </button>
                      ))}
                    </div>
                    {chargeMethods.includes('pix') && (
                      profile?.pix_key ? (
                        <PixCharge pixKey={profile.pix_key} merchantName={profile.name} amount={computeChargeAmount(confirmModal)}/>
                      ) : (
                        <p style={{ fontSize:12, color:T.amber, margin:0 }}>Cadastre sua chave Pix em Meu perfil → Política de Cobrança para gerar o Copia e Cola e QR Code.</p>
                      )
                    )}
                  </>
                  )
                )}
              </div>
            )}

            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {profile?.whatsapp && (
                <button onClick={async()=>{
                  const id = confirmModal.id; const mLink = confirmType==='online' ? meetingLink.trim()||undefined : undefined
                  const policy = policies.find(p => p.id === chargePolicyId)
                  const amt = chargeOn ? computeChargeAmount(confirmModal) : 0
                  const methodsLabel = chargeMethods.map(m=>PAYMENT_METHOD_LABELS[m]).join(', ')
                  const pixCopiaCola = chargeOn && chargeMethods.includes('pix') && profile?.pix_key
                    ? buildPixPayload({ pixKey: profile.pix_key, merchantName: profile.name, amount: amt }) : undefined
                  setConfirmModal(null)
                  await updateStatus(id, 'confirmed', mLink, confirmType==='online'?'Online':'Presencial', true,
                    chargeOn && amt > 0 ? { amount: amt, methodsLabel, pixCopiaCola, policy } : undefined)
                }} style={{ padding:14, fontSize:14, fontWeight:700, color:T.cream, background:T.sage, border:'none', borderRadius:T.r12, cursor:'pointer', fontFamily:T.fontSans, display:'flex', alignItems:'center', justifyContent:'center', gap:8 }}>
                  <MessageCircle size={16}/> {chargeOn ? 'Confirmar + cobrança no WhatsApp' : 'Confirmar e enviar WhatsApp'}
                </button>
              )}
              <button onClick={async()=>{
                const id = confirmModal.id; const mLink = confirmType==='online' ? meetingLink.trim()||undefined : undefined
                setConfirmModal(null)
                await updateStatus(id, 'confirmed', mLink, confirmType==='online'?'Online':'Presencial', false)
              }} style={{ padding:13, fontSize:14, fontWeight:600, color:T.dark, background:T.off, border:`1.5px solid ${T.nude}`, borderRadius:T.r12, cursor:'pointer', fontFamily:T.fontSans }}>
                ✅ Confirmar sem WhatsApp
              </button>
              <button onClick={()=>setConfirmModal(null)} style={{ padding:11, fontSize:13, fontWeight:500, color:T.muted, background:'none', border:'none', borderRadius:T.r12, cursor:'pointer', fontFamily:T.fontSans }}>
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Cancel modal ── */}
      {cancelModal && (
        <div style={{ position:'fixed', inset:0, zIndex:300, background:'rgba(0,0,0,0.55)', display:'flex', alignItems:'center', justifyContent:'center', padding:16, backdropFilter:'blur(4px)' }}>
          <div style={{ background:T.white, borderRadius:T.r20, padding:28, width:'100%', maxWidth:420, boxShadow:T.shadowXl }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:16 }}>
              <h2 style={{ fontFamily:T.fontSerif, fontSize:20, color:T.dark, margin:0 }}>Cancelar agendamento</h2>
              <button onClick={()=>setCancelModal(null)} style={{ background:'none', border:'none', cursor:'pointer', color:T.muted, padding:4 }}><X size={18}/></button>
            </div>
            <div style={{ background:T.redL, borderRadius:T.r12, padding:'12px 14px', marginBottom:20 }}>
              <p style={{ fontSize:13, color:T.red, margin:0, fontWeight:500 }}>
                Cancelar a consulta de <strong>{cancelModal.client_name}</strong> em {format(new Date(cancelModal.appt_date+'T12:00'), "dd/MM/yyyy", {locale:ptBR})} às {cancelModal.appt_time.slice(0,5)}?
              </p>
            </div>
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {profile?.whatsapp && (
                <button onClick={async()=>{
                  const id = cancelModal.id; setCancelModal(null)
                  await updateStatus(id, 'cancelled', undefined, undefined, true)
                }} style={{ padding:13, fontSize:14, fontWeight:700, color:T.cream, background:T.red, border:'none', borderRadius:T.r12, cursor:'pointer', fontFamily:T.fontSans, display:'flex', alignItems:'center', justifyContent:'center', gap:8 }}>
                  <MessageCircle size={16}/> Cancelar e avisar no WhatsApp
                </button>
              )}
              <button onClick={async()=>{
                const id = cancelModal.id; setCancelModal(null)
                await updateStatus(id, 'cancelled', undefined, undefined, false)
              }} style={{ padding:12, fontSize:13, fontWeight:600, color:T.red, background:T.redL, border:`1.5px solid rgba(239,68,68,0.2)`, borderRadius:T.r12, cursor:'pointer', fontFamily:T.fontSans }}>
                Cancelar sem WhatsApp
              </button>
              <button onClick={()=>setCancelModal(null)} style={{ padding:10, fontSize:13, fontWeight:500, color:T.muted, background:'none', border:'none', borderRadius:T.r12, cursor:'pointer', fontFamily:T.fontSans }}>
                Não cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Payment confirmation modal ── */}
      {paymentModal && (
        <div style={{ position:'fixed', inset:0, zIndex:300, background:'rgba(0,0,0,0.55)', display:'flex', alignItems:'center', justifyContent:'center', padding:16, backdropFilter:'blur(4px)' }}>
          <div style={{ background:T.white, borderRadius:T.r20, padding:28, width:'100%', maxWidth:420, boxShadow:T.shadowXl }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:16 }}>
              <div>
                <h2 style={{ fontFamily:T.fontSerif, fontSize:20, color:T.dark, margin:0 }}>Marcar pagamento recebido</h2>
                <p style={{ fontSize:13, color:T.muted, margin:'4px 0 0' }}>{paymentModal.appt.client_name}</p>
              </div>
              <button onClick={()=>setPaymentModal(null)} style={{ background:'none', border:'none', cursor:'pointer', color:T.muted, padding:4 }}><X size={18}/></button>
            </div>
            <div style={{ background:T.sageG, borderRadius:T.r12, padding:'12px 14px', marginBottom:18, border:`1px solid ${T.sageP}` }}>
              <p style={{ fontSize:13, color:T.dark, margin:0, fontWeight:600 }}>
                Confirmar recebimento de {paymentModal.kind==='advance'
                  ? `R$ ${(paymentModal.appt.advance_requested||0).toLocaleString('pt-BR',{minimumFractionDigits:2})} (adiantamento)`
                  : `R$ ${((paymentModal.appt.appointment_price||0)-(paymentModal.appt.advance_paid||0)).toLocaleString('pt-BR',{minimumFractionDigits:2})} (saldo restante)`}?
              </p>
              <p style={{ fontSize:12, color:T.sage, margin:'4px 0 0' }}>Isso lança o valor no Financeiro automaticamente.</p>
            </div>
            <p style={{ fontSize:12, fontWeight:700, color:T.muted, margin:'0 0 8px', textTransform:'uppercase', letterSpacing:'0.06em' }}>Forma de pagamento</p>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:8 }}>
              {Object.entries(PAYMENT_METHOD_LABELS).map(([k,label]) => (
                <button key={k} disabled={paymentSaving} onClick={()=>confirmPayment(k)}
                  style={{ padding:'11px 10px', fontSize:13, fontWeight:600, color:T.dark, background:T.off, border:`1.5px solid ${T.nude}`, borderRadius:T.r12, cursor:paymentSaving?'wait':'pointer', fontFamily:T.fontSans }}>
                  {label}
                </button>
              ))}
            </div>
            <button onClick={()=>setPaymentModal(null)} style={{ width:'100%', padding:10, fontSize:13, fontWeight:500, color:T.muted, background:'none', border:'none', borderRadius:T.r12, cursor:'pointer', fontFamily:T.fontSans }}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div style={{ position:'fixed', top:20, right:20, zIndex:200, background:T.sage, color:T.cream, padding:'12px 18px', borderRadius:T.r14, boxShadow:T.shadowLg, display:'flex', alignItems:'center', gap:10, fontSize:13, fontWeight:600 }}>
          {toast}
          <button onClick={()=>setToast('')} style={{ background:'none', border:'none', color:'inherit', cursor:'pointer', padding:2 }}><X size={14}/></button>
        </div>
      )}

      {/* Mobile overlay */}
      {sidebarOpen && <div onClick={()=>setSidebarOpen(false)} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.4)', zIndex:40, backdropFilter:'blur(2px)' }}/>}

      {/* ── SIDEBAR ── */}
      <aside style={{
        position:'fixed', top:0, left:0, height:'100vh', width:sidebarW,
        background:T.dark, display:'flex', flexDirection:'column', zIndex:50,
        transition:'transform 0.3s ease',
        transform: typeof window !== 'undefined' && window.innerWidth < 768 && !sidebarOpen ? `translateX(-${sidebarW}px)` : 'none',
      }} className="sidebar">
        <style>{`.sidebar { @media(max-width:767px){ transform: ${sidebarOpen?'translateX(0)':'translateX(-224px)'}; } }`}</style>
        {/* Logo */}
        <div style={{ padding:'26px 20px 22px', borderBottom:'1px solid rgba(255,255,255,0.08)', marginBottom:8, display:'flex', justifyContent:'center' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-square-light.png" alt="Organiza+" style={{ height:112, width:'auto', maxWidth:'100%' }}/>
        </div>

        {/* Nav items — exatamente os mesmos do menu de baixo (mobile) */}
        <div style={{ flex:1, padding:'4px 10px', display:'flex', flexDirection:'column', gap:2, overflowY:'auto' }}>
          {NAV_ITEMS.map(({id, label, icon:Icon, kind, href}) => (
            <button key={id} onClick={()=>{
                if (kind==='route') { router.push(href!); setSidebarOpen(false); return }
                setTab(href as Tab); setSidebarOpen(false)
              }}
              style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 12px', borderRadius:T.r12, fontSize:13, fontWeight:500, border:'none', cursor:'pointer', textAlign:'left', transition:'all 0.15s', background:tab===id?'rgba(122,158,135,0.2)':'transparent', color:tab===id?T.sageL:'rgba(255,255,255,0.38)' }}
              onMouseEnter={e=>{ if(tab!==id) e.currentTarget.style.background='rgba(255,255,255,0.06)'; if(tab!==id) e.currentTarget.style.color='rgba(255,255,255,0.7)' }}
              onMouseLeave={e=>{ if(tab!==id) e.currentTarget.style.background='transparent'; if(tab!==id) e.currentTarget.style.color='rgba(255,255,255,0.38)' }}>
              <Icon size={16}/> {label}
            </button>
          ))}
        </div>

        {/* Footer — ações de conta, não telas de navegação */}
        <div style={{ padding:'10px 10px 20px', borderTop:'1px solid rgba(255,255,255,0.06)', display:'flex', flexDirection:'column', gap:1 }}>
          {isPsych && (
            <button onClick={()=>setDiscreet(!discreet)} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:10, padding:'9px 12px', borderRadius:T.r12, fontSize:12, fontWeight:500, color: discreet?T.sageL:'rgba(255,255,255,0.32)', background:'none', border:'none', cursor:'pointer', width:'100%', textAlign:'left', transition:'all 0.15s' }}
              onMouseEnter={e=>{e.currentTarget.style.background='rgba(255,255,255,0.05)'}}
              onMouseLeave={e=>{e.currentTarget.style.background='transparent'}}>
              <span style={{ display:'flex', alignItems:'center', gap:10 }}><Lock size={14}/> Modo discreto</span>
              <span style={{ width:30, height:16, borderRadius:100, background: discreet?T.sage:'rgba(255,255,255,0.15)', position:'relative', transition:'background 0.15s' }}>
                <span style={{ position:'absolute', top:2, left: discreet?16:2, width:12, height:12, borderRadius:'50%', background:'white', transition:'left 0.15s' }}/>
              </span>
            </button>
          )}
          <Link href="/planos" style={{ display:'flex', alignItems:'center', gap:10, padding:'9px 12px', borderRadius:T.r12, fontSize:12, fontWeight:500, color:'rgba(255,255,255,0.32)', textDecoration:'none', transition:'all 0.15s' }}
            onMouseEnter={e=>{e.currentTarget.style.background='rgba(255,255,255,0.05)';e.currentTarget.style.color=T.sageL}}
            onMouseLeave={e=>{e.currentTarget.style.background='transparent';e.currentTarget.style.color='rgba(255,255,255,0.32)'}}>
            <CreditCard size={14}/> Planos
          </Link>
          {profile && (
            <Link href={`/p/${profile.slug}`} target="_blank" style={{ display:'flex', alignItems:'center', gap:10, padding:'9px 12px', borderRadius:T.r12, fontSize:12, fontWeight:500, color:'rgba(255,255,255,0.32)', textDecoration:'none', transition:'all 0.15s' }}
              onMouseEnter={e=>{e.currentTarget.style.background='rgba(255,255,255,0.05)';e.currentTarget.style.color=T.sageL}}
              onMouseLeave={e=>{e.currentTarget.style.background='transparent';e.currentTarget.style.color='rgba(255,255,255,0.32)'}}>
              <Globe size={14}/> Minha página <ExternalLink size={11}/>
            </Link>
          )}
          {profile?.whatsapp && (
            <div onClick={()=>window.open(`https://wa.me/55${profile.whatsapp!.replace(/\D/g,'')}`, '_blank')} style={{ display:'flex', alignItems:'center', gap:7, padding:'7px 12px', borderRadius:T.r10, fontSize:11, color:'rgba(255,255,255,0.35)', cursor:'pointer', transition:'all 0.15s', margin:'2px 0' }}
              onMouseEnter={e=>{e.currentTarget.style.background='rgba(255,255,255,0.05)';e.currentTarget.style.color='#86efac'}}
              onMouseLeave={e=>{e.currentTarget.style.background='transparent';e.currentTarget.style.color='rgba(255,255,255,0.35)'}}>
              <MessageCircle size={12}/> WhatsApp
            </div>
          )}
          <button onClick={logout} style={{ display:'flex', alignItems:'center', gap:10, padding:'9px 12px', borderRadius:T.r12, fontSize:12, fontWeight:500, color:'rgba(255,255,255,0.32)', background:'none', border:'none', cursor:'pointer', textAlign:'left', width:'100%', transition:'all 0.15s' }}
            onMouseEnter={e=>{e.currentTarget.style.background='rgba(239,68,68,0.12)';e.currentTarget.style.color='#f87171'}}
            onMouseLeave={e=>{e.currentTarget.style.background='transparent';e.currentTarget.style.color='rgba(255,255,255,0.32)'}}>
            <LogOut size={14}/> Sair
          </button>
        </div>
      </aside>

      {/* ── MOBILE HEADER ── */}
      <header style={{ position:'fixed', top:0, left:0, right:0, height:56, background:T.dark, display:'flex', alignItems:'center', justifyContent:'space-between', padding:'0 16px', zIndex:30, borderBottom:'1px solid rgba(255,255,255,0.06)' }} className="md-hide">
        <style>{`@media(min-width:768px){ .md-hide{ display:none!important; } .main-content{ margin-left:${sidebarW}px!important; } } @media(max-width:767px){ .main-content{ margin-left:0!important; padding-top:72px!important; } }`}</style>
        <button onClick={()=>setSidebarOpen(!sidebarOpen)} style={{ background:'none', border:'none', color:T.cream, cursor:'pointer', padding:4 }}>
          <Menu size={22}/>
        </button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-square-light.png" alt="Organiza+" style={{ height:32, width:'auto' }}/>
        {profile && <Link href={`/p/${profile.slug}`} target="_blank" style={{ color:'rgba(255,255,255,0.4)', display:'flex' }}><Globe size={18}/></Link>}
      </header>

      {/* ── MAIN CONTENT ── */}
      <main style={{ marginLeft:sidebarW, padding:'32px', minHeight:'100vh' }} className="main-content">

        {/* ── TAB: DASHBOARD ── */}
        {tab==='dashboard' && (
          <div className="anim-fade">
            <style>{`@media(max-width:1024px){.dash-cols{grid-template-columns:1fr!important}}`}</style>
            <style>{`
              .appt-card{ display:flex; flex-wrap:wrap; align-items:flex-start; gap:14px; padding:16px 20px; border-bottom:1px solid ${T.nude}; }
              .appt-date{ display:flex; flex-direction:row; align-items:center; gap:4px; min-width:76px; }
              .appt-actions{ display:flex; flex-wrap:wrap; gap:8px; margin-top:4px; }
              .appt-actions button{ white-space:nowrap; }
              @media(max-width:640px){
                .appt-card{ flex-direction:column; gap:10px; padding:14px 16px; }
                .appt-date{ flex-direction:row; justify-content:flex-start; width:100%; gap:8px; }
                .appt-badges{ width:100%; display:flex; flex-wrap:wrap; gap:6px; justify-content:flex-start!important; }
                .appt-actions{ width:100%; }
                .appt-actions button{ flex:1 1 auto; justify-content:center; }
              }
            `}</style>

            {/* Greeting */}
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:24, flexWrap:'wrap', gap:12 }}>
              <div>
                <h1 style={{ fontFamily:T.fontSerif, fontSize:'clamp(19px,5.5vw,28px)', color:T.dark, margin:'0 0 4px', lineHeight:1.25 }}>
                  {greeting(profile?.name)}
                </h1>
                <p style={{ fontSize:14, color:T.muted, margin:0 }}>
                  {format(new Date(), "EEEE, dd 'de' MMMM 'de' yyyy", {locale:ptBR})}
                </p>
              </div>
              <div style={{ display:'flex', alignItems:'center', gap:10, flexWrap:'wrap' }}>
                {pending.length > 0 && <span style={{ background:T.amberL, color:T.amber, border:`1px solid ${T.amberB}`, fontSize:11, fontWeight:700, padding:'5px 12px', borderRadius:T.r100, display:'flex', alignItems:'center', gap:5 }}><Bell size={11}/>{pending.length} pendente{pending.length>1?'s':''}</span>}
                <span style={{ background:T.sageG, color:T.sage, border:`1px solid ${T.sageP}`, fontSize:11, fontWeight:700, padding:'5px 12px', borderRadius:T.r100 }}>{profile?.plan==='premium'?'💎 Premium':'🌿 Basic'}</span>
              </div>
            </div>

            {/* Atalhos rápidos */}
            <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:'16px 20px', marginBottom:20 }}>
              <h3 style={{ fontFamily:T.fontSerif, fontSize:15, color:T.dark, margin:'0 0 14px' }}>Atalhos rápidos</h3>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(120px,1fr))', gap:8 }}>
                {[
                  { icon:'📅', label:'Nova consulta',   fn:()=>router.push('/dashboard/agenda') },
                  { icon:'🧑‍⚕️', label:'Pacientes',       fn:()=>router.push('/dashboard/pacientes') },
                  { icon:'✨', label:'Jornada',          fn:()=>router.push('/dashboard/jornada')    },
                  { icon:'💼', label:'Serviços',         fn:()=>router.push('/dashboard/servicos')   },
                  { icon:'🚫', label:'Bloquear agenda', fn:()=>setTab('horarios')  },
                  { icon:'👤', label:'Editar perfil',   fn:()=>setTab('perfil')    },
                  { icon:'🔗', label:'Copiar link',     fn:()=>{ if(profile) navigator.clipboard.writeText(`${window.location.origin}/p/${profile.slug}`).then(()=>setToast('🔗 Link copiado!')).catch(()=>{}) } },
                  { icon:'🌐', label:'Abrir página',    fn:()=>{ if(profile) window.open(`/p/${profile.slug}`,'_blank') } },
                ].map(a=>(
                  <button key={a.label} onClick={a.fn}
                    style={{ display:'flex', flexDirection:'column', alignItems:'flex-start', gap:5, padding:'12px', background:T.off, border:`1px solid ${T.nude}`, borderRadius:T.r14, cursor:'pointer', fontFamily:T.fontSans, transition:'all 0.15s' }}
                    onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.background=T.sageG;(e.currentTarget as HTMLElement).style.borderColor=T.sageP}}
                    onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.background=T.off;(e.currentTarget as HTMLElement).style.borderColor=T.nude}}>
                    <span style={{ fontSize:18 }}>{a.icon}</span>
                    <span style={{ fontSize:11, fontWeight:600, color:T.dark, lineHeight:1.3 }}>{a.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Métricas do painel de Psicologia — sempre dados reais */}
            {isPsych && (() => {
              const now = new Date()
              const monthStr = format(now, 'yyyy-MM')
              const monthAppts = appointments.filter(a => a.appt_date.startsWith(monthStr))
              const sessionsCompleted = monthAppts.filter(a => a.status === 'completed').length
              const faltasCancelamentos = monthAppts.filter(a => a.status === 'no_show' || a.status === 'cancelled').length
              const cards = [
                { label:'Sessões hoje', value: todayAppts.length, icon:'🗓️' },
                { label:'Sessões concluídas (mês)', value: sessionsCompleted, icon:'✅' },
                { label:'Faltas/cancelamentos (mês)', value: faltasCancelamentos, icon:'⚠️' },
                { label:'Pacientes em acompanhamento', value: patientStats.activePatients, icon:'🧑‍⚕️' },
                { label:'Novos pacientes (mês)', value: patientStats.newThisMonth, icon:'🌱' },
                { label:'Acompanhamentos pausados', value: patientStats.pendencias, icon:'⏸️' },
              ]

              // "Mês pronto para fechar": só olha pro mês anterior, e só
              // enquanto ainda não foi todo marcado como pago.
              const prevMonthDate = new Date(now.getFullYear(), now.getMonth()-1, 1)
              const prevMonthStr = format(prevMonthDate, 'yyyy-MM')
              const prevAppts = appointments.filter(a => a.appt_date.startsWith(prevMonthStr) && a.status === 'completed')
              const prevPatients = new Set(prevAppts.map(a => a.client_phone)).size
              const prevRevenue = prevAppts.reduce((s,a) => s + (a.appointment_price || 0), 0)
              const prevPending = prevAppts.some(a => a.payment_status && a.payment_status !== 'paid_full')

              const tomorrow = format(addDaysLocal(now, 1), 'yyyy-MM-dd')
              const tomorrowAppts = appointments.filter(a => a.appt_date === tomorrow && a.status === 'confirmed')

              return (<>
                {prevAppts.length > 0 && prevPending && (
                  <div style={{ background:T.limeL, border:`1px solid ${T.limeB}`, borderRadius:T.r16, padding:'16px 20px', marginBottom:16, display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:10 }}>
                    <p style={{ fontSize:13, color:T.lime, margin:0, fontWeight:600 }}>
                      {format(prevMonthDate, "MMMM", {locale:ptBR})} está pronto para fechar — {prevPatients} pessoa{prevPatients!==1?'s':''}, {prevAppts.length} sessõe{prevAppts.length!==1?'s':''}, R$ {prevRevenue.toLocaleString('pt-BR',{minimumFractionDigits:2})}
                    </p>
                    <Btn size="sm" onClick={()=>router.push('/dashboard/fechamento')}>Fechar {format(prevMonthDate,"MMMM",{locale:ptBR})}</Btn>
                  </div>
                )}
                <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:12, marginBottom:20 }}>
                  {cards.map(c => (
                    <div key={c.label} style={{ background:T.white, borderRadius:T.r16, boxShadow:T.shadowCard, padding:'14px 16px' }}>
                      <p style={{ fontSize:20, margin:'0 0 4px' }}>{c.icon}</p>
                      <p style={{ fontFamily:T.fontSerif, fontSize:24, color:T.dark, margin:'0 0 2px' }}>{c.value}</p>
                      <p style={{ fontSize:11, color:T.muted, margin:0, fontWeight:600 }}>{c.label}</p>
                    </div>
                  ))}
                </div>
                {tomorrowAppts.length > 0 && (
                  <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:'16px 20px', marginBottom:20 }}>
                    <h3 style={{ fontFamily:T.fontSerif, fontSize:15, color:T.dark, margin:'0 0 12px' }}>Amanhã</h3>
                    <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
                      {tomorrowAppts.map(a => (
                        <div key={a.id} style={{ display:'flex', alignItems:'center', gap:10, flexWrap:'wrap' }}>
                          <span style={{ background:T.sageG, color:T.sage, fontSize:11, fontWeight:700, padding:'4px 9px', borderRadius:T.r10, flexShrink:0 }}>{a.appt_time.slice(0,5)}</span>
                          <span style={{ fontSize:13, color:T.dark, fontWeight:600, flex:1, minWidth:80 }}>{discreet ? maskName(a.client_name) : a.client_name}</span>
                          {profile?.whatsapp && a.client_phone && (
                            <button onClick={()=>openWa(a.client_phone, 'reminder_24h', {
                              client_name:a.client_name, professional_name:profile.name,
                              appt_date:format(new Date(a.appt_date+'T12:00'),"dd/MM/yyyy",{locale:ptBR}),
                              appt_time:a.appt_time.slice(0,5),
                              modality: a.appointment_type==='online'?'Online':a.appointment_type==='presencial'?'Presencial':undefined,
                              meeting_link: a.meeting_link||undefined,
                              address: profile.clinic_address||undefined,
                            })} style={{ background:T.whatsapp, color:'white', border:'none', borderRadius:T.r100, padding:'6px 13px', fontSize:12, fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', gap:5, fontFamily:T.fontSans }}>
                              <MessageCircle size={13}/> Lembrar
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>)
            })()}

            {/* Métricas do painel de Nutrição/Nutrologia — sempre dados reais */}
            {isNutri && (
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:12, marginBottom:20 }}>
                {[
                  { label:'Consultas hoje', value: todayAppts.length, icon:'🗓️' },
                  { label:'Pacientes ativos', value: nutriStats.activePatients, icon:'🧑‍⚕️' },
                  { label:'Novos pacientes (mês)', value: nutriStats.newThisMonth, icon:'🌱' },
                  { label:'Avaliações no mês', value: nutriStats.evaluationsThisMonth, icon:'📏' },
                  { label:'Registros na Jornada (7 dias)', value: nutriStats.journeyEntriesRecent, icon:'📒' },
                ].map(c => (
                  <div key={c.label} style={{ background:T.white, borderRadius:T.r16, boxShadow:T.shadowCard, padding:'14px 16px' }}>
                    <p style={{ fontSize:20, margin:'0 0 4px' }}>{c.icon}</p>
                    <p style={{ fontFamily:T.fontSerif, fontSize:24, color:T.dark, margin:'0 0 2px' }}>{c.value}</p>
                    <p style={{ fontSize:11, color:T.muted, margin:0, fontWeight:600 }}>{c.label}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Métricas do painel de Personal Trainer/Educação Física — sempre dados reais */}
            {isPersonal && (
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:12, marginBottom:20 }}>
                {[
                  { label:'Atendimentos hoje', value: todayAppts.length, icon:'🗓️' },
                  { label:'Alunos ativos', value: personalStats.activeStudents, icon:'🏋️' },
                  { label:'Treinos ativos', value: personalStats.activeWorkoutPlans, icon:'📋' },
                  { label:'Novos alunos (mês)', value: personalStats.newThisMonth, icon:'🌱' },
                  { label:'Avaliações no mês', value: personalStats.evaluationsThisMonth, icon:'📏' },
                  { label:'Registros na Jornada (7 dias)', value: personalStats.journeyEntriesRecent, icon:'📒' },
                  { label:'Alunos sem registro recente', value: personalStats.inactiveStudents, icon:'⚠️' },
                ].map(c => (
                  <div key={c.label} style={{ background:T.white, borderRadius:T.r16, boxShadow:T.shadowCard, padding:'14px 16px' }}>
                    <p style={{ fontSize:20, margin:'0 0 4px' }}>{c.icon}</p>
                    <p style={{ fontFamily:T.fontSerif, fontSize:24, color:T.dark, margin:'0 0 2px' }}>{c.value}</p>
                    <p style={{ fontSize:11, color:T.muted, margin:0, fontWeight:600 }}>{c.label}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Métricas do painel de Fisioterapia — sempre dados reais */}
            {isFisio && (
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:12, marginBottom:20 }}>
                {[
                  { label:'Atendimentos hoje', value: todayAppts.length, icon:'🗓️' },
                  { label:'Pacientes ativos', value: fisioStats.activePatients, icon:'🧑‍⚕️' },
                  { label:'Novos pacientes (mês)', value: fisioStats.newThisMonth, icon:'🌱' },
                  { label:'Avaliações no mês', value: fisioStats.evaluationsThisMonth, icon:'📏' },
                  { label:'Planos terapêuticos ativos', value: fisioStats.activeTreatmentPlans, icon:'📋' },
                  { label:'Exercícios domiciliares ativos', value: fisioStats.activeWorkoutPlans, icon:'🏋️' },
                  { label:'Registros na Jornada (7 dias)', value: fisioStats.journeyEntriesRecent, icon:'📒' },
                  { label:'Pacientes sem acompanhamento recente', value: fisioStats.inactivePatients, icon:'⚠️' },
                ].map(c => (
                  <div key={c.label} style={{ background:T.white, borderRadius:T.r16, boxShadow:T.shadowCard, padding:'14px 16px' }}>
                    <p style={{ fontSize:20, margin:'0 0 4px' }}>{c.icon}</p>
                    <p style={{ fontFamily:T.fontSerif, fontSize:24, color:T.dark, margin:'0 0 2px' }}>{c.value}</p>
                    <p style={{ fontSize:11, color:T.muted, margin:0, fontWeight:600 }}>{c.label}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Métricas do painel de Fonoaudiologia — sempre dados reais */}
            {isFono && (
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:12, marginBottom:20 }}>
                {[
                  { label:'Atendimentos hoje', value: todayAppts.length, icon:'🗓️' },
                  { label:'Pacientes ativos', value: fonoStats.activePatients, icon:'🧑‍⚕️' },
                  { label:'Novos pacientes (mês)', value: fonoStats.newThisMonth, icon:'🌱' },
                  { label:'Avaliações no mês', value: fonoStats.evaluationsThisMonth, icon:'🗣️' },
                  { label:'Planos terapêuticos ativos', value: fonoStats.activeTreatmentPlans, icon:'📋' },
                  { label:'Metas em acompanhamento', value: fonoStats.goalsInProgress, icon:'🎯' },
                  { label:'Atividades enviadas pela Jornada (7 dias)', value: fonoStats.journeyEntriesRecent, icon:'📒' },
                  { label:'Registros enviados por responsáveis (7 dias)', value: fonoStats.guardianEntriesRecent, icon:'👨‍👩‍👧' },
                ].map(c => (
                  <div key={c.label} style={{ background:T.white, borderRadius:T.r16, boxShadow:T.shadowCard, padding:'14px 16px' }}>
                    <p style={{ fontSize:20, margin:'0 0 4px' }}>{c.icon}</p>
                    <p style={{ fontFamily:T.fontSerif, fontSize:24, color:T.dark, margin:'0 0 2px' }}>{c.value}</p>
                    <p style={{ fontSize:11, color:T.muted, margin:0, fontWeight:600 }}>{c.label}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Métricas do painel de Terapia Ocupacional — sempre dados reais */}
            {isTO && (
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:12, marginBottom:20 }}>
                {[
                  { label:'Atendimentos hoje', value: todayAppts.length, icon:'🗓️' },
                  { label:'Pacientes ativos', value: toStats.activePatients, icon:'🧑‍⚕️' },
                  { label:'Novos pacientes (mês)', value: toStats.newThisMonth, icon:'🌱' },
                  { label:'Avaliações funcionais no mês', value: toStats.evaluationsThisMonth, icon:'🧩' },
                  { label:'Planos terapêuticos ativos', value: toStats.activeTreatmentPlans, icon:'📋' },
                  { label:'Lançamentos na matriz de habilidades (mês)', value: toStats.skillMatrixThisMonth, icon:'🎯' },
                  { label:'Atividades enviadas pela Jornada (7 dias)', value: toStats.journeyEntriesRecent, icon:'📒' },
                  { label:'Registros enviados por responsáveis (7 dias)', value: toStats.guardianEntriesRecent, icon:'👨‍👩‍👧' },
                ].map(c => (
                  <div key={c.label} style={{ background:T.white, borderRadius:T.r16, boxShadow:T.shadowCard, padding:'14px 16px' }}>
                    <p style={{ fontSize:20, margin:'0 0 4px' }}>{c.icon}</p>
                    <p style={{ fontFamily:T.fontSerif, fontSize:24, color:T.dark, margin:'0 0 2px' }}>{c.value}</p>
                    <p style={{ fontSize:11, color:T.muted, margin:0, fontWeight:600 }}>{c.label}</p>
                  </div>
                ))}
              </div>
            )}

            {isMed && (
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:12, marginBottom:20 }}>
                {[
                  { label:'Atendimentos hoje', value: medStats.apptsToday, icon:'🗓️' },
                  { label:'Pacientes ativos', value: medStats.activePatients, icon:'🧑‍⚕️' },
                  { label:'Novos pacientes (mês)', value: medStats.newThisMonth, icon:'🌱' },
                  { label:'Consultas registradas (mês)', value: medStats.consultationsThisMonth, icon:'📋' },
                  { label:'Exames aguardando revisão', value: medStats.examsAwaitingReview, icon:'🧪' },
                  { label:'Prescrições emitidas (mês)', value: medStats.prescriptionsThisMonth, icon:'💊' },
                  { label:'Diagnósticos confirmados ativos', value: medStats.activeConditions, icon:'🩺' },
                  { label:'Envios da Jornada não visualizados (7 dias)', value: medStats.journeyUnviewedRecent, icon:'📒' },
                ].map(c => (
                  <div key={c.label} style={{ background:T.white, borderRadius:T.r16, boxShadow:T.shadowCard, padding:'14px 16px' }}>
                    <p style={{ fontSize:20, margin:'0 0 4px' }}>{c.icon}</p>
                    <p style={{ fontFamily:T.fontSerif, fontSize:24, color:T.dark, margin:'0 0 2px' }}>{c.value}</p>
                    <p style={{ fontSize:11, color:T.muted, margin:0, fontWeight:600 }}>{c.label}</p>
                  </div>
                ))}
              </div>
            )}

            {isOdonto && (
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:12, marginBottom:20 }}>
                {[
                  { label:'Atendimentos hoje', value: odontoStats.apptsToday, icon:'🗓️' },
                  { label:'Pacientes ativos', value: odontoStats.activePatients, icon:'🦷' },
                  { label:'Novos pacientes (mês)', value: odontoStats.newThisMonth, icon:'🌱' },
                  { label:'Planos de tratamento ativos', value: odontoStats.activeTreatmentPlans, icon:'📋' },
                  { label:'Procedimentos pendentes', value: odontoStats.pendingItems, icon:'🩺' },
                  { label:'Orçamentos aguardando aprovação', value: odontoStats.budgetsAwaitingApproval, icon:'💰' },
                  { label:'Pagamentos pendentes', value: odontoStats.pendingPayments, icon:'💳' },
                  { label:'Envios da Jornada não visualizados (7 dias)', value: odontoStats.journeyUnviewedRecent, icon:'📒' },
                ].map(c => (
                  <div key={c.label} style={{ background:T.white, borderRadius:T.r16, boxShadow:T.shadowCard, padding:'14px 16px' }}>
                    <p style={{ fontSize:20, margin:'0 0 4px' }}>{c.icon}</p>
                    <p style={{ fontFamily:T.fontSerif, fontSize:24, color:T.dark, margin:'0 0 2px' }}>{c.value}</p>
                    <p style={{ fontSize:11, color:T.muted, margin:0, fontWeight:600 }}>{c.label}</p>
                  </div>
                ))}
              </div>
            )}

            {isVet && (
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:12, marginBottom:20 }}>
                {[
                  { label:'Animais ativos', value: vetStats.activeAnimals, icon:'🐾' },
                  { label:'Atendimentos hoje', value: vetStats.apptsToday, icon:'🗓️' },
                  { label:'Próximos 7 dias', value: vetStats.apptsNext7, icon:'📅' },
                  { label:'Novos animais (mês)', value: vetStats.newThisMonth, icon:'🌱' },
                  { label:'Tratamentos ativos', value: vetStats.activeTreatments, icon:'💊' },
                  { label:'Exames pendentes', value: vetStats.examsPending, icon:'🔬' },
                  { label:'Vacinas a vencer (30 dias)', value: vetStats.vaccinesDueSoon, icon:'💉' },
                  { label:'Vacinas atrasadas', value: vetStats.vaccinesOverdue, icon:'⚠️' },
                ].map(c => (
                  <div key={c.label} style={{ background:T.white, borderRadius:T.r16, boxShadow:T.shadowCard, padding:'14px 16px' }}>
                    <p style={{ fontSize:20, margin:'0 0 4px' }}>{c.icon}</p>
                    <p style={{ fontFamily:T.fontSerif, fontSize:24, color:T.dark, margin:'0 0 2px' }}>{c.value}</p>
                    <p style={{ fontSize:11, color:T.muted, margin:0, fontWeight:600 }}>{c.label}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Agenda de hoje + Próximos 7 dias */}
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:20, alignItems:'start' }} className="dash-cols">

                {/* Timeline de hoje */}
                <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, overflow:'hidden' }}>
                  <div style={{ padding:'16px 20px', borderBottom:`1px solid ${T.nude}`, display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                    <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0 }}>Agenda de hoje</h2>
                    <span style={{ background:T.sageG, color:T.sage, fontSize:11, fontWeight:700, padding:'4px 11px', borderRadius:T.r100, border:`1px solid ${T.sageP}` }}>{todayAppts.length} consulta{todayAppts.length!==1?'s':''}</span>
                  </div>
                  <div style={{ padding:'20px' }}>
                    {todayAppts.length === 0 ? (
                      <div style={{ padding:'24px', textAlign:'center', color:T.muted }}>
                        <div style={{ fontSize:36, marginBottom:8 }}>📅</div>
                        <p style={{ fontWeight:600, color:T.dark, margin:'0 0 4px' }}>Dia livre!</p>
                        <p style={{ fontSize:13, margin:'0 0 12px' }}>Nenhuma consulta hoje.</p>
                        {profile && <Link href={`/p/${profile.slug}`} target="_blank" style={{ color:T.sage, fontSize:13, fontWeight:600 }}>Ver minha página →</Link>}
                      </div>
                    ) : (
                      <div style={{ position:'relative' }}>
                        <div style={{ position:'absolute', left:19, top:20, bottom:20, width:2, background:T.nude, borderRadius:1 }}/>
                        <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
                          {todayAppts.map(a=>{
                            const sc = ({
                              confirmed:{ color:T.sage,  bg:T.sageG,  label:'Confirmado' },
                              pending:  { color:T.amber, bg:T.amberL, label:'Aguardando' },
                              completed:{ color:T.blue,  bg:T.blueL,  label:'Concluído'  },
                              cancelled:{ color:T.red,   bg:T.redL,   label:'Cancelado'  },
                              no_show:  { color:'#9333ea', bg:'rgba(147,51,234,0.1)', label:'Falta' },
                            } as any)[a.status] || { color:T.muted, bg:T.off, label:a.status }
                            return (
                              <div key={a.id} style={{ display:'flex', gap:14, alignItems:'flex-start' }}>
                                <div style={{ width:40, height:40, borderRadius:'50%', background:sc.bg, border:`2.5px solid ${sc.color}`, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, zIndex:1, position:'relative' }}>
                                  <span style={{ fontSize:10, fontWeight:800, color:sc.color, textAlign:'center', lineHeight:1 }}>{a.appt_time.slice(0,5)}</span>
                                </div>
                                <div style={{ flex:1, minWidth:0, display:'flex', flexDirection:'column', gap:6 }}>
                                  <div style={{ background:T.off, borderRadius:T.r14, padding:'10px 14px', display:'flex', alignItems:'center', gap:10, flexWrap:'wrap' }}>
                                    <div style={{ flex:1, minWidth:0 }}>
                                      <p style={{ fontWeight:700, fontSize:14, color:T.dark, margin:0 }}>{discreet ? maskName(a.client_name) : a.client_name}</p>
                                      <div style={{ display:'flex', alignItems:'center', gap:6, flexWrap:'wrap' }}>
                                        <span style={{ fontSize:11, color:T.muted }}>{a.client_phone}</span>
                                        {a.appointment_type && <span style={{ fontSize:10, fontWeight:700, padding:'1px 7px', borderRadius:T.r100, background:a.appointment_type==='online'?T.blueL:T.sageG, color:a.appointment_type==='online'?T.blue:T.sage }}>{a.appointment_type==='online'?'💻 Online':'📍 Presencial'}</span>}
                                        {a.appointment_price && <span style={{ fontSize:10, color:T.muted, fontWeight:600 }}>R$ {a.appointment_price.toLocaleString('pt-BR',{minimumFractionDigits:2})}</span>}
                                      </div>
                                    </div>
                                    <span style={{ fontSize:10, fontWeight:700, padding:'3px 9px', borderRadius:T.r100, background:sc.bg, color:sc.color, flexShrink:0 }}>{sc.label}</span>
                                    {a.status==='pending' && (
                                      <div style={{ display:'flex', gap:5, flexShrink:0 }}>
                                        <button onClick={()=>onClickConfirm(a)} style={{ background:T.sage, color:T.cream, border:'none', borderRadius:T.r8, padding:'5px 10px', cursor:'pointer', fontSize:12, fontWeight:600 }}>✓ Confirmar</button>
                                        <button onClick={()=>onClickCancel(a)} style={{ background:T.redL, color:T.red, border:'none', borderRadius:T.r8, padding:'5px 10px', cursor:'pointer', fontSize:12, fontWeight:600 }}>✗</button>
                                      </div>
                                    )}
                                    {a.status==='confirmed' && (
                                      <button onClick={()=>updateStatus(a.id,'completed')} style={{ background:T.blueL, color:T.blue, border:'none', borderRadius:T.r8, padding:'5px 10px', cursor:'pointer', fontSize:11, fontWeight:600, flexShrink:0 }}>Concluir</button>
                                    )}
                                    {profile?.whatsapp && a.client_phone && (
                                      <button title="WhatsApp" onClick={()=>openWa(a.client_phone, 'reminder_24h', {
                                        client_name:a.client_name, professional_name:profile.name,
                                        appt_date:format(new Date(a.appt_date+'T12:00'),"dd/MM/yyyy",{locale:ptBR}),
                                        appt_time:a.appt_time.slice(0,5),
                                        modality: a.appointment_type==='online'?'Online':a.appointment_type==='presencial'?'Presencial':undefined,
                                        meeting_link: a.meeting_link||undefined,
                                        address: profile.clinic_address||undefined,
                                      })} style={{ background:T.sageG, color:T.sage, border:'none', borderRadius:T.r8, padding:'5px 8px', cursor:'pointer', fontSize:12, display:'flex', alignItems:'center', flexShrink:0 }}>
                                        <MessageCircle size={13}/>
                                      </button>
                                    )}
                                  </div>
                                  {a.status==='confirmed' && a.appointment_type==='online' && (
                                    <div style={{ padding:'8px 12px', background:T.blueL, border:`1px solid ${T.blue}22`, borderRadius:T.r10, display:'flex', alignItems:'center', gap:8, flexWrap:'wrap' }}>
                                      {editingLink?.id===a.id ? (
                                        <>
                                          <input value={editingLink.value} onChange={e=>setEditingLink({id:a.id,value:e.target.value})}
                                            style={{ flex:1, minWidth:180, padding:'5px 10px', fontSize:12, border:`1px solid ${T.blue}44`, borderRadius:T.r8, outline:'none', fontFamily:T.fontSans, background:T.white, color:T.dark }}/>
                                          <button onClick={()=>updateMeetingLink(a.id,editingLink.value.trim())} style={{ background:T.blue, color:'#fff', border:'none', borderRadius:T.r8, padding:'5px 10px', cursor:'pointer', fontSize:11, fontWeight:700, flexShrink:0 }}>Salvar</button>
                                          <button onClick={()=>setEditingLink(null)} style={{ background:'none', border:'none', color:T.muted, cursor:'pointer', fontSize:11, flexShrink:0 }}>Cancelar</button>
                                        </>
                                      ) : (
                                        <>
                                          <span style={{ fontSize:12, color:T.blue, flex:1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>🔗 {a.meeting_link || 'Link da reunião não definido'}</span>
                                          <button onClick={()=>setEditingLink({id:a.id,value:a.meeting_link||''})} style={{ background:T.blue, color:'#fff', border:'none', borderRadius:T.r8, padding:'4px 10px', cursor:'pointer', fontSize:11, fontWeight:600, flexShrink:0 }}>Editar link</button>
                                        </>
                                      )}
                                    </div>
                                  )}
                                  {notifErrors[a.id] && (
                                    <div style={{ padding:'8px 12px', background:'#FEF2F2', border:'1px solid #FECACA', borderRadius:T.r10, fontSize:12, color:'#DC2626', display:'flex', alignItems:'center', justifyContent:'space-between', gap:8 }}>
                                      <span>⚠ Falha ao notificar: {notifErrors[a.id]}</span>
                                      <button onClick={()=>retryNotification(a.id)} style={{ background:T.red, color:'#fff', border:'none', borderRadius:T.r8, padding:'4px 10px', cursor:'pointer', fontSize:11, fontWeight:700, flexShrink:0 }}>Tentar novamente</button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Próximos 7 dias */}
                <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, overflow:'hidden' }}>
                  <div style={{ padding:'16px 20px', borderBottom:`1px solid ${T.nude}`, display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                    <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0 }}>Próximos 7 dias</h2>
                    <span style={{ fontSize:11, color:T.muted, fontWeight:500 }}>{upcomingAppts.length} agendamento{upcomingAppts.length!==1?'s':''}</span>
                  </div>
                  {upcomingAppts.length === 0 ? (
                    <div style={{ padding:'32px', textAlign:'center', color:T.muted }}>
                      <div style={{ fontSize:32, marginBottom:6 }}>🗓️</div>
                      <p style={{ fontSize:13, margin:0, fontWeight:500 }}>Nenhum agendamento nos próximos dias.</p>
                    </div>
                  ) : (() => {
                    const byDate = new Map<string, Appointment[]>()
                    upcomingAppts.forEach(a => { if (!byDate.has(a.appt_date)) byDate.set(a.appt_date, []); byDate.get(a.appt_date)!.push(a) })
                    return Array.from(byDate.entries()).map(([date, appts]) => (
                      <div key={date}>
                        <div style={{ padding:'7px 20px 4px', fontSize:10, fontWeight:700, color:T.muted, textTransform:'uppercase', letterSpacing:'0.07em', background:`${T.off}80`, borderBottom:`1px solid ${T.nude}` }}>
                          {format(new Date(date+'T12:00'),"dd 'de' MMMM",{locale:ptBR})}
                        </div>
                        {appts.map(a=>(
                          <div key={a.id} style={{ display:'flex', alignItems:'center', gap:12, padding:'12px 20px', borderBottom:`1px solid ${T.nude}` }}>
                            <div style={{ background:T.sageG, color:T.sage, fontSize:12, fontWeight:700, padding:'5px 10px', borderRadius:T.r10, flexShrink:0, minWidth:46, textAlign:'center' }}>{a.appt_time.slice(0,5)}</div>
                            <div style={{ flex:1, minWidth:0 }}>
                              <p style={{ fontWeight:600, fontSize:13, color:T.dark, margin:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{discreet ? maskName(a.client_name) : a.client_name}</p>
                              <div style={{ display:'flex', alignItems:'center', gap:5, flexWrap:'wrap' }}>
                                <span style={{ fontSize:11, color:T.muted }}>{a.client_phone}</span>
                                {a.appointment_type && <span style={{ fontSize:10, fontWeight:700, padding:'1px 7px', borderRadius:T.r100, background:a.appointment_type==='online'?T.blueL:T.sageG, color:a.appointment_type==='online'?T.blue:T.sage }}>{a.appointment_type==='online'?'💻':'📍'}</span>}
                                {a.appointment_price && <span style={{ fontSize:10, color:T.muted, fontWeight:600 }}>R$ {a.appointment_price.toLocaleString('pt-BR',{minimumFractionDigits:2})}</span>}
                              </div>
                            </div>
                            <StatusBadge status={a.status}/>
                          </div>
                        ))}
                      </div>
                    ))
                  })()}
                </div>

            </div>
          </div>
        )}

        {/* ── TAB: HORÁRIOS ── */}
        {tab==='horarios' && <AvailabilityTab profile={profile}/>}

        {/* ── TAB: PERFIL ── */}
        {tab==='perfil' && <ProfileTab profile={profile} onSave={load}/>}
      </main>
    </div>
  )
}

function AvailabilityTab({ profile }: { profile: Profile|null }) {
  const DAYS_FULL = ['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado']
  const [avail,     setAvail]     = useState<{day:number,start:string,end:string}[]>([])
  const [saving,    setSaving]    = useState(false)
  const [saved,     setSaved]     = useState(false)
  const [blocks,    setBlocks]    = useState<AgendaBlock[]>([])
  const [blockMsg,  setBlockMsg]  = useState('')
  const [blockErr,  setBlockErr]  = useState('')
  // intervals: one per weekday — present key = enabled
  const [intervals, setIntervals] = useState<Record<number,{start:string,end:string}>>({})
  const [expDays,   setExpDays]   = useState<Set<number>>(new Set())
  const [brkErrors, setBrkErrors] = useState<Record<number,string>>({})

  useEffect(() => {
    if (!profile) return
    supabase.from('availability').select('*').eq('professional_id',profile.id).eq('active',true)
      .then(({data}) => { if(data) setAvail(data.map(d=>({day:d.day_of_week,start:d.start_time,end:d.end_time}))) })
    supabase.from('agenda_blocks').select('*').eq('professional_id',profile.id).order('data_inicial',{ascending:true})
      .then(({data}) => { if(data) setBlocks(data as AgendaBlock[]) })
    supabase.from('schedule_breaks').select('*').eq('professional_id',profile.id).order('weekday').order('start_time')
      .then(({data}) => {
        if (data) {
          const m: Record<number,{start:string,end:string}> = {}
          // one interval per day — take first row per weekday
          data.forEach(b => { if (!(b.weekday in m)) m[b.weekday] = { start: b.start_time.slice(0,5), end: b.end_time.slice(0,5) } })
          setIntervals(m)
        }
      })
  }, [profile])

  function toggle(d: number) {
    const active = avail.some(a => a.day === d)
    if (active) {
      setAvail(p => p.filter(a => a.day !== d))
      setIntervals(p => { const n = {...p}; delete n[d]; return n })
      setExpDays(p => { const n = new Set(p); n.delete(d); return n })
      setBrkErrors(p => { const n = {...p}; delete n[d]; return n })
    } else {
      setAvail(p => [...p, {day:d, start:'08:00', end:'18:00'}].sort((a,b) => a.day - b.day))
    }
  }

  function upd(d: number, k: string, v: string) { setAvail(p => p.map(a => a.day===d ? {...a,[k]:v} : a)) }

  function toggleExp(d: number) {
    const willExpand = !expDays.has(d)
    // Auto-initialize with defaults when opening for the first time on this day
    if (willExpand && !(d in intervals)) {
      setIntervals(p => ({...p, [d]: {start:'12:00', end:'13:00'}}))
    }
    setExpDays(p => { const n = new Set(p); n.has(d) ? n.delete(d) : n.add(d); return n })
  }

  function updInterval(d: number, k: 'start'|'end', v: string) {
    setIntervals(p => ({...p, [d]: {...(p[d]||{start:'12:00',end:'13:00'}), [k]:v}}))
    if (brkErrors[d]) setBrkErrors(p => { const n={...p}; delete n[d]; return n })
  }

  function removeInterval(d: number) {
    setIntervals(p => { const n = {...p}; delete n[d]; return n })
    setExpDays(p => { const n = new Set(p); n.delete(d); return n })
    setBrkErrors(p => { const n = {...p}; delete n[d]; return n })
  }

  async function save() {
    if (!profile) return

    // Validate intervals
    const toMins = (t: string) => { const [h,m] = t.split(':').map(Number); return h*60+m }
    const errors: Record<number,string> = {}
    for (const a of avail) {
      const iv = intervals[a.day]
      if (!iv) continue
      const ws = toMins(a.start), we = toMins(a.end)
      const bs = toMins(iv.start), be = toMins(iv.end)
      if (bs >= be) { errors[a.day] = 'O início do intervalo deve ser anterior ao fim'; continue }
      if (bs < ws || be > we) { errors[a.day] = 'O intervalo deve estar dentro do horário de trabalho'; continue }
      if (be - bs >= we - ws) errors[a.day] = 'O intervalo não pode ser maior que o horário de trabalho'
    }
    if (Object.keys(errors).length > 0) { setBrkErrors(errors); return }
    setBrkErrors({})

    setSaving(true)
    await supabase.from('availability').delete().eq('professional_id', profile.id)
    if (avail.length) await supabase.from('availability').insert(
      avail.map(a => ({professional_id:profile.id, day_of_week:a.day, start_time:a.start, end_time:a.end, slot_minutes:60}))
    )

    await supabase.from('schedule_breaks').delete().eq('professional_id', profile.id)
    const brkRows = avail
      .filter(a => intervals[a.day])
      .map(a => ({professional_id:profile.id, weekday:a.day, start_time:intervals[a.day].start, end_time:intervals[a.day].end, description:'Intervalo'}))
    if (brkRows.length) await supabase.from('schedule_breaks').insert(brkRows)

    setSaving(false); setSaved(true); setTimeout(() => setSaved(false), 2500)
  }

  async function addBlock(b: AgendaBlock) {
    if (!profile) return
    setBlockErr('')
    const { data, error } = await supabase.from('agenda_blocks').insert({ ...b, professional_id: profile.id }).select().single()
    if (!error && data) {
      setBlocks(prev => [...prev, data as AgendaBlock].sort((a,b) => a.data_inicial.localeCompare(b.data_inicial)))
      setBlockMsg('Bloqueio adicionado!'); setTimeout(() => setBlockMsg(''), 2500)
    } else {
      setBlockErr('Não foi possível salvar o bloqueio. Verifique sua conexão e tente novamente.')
    }
  }

  async function removeBlock(id: string, index: number) {
    if (!profile) return
    setBlockErr('')
    if (id) {
      const { error } = await supabase.from('agenda_blocks').delete().eq('id', id)
      if (error) { setBlockErr('Não foi possível remover o bloqueio. Tente novamente.'); return }
    }
    setBlocks(prev => prev.filter((_,i) => i !== index))
  }

  const th = { primary:T.sage, glow:T.sageG, pale:T.sageP }

  return (
    <div className="anim-fade">
      <h1 style={{ fontFamily:T.fontSerif, fontSize:28, color:T.dark, marginBottom:6 }}>Horários de atendimento</h1>
      <p style={{ fontSize:14, color:T.muted, marginBottom:24 }}>Configure os dias, horários e intervalos disponíveis para agendamento.</p>

      {/* Availability days */}
      <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24, marginBottom:20 }}>
        <div style={{ display:'flex', flexDirection:'column', gap:10, marginBottom:20 }}>
          {DAYS_FULL.map((day, i) => {
            const a = avail.find(x => x.day === i)
            const iv = intervals[i]
            const isExp = expDays.has(i)
            return (
              <div key={day} style={{ borderRadius:T.r14, border:`2px solid ${a?T.sageP:T.nude}`, background:a?T.sageG:T.off, transition:'all 0.15s', overflow:'hidden' }}>

                {/* Main row */}
                <div style={{ display:'flex', alignItems:'center', gap:12, padding:'13px 16px', flexWrap:'wrap' }}>
                  <button type="button" onClick={() => toggle(i)}
                    style={{ width:22, height:22, borderRadius:T.r4, border:`2px solid ${a?T.sage:T.nude}`, background:a?T.sage:T.white, display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer', flexShrink:0, transition:'all 0.15s' }}>
                    {a && <span style={{ color:T.cream, fontSize:12, fontWeight:700 }}>✓</span>}
                  </button>
                  <span style={{ fontSize:14, fontWeight:600, color:a?T.dark:T.muted, width:80, flexShrink:0 }}>{day}</span>

                  {a ? (
                    <>
                      <div style={{ display:'flex', alignItems:'center', gap:8, flex:1, flexWrap:'wrap', minWidth:160 }}>
                        <input type="time" value={a.start} onChange={e => upd(i,'start',e.target.value)}
                          style={{ border:`1px solid ${T.sageP}`, background:T.white, borderRadius:T.r10, padding:'7px 12px', fontSize:13, outline:'none', color:T.dark, fontFamily:T.fontSans }}/>
                        <span style={{ fontSize:12, color:T.muted }}>até</span>
                        <input type="time" value={a.end} onChange={e => upd(i,'end',e.target.value)}
                          style={{ border:`1px solid ${T.sageP}`, background:T.white, borderRadius:T.r10, padding:'7px 12px', fontSize:13, outline:'none', color:T.dark, fontFamily:T.fontSans }}/>
                      </div>
                      {/* ⏸ Intervalo toggle */}
                      <button type="button" onClick={() => toggleExp(i)}
                        style={{ display:'flex', alignItems:'center', gap:4, padding:'5px 10px', borderRadius:T.r10, border:`1.5px solid ${iv?T.sage:T.sageP}`, background:iv?T.sageG:T.white, color:iv?T.sage:T.muted, fontSize:11, fontWeight:700, cursor:'pointer', fontFamily:T.fontSans, flexShrink:0, whiteSpace:'nowrap', transition:'all 0.15s' }}>
                        ⏸ {iv ? `${iv.start}–${iv.end}` : 'Intervalo'} {isExp ? '▲' : '▼'}
                      </button>
                    </>
                  ) : <span style={{ fontSize:13, color:T.muted, fontStyle:'italic' }}>Clique para ativar</span>}
                </div>

                {/* Interval panel — shown when expanded */}
                {a && isExp && (
                  <div style={{ padding:'12px 16px 14px', borderTop:`1px solid ${T.sageP}` }}>
                    <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:10 }}>
                      <p style={{ fontSize:11, fontWeight:700, color:T.muted, textTransform:'uppercase', letterSpacing:'0.06em', margin:0 }}>
                        Intervalo — {day}
                      </p>
                      {iv && (
                        <button type="button" onClick={() => removeInterval(i)}
                          style={{ display:'flex', alignItems:'center', gap:4, background:'none', border:'none', cursor:'pointer', color:T.muted, fontSize:11, padding:'2px 4px', fontFamily:T.fontSans, transition:'color 0.15s' }}
                          onMouseEnter={e => e.currentTarget.style.color = T.red}
                          onMouseLeave={e => e.currentTarget.style.color = T.muted}>
                          <X size={11}/> Remover intervalo
                        </button>
                      )}
                    </div>
                    <div style={{ display:'flex', alignItems:'flex-end', gap:10, flexWrap:'wrap' }}>
                      <div>
                        <label style={{ display:'block', fontSize:11, fontWeight:600, color:T.muted, marginBottom:4, textTransform:'uppercase', letterSpacing:'0.04em' }}>Início</label>
                        <input type="time" value={iv?.start ?? '12:00'} onChange={e => updInterval(i,'start',e.target.value)}
                          style={{ border:`1.5px solid ${brkErrors[i]?T.red:T.sageP}`, background:T.white, borderRadius:T.r10, padding:'7px 12px', fontSize:13, outline:'none', color:T.dark, fontFamily:T.fontSans }}/>
                      </div>
                      <span style={{ fontSize:12, color:T.muted, paddingBottom:10 }}>até</span>
                      <div>
                        <label style={{ display:'block', fontSize:11, fontWeight:600, color:T.muted, marginBottom:4, textTransform:'uppercase', letterSpacing:'0.04em' }}>Fim</label>
                        <input type="time" value={iv?.end ?? '13:00'} onChange={e => updInterval(i,'end',e.target.value)}
                          style={{ border:`1.5px solid ${brkErrors[i]?T.red:T.sageP}`, background:T.white, borderRadius:T.r10, padding:'7px 12px', fontSize:13, outline:'none', color:T.dark, fontFamily:T.fontSans }}/>
                      </div>
                    </div>
                    {brkErrors[i] && (
                      <p style={{ fontSize:12, color:T.red, margin:'8px 0 0', fontWeight:500 }}>⚠ {brkErrors[i]}</p>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
        <button onClick={save} disabled={saving}
          style={{ width:'100%', padding:'14px', fontSize:15, fontWeight:700, color:T.cream, background:saved?T.sage:T.dark, border:'none', borderRadius:T.r14, cursor:'pointer', fontFamily:T.fontSans, transition:'background 0.2s' }}>
          {saved ? '✓ Horários salvos!' : saving ? 'Salvando...' : 'Salvar horários'}
        </button>
      </div>

      {/* Agenda blocks */}
      <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
        <AgendaBlocksSection blocks={blocks} onAdd={addBlock} onRemove={removeBlock} theme={th}/>
        {blockMsg && (
          <div style={{ marginTop:12, padding:'10px 14px', background:T.sageG, border:`1px solid ${T.sageP}`, borderRadius:T.r10, fontSize:13, color:T.sage, fontWeight:600 }}>
            ✓ {blockMsg}
          </div>
        )}
        {blockErr && (
          <div style={{ marginTop:12, padding:'10px 14px', background:T.redL, border:`1px solid rgba(220,38,38,0.2)`, borderRadius:T.r10, fontSize:13, color:T.red, fontWeight:600 }}>
            {blockErr}
          </div>
        )}
      </div>
    </div>
  )
}

const PLATFORMS = ['Google Meet','Zoom','Microsoft Teams','WhatsApp','Outra']

function fmtPrice(v: number | null | undefined) {
  if (!v || v <= 0) return null
  return `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function parsePrice(s: string): number | null {
  const n = parseFloat(s.replace(/[^\d,\.]/g, '').replace(',', '.'))
  return isNaN(n) || n <= 0 ? null : n
}

const MAX_GALLERY_PHOTOS = 6

const OPTIONAL_SECTIONS = [
  { id:'about',         label:'Sobre mim' },
  { id:'specialties',   label:'Especialidades' },
  { id:'differentials', label:'Diferenciais' },
  { id:'gallery',       label:'Galeria de fotos/vídeo' },
  { id:'testimonials',  label:'Depoimentos' },
]

function ProfileTab({ profile, onSave }: { profile: Profile|null, onSave:()=>void }) {
  const [form, setForm] = useState({ name:'', bio:'', whatsapp:'', city:'', state:'', specialties:'', crm:'', instagram:'', medicalCrmUf:'', medicalRqe:'', dentalCroUf:'', dentalRqe:'', vetCrmvUf:'' })
  const [saving,  setSaving]  = useState(false)
  const [saved,   setSaved]   = useState(false)
  const [savingM, setSavingM] = useState(false)
  const [savedM,  setSavedM]  = useState(false)
  const [photo,   setPhoto]   = useState('')
  const [waAutoPrefs, setWaAutoPrefs] = useState({ confirm: true, cancel: true, reschedule: true })
  const [galleryUrls, setGalleryUrls] = useState<string[]>([])
  const [introVideoUrl, setIntroVideoUrl] = useState<string|null>(null)
  const [uploadingGallery, setUploadingGallery] = useState(false)
  const [uploadingVideo, setUploadingVideo] = useState(false)
  const [mediaError, setMediaError] = useState('')
  const [testimonials, setTestimonials] = useState<Testimonial[]>([])
  const [newTesti, setNewTesti] = useState({ name:'', text:'' })
  const [savingTesti, setSavingTesti] = useState(false)
  const [themeColor, setThemeColor] = useState('sage')
  const [savingTheme, setSavingTheme] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [fontStyle, setFontStyle] = useState('default')
  const [savingFont, setSavingFont] = useState(false)
  const [pageKids, setPageKids] = useState(false)
  const [savingKids, setSavingKids] = useState(false)
  const [hiddenSections, setHiddenSections] = useState<string[]>([])
  const [savingSections, setSavingSections] = useState(false)
  const [pixKey, setPixKey] = useState('')
  const [savingPix, setSavingPix] = useState(false)
  const [savedPix, setSavedPix] = useState(false)
  const [policies, setPolicies] = useState<BillingPolicy[]>([])
  const [policyForm, setPolicyForm] = useState<{ id:string|null, name:string, type:'none'|'fixed'|'percent'|'full', fixed_value:string, percent:string }>({ id:null, name:'', type:'percent', fixed_value:'', percent:'50' })
  const [savingPolicy, setSavingPolicy] = useState(false)
  const [policyError, setPolicyError] = useState('')
  const [paymentAccounts, setPaymentAccounts] = useState<{ id:string, provider:string, status:string, connected_at:string }[]>([])
  const [mpToken, setMpToken] = useState('')
  const [savingMp, setSavingMp] = useState(false)
  const [mpError, setMpError] = useState('')
  const [mod, setMod] = useState({
    online: false, in_person: false,
    online_platform: 'Google Meet',
    online_price: '', presential_price: '',
    clinic_name: '', clinic_address: '', clinic_maps_link: '',
  })

  useEffect(() => {
    if (!profile) return
    setForm({ name:profile.name||'', bio:profile.bio||'', whatsapp:profile.whatsapp||'', city:profile.city||'', state:profile.state||'', specialties:(profile.specialties||[]).join(', '), crm:profile.crm_cro_crp||'', instagram:profile.instagram||'', medicalCrmUf:profile.medical_crm_uf||'', medicalRqe:profile.medical_rqe||'', dentalCroUf:profile.dental_cro_uf||'', dentalRqe:profile.dental_rqe||'', vetCrmvUf:profile.vet_crmv_uf||'' })
    setPhoto(profile.photo_url||'')
    setGalleryUrls(profile.gallery_urls||[])
    setIntroVideoUrl(profile.intro_video_url||null)
    setTestimonials(profile.testimonials||[])
    setThemeColor(profile.theme_color||'sage')
    setFontStyle(profile.font_style||'default')
    setPageKids(!!profile.page_kids)
    setHiddenSections(profile.hidden_sections||[])
    setPixKey(profile.pix_key || '')
    setMod({
      online:           profile.online            ?? false,
      in_person:        profile.in_person         ?? false,
      online_platform:  profile.online_platform   || 'Google Meet',
      online_price:     profile.online_price      ? String(profile.online_price).replace('.',',') : '',
      presential_price: profile.presential_price  ? String(profile.presential_price).replace('.',',') : '',
      clinic_name:      profile.clinic_name       || '',
      clinic_address:   profile.clinic_address    || '',
      clinic_maps_link: profile.clinic_maps_link  || '',
    })
  }, [profile])

  useEffect(() => {
    try {
      const saved = localStorage.getItem('wa_auto_prefs')
      if (saved) setWaAutoPrefs(JSON.parse(saved))
    } catch {}
  }, [])

  function saveWaPrefs(prefs: typeof waAutoPrefs) {
    setWaAutoPrefs(prefs)
    try { localStorage.setItem('wa_auto_prefs', JSON.stringify(prefs)) } catch {}
  }

  async function uploadPhoto(file: File): Promise<string> {
    const fd = new FormData(); fd.append('file', file)
    const res = await fetch('/api/upload', { method:'POST', body:fd })
    const { url } = await res.json()
    if (!url) throw new Error('Não foi possível enviar a foto. Tente novamente.')
    return url
  }

  async function onGalleryFile(file: File) {
    setMediaError(''); setUploadingGallery(true)
    try {
      const fd = new FormData(); fd.append('file', file); fd.append('kind', 'gallery')
      const res = await fetch('/api/upload-media', { method:'POST', body:fd })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Não foi possível enviar a foto.')
      setGalleryUrls(data.gallery_urls)
      onSave()
    } catch (err: any) {
      setMediaError(err.message || 'Erro ao enviar foto.')
    } finally {
      setUploadingGallery(false)
    }
  }

  async function removeGalleryPhoto(url: string) {
    setMediaError('')
    try {
      const res = await fetch('/api/upload-media', { method:'DELETE', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ kind:'gallery', url }) })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Não foi possível remover a foto.')
      setGalleryUrls(data.gallery_urls)
      onSave()
    } catch (err: any) {
      setMediaError(err.message || 'Erro ao remover foto.')
    }
  }

  async function onVideoFile(file: File) {
    setMediaError(''); setUploadingVideo(true)
    try {
      const fd = new FormData(); fd.append('file', file); fd.append('kind', 'video')
      const res = await fetch('/api/upload-media', { method:'POST', body:fd })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Não foi possível enviar o vídeo.')
      setIntroVideoUrl(data.url)
      onSave()
    } catch (err: any) {
      setMediaError(err.message || 'Erro ao enviar vídeo.')
    } finally {
      setUploadingVideo(false)
    }
  }

  async function removeVideo() {
    setMediaError('')
    try {
      const res = await fetch('/api/upload-media', { method:'DELETE', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ kind:'video' }) })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Não foi possível remover o vídeo.')
      setIntroVideoUrl(null)
      onSave()
    } catch (err: any) {
      setMediaError(err.message || 'Erro ao remover vídeo.')
    }
  }

  async function chooseTheme(id: string) {
    if (!profile || id === themeColor) return
    setThemeColor(id); setSavingTheme(true)
    const { error } = await supabase.from('profiles').update({ theme_color: id }).eq('id', profile.id)
    setSavingTheme(false)
    if (error) { setMediaError('Não foi possível salvar a cor.'); return }
    onSave()
  }

  async function chooseFont(id: string) {
    if (!profile || id === fontStyle) return
    setFontStyle(id); setSavingFont(true)
    const { error } = await supabase.from('profiles').update({ font_style: id }).eq('id', profile.id)
    setSavingFont(false)
    if (error) { setMediaError('Não foi possível salvar a fonte.'); return }
    onSave()
  }

  async function togglePageKids() {
    if (!profile) return
    const next = !pageKids
    setPageKids(next); setSavingKids(true)
    const { error } = await supabase.from('profiles').update({ page_kids: next }).eq('id', profile.id)
    setSavingKids(false)
    if (error) { setPageKids(!next); setMediaError('Não foi possível salvar a página infantil.'); return }
    onSave()
  }

  async function toggleSection(id: string) {
    if (!profile) return
    const updated = hiddenSections.includes(id) ? hiddenSections.filter(s=>s!==id) : [...hiddenSections, id]
    setHiddenSections(updated); setSavingSections(true)
    const { error } = await supabase.from('profiles').update({ hidden_sections: updated }).eq('id', profile.id)
    setSavingSections(false)
    if (error) { setMediaError('Não foi possível salvar as seções.'); return }
    onSave()
  }

  async function loadPolicies() {
    if (!profile) return
    const { data } = await supabase.from('billing_policies').select('*').eq('professional_id', profile.id).order('sort_order',{ascending:true}).order('created_at',{ascending:true})
    setPolicies(data || [])
  }
  useEffect(() => { loadPolicies() }, [profile?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  async function loadPaymentAccounts() {
    if (!profile) return
    const { data } = await supabase.from('payment_accounts').select('id, provider, status, connected_at').eq('professional_id', profile.id).eq('provider', 'mercadopago')
    setPaymentAccounts(data || [])
  }
  useEffect(() => { loadPaymentAccounts() }, [profile?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  async function connectMercadoPago() {
    if (!profile || !mpToken.trim()) { setMpError('Cole o Access Token do Mercado Pago.'); return }
    setSavingMp(true); setMpError('')
    const { error } = await supabase.from('payment_accounts')
      .upsert({ professional_id: profile.id, provider: 'mercadopago', access_token: mpToken.trim(), status: 'active', connected_at: new Date().toISOString() }, { onConflict: 'professional_id,provider' })
    setSavingMp(false)
    if (error) { setMpError('Não foi possível conectar. Verifique o token e tente novamente.'); return }
    setMpToken('')
    await loadPaymentAccounts()
  }
  async function disconnectProvider(id: string) {
    await supabase.from('payment_accounts').delete().eq('id', id)
    await loadPaymentAccounts()
  }

  async function savePixKey() {
    if (!profile) return
    setSavingPix(true)
    const { error } = await supabase.from('profiles').update({ pix_key: pixKey.trim() || null }).eq('id', profile.id)
    setSavingPix(false)
    if (error) { setMediaError('Não foi possível salvar a chave Pix.'); return }
    setSavedPix(true); setTimeout(()=>setSavedPix(false), 2000)
    onSave()
  }

  function resetPolicyForm() {
    setPolicyForm({ id:null, name:'', type:'percent', fixed_value:'', percent:'50' })
    setPolicyError('')
  }
  function startEditPolicy(p: BillingPolicy) {
    setPolicyForm({ id:p.id, name:p.name, type:p.type, fixed_value:p.fixed_value?String(p.fixed_value).replace('.',','):'', percent:p.percent?String(p.percent):'' })
    setPolicyError('')
  }
  async function savePolicy() {
    if (!profile) return
    const name = policyForm.name.trim()
    if (!name) { setPolicyError('Dê um nome para a política.'); return }
    if (policyForm.type === 'fixed' && !(parseFloat(policyForm.fixed_value.replace(',','.')) > 0)) { setPolicyError('Informe o valor fixo do adiantamento.'); return }
    if (policyForm.type === 'percent' && !(parseFloat(policyForm.percent) > 0)) { setPolicyError('Informe o percentual do adiantamento.'); return }
    setSavingPolicy(true); setPolicyError('')
    const payload = {
      professional_id: profile.id,
      name,
      type: policyForm.type,
      fixed_value: policyForm.type === 'fixed' ? parseFloat(policyForm.fixed_value.replace(',','.')) : null,
      percent: policyForm.type === 'percent' ? parseFloat(policyForm.percent) : null,
    }
    const { error } = policyForm.id
      ? await supabase.from('billing_policies').update(payload).eq('id', policyForm.id)
      : await supabase.from('billing_policies').insert(payload)
    setSavingPolicy(false)
    if (error) { setPolicyError('Não foi possível salvar a política.'); return }
    resetPolicyForm()
    await loadPolicies()
    onSave()
  }
  async function deletePolicy(id: string) {
    await supabase.from('billing_policies').delete().eq('id', id)
    await loadPolicies()
    onSave()
  }
  async function setDefaultPolicy(id: string) {
    if (!profile) return
    await supabase.from('billing_policies').update({ is_default: false }).eq('professional_id', profile.id)
    await supabase.from('billing_policies').update({ is_default: true }).eq('id', id)
    await loadPolicies()
    onSave()
  }

  const MAX_TESTIMONIALS = 6

  async function addTestimonial() {
    if (!profile) return
    const name = newTesti.name.trim(), text = newTesti.text.trim()
    if (!name || !text || testimonials.length >= MAX_TESTIMONIALS) return
    setSavingTesti(true)
    const updated = [...testimonials, { name, text }]
    const { error } = await supabase.from('profiles').update({ testimonials: updated }).eq('id', profile.id)
    setSavingTesti(false)
    if (error) { setMediaError('Não foi possível salvar o depoimento.'); return }
    setTestimonials(updated); setNewTesti({ name:'', text:'' }); onSave()
  }

  async function removeTestimonial(i: number) {
    if (!profile) return
    const updated = testimonials.filter((_,idx)=>idx!==i)
    const { error } = await supabase.from('profiles').update({ testimonials: updated }).eq('id', profile.id)
    if (error) { setMediaError('Não foi possível remover o depoimento.'); return }
    setTestimonials(updated); onSave()
  }

  async function save(e: React.FormEvent) {
    e.preventDefault(); if (!profile) return; setSaving(true)
    await supabase.from('profiles').update({
      name: form.name, bio: form.bio, whatsapp: form.whatsapp,
      city: form.city, state: form.state, crm_cro_crp: form.crm,
      instagram: form.instagram,
      specialties: form.specialties ? form.specialties.split(',').map((s:string)=>s.trim()).filter(Boolean) : [],
      ...(panelForProfession(profile.profession) === 'medicina' ? {
        medical_crm_uf: form.medicalCrmUf.trim().toUpperCase() || null,
        medical_rqe: form.medicalRqe.trim() || null,
      } : {}),
      ...(panelForProfession(profile.profession) === 'odontologia' ? {
        dental_cro_uf: form.dentalCroUf.trim().toUpperCase() || null,
        dental_rqe: form.dentalRqe.trim() || null,
      } : {}),
      ...(panelForProfession(profile.profession) === 'veterinaria' ? {
        vet_crmv_uf: form.vetCrmvUf.trim().toUpperCase() || null,
      } : {}),
    }).eq('id', profile.id)
    setSaving(false); setSaved(true); onSave(); setTimeout(()=>setSaved(false),2500)
  }

  async function saveModality(e: React.FormEvent) {
    e.preventDefault(); if (!profile) return; setSavingM(true)
    await supabase.from('profiles').update({
      online:           mod.online,
      in_person:        mod.in_person,
      online_platform:  mod.online && mod.online_platform ? mod.online_platform : null,
      online_price:     mod.online ? parsePrice(mod.online_price) : null,
      presential_price: mod.in_person ? parsePrice(mod.presential_price) : null,
      clinic_name:      mod.in_person && mod.clinic_name ? mod.clinic_name : null,
      clinic_address:   mod.in_person && mod.clinic_address ? mod.clinic_address : null,
      clinic_maps_link: mod.in_person && mod.clinic_maps_link ? mod.clinic_maps_link : null,
    }).eq('id', profile.id)
    setSavingM(false); setSavedM(true); onSave(); setTimeout(()=>setSavedM(false),2500)
  }

  function upd(k:string,v:string) { setForm(f=>({...f,[k]:v})) }
  function updM(k:string,v:any)  { setMod(m=>({...m,[k]:v}))  }

  const inputStyle = { width:'100%', padding:'12px 16px', fontSize:14, color:T.dark, background:T.off, border:`2px solid ${T.nude}`, borderRadius:T.r12, outline:'none', fontFamily:T.fontSans, transition:'border-color 0.2s', boxSizing:'border-box' as const }

  return (
    <div className="anim-fade">
      <h1 style={{ fontFamily:T.fontSerif, fontSize:28, color:T.dark, marginBottom:6 }}>Meu perfil</h1>
      <p style={{ fontSize:14, color:T.muted, marginBottom:24 }}>Essas informações aparecem na sua página pública.</p>

      {/* ── IDENTIDADE VISUAL ── */}
      <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24, marginBottom:20 }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:4 }}>
          <div style={{ display:'flex', alignItems:'center', gap:10 }}>
            <span style={{ fontSize:20 }}>🎨</span>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:19, color:T.dark, margin:0 }}>Identidade visual</h2>
          </div>
          {savingTheme && <span style={{ fontSize:12, color:T.muted }}>Salvando...</span>}
        </div>
        <p style={{ fontSize:13, color:T.muted, margin:'0 0 16px' }}>
          Escolha a combinação de cores da sua página pública. A mudança é aplicada na hora.
        </p>

        {(() => {
          const current = PALETTE_GROUPS.flatMap(g=>g.swatches).find(p=>p.id===themeColor)
          return (
            <button type="button" onClick={()=>setPaletteOpen(o=>!o)}
              style={{ display:'flex', alignItems:'center', justifyContent:'space-between', width:'100%', background:T.off, border:`1px solid ${T.nude}`, borderRadius:T.r14, padding:'12px 16px', cursor:'pointer', fontFamily:T.fontSans, marginBottom: paletteOpen?18:0 }}>
              <span style={{ display:'flex', alignItems:'center', gap:12 }}>
                {current && (
                  <span style={{ display:'flex', width:44, height:26, borderRadius:T.r8, overflow:'hidden', border:'1px solid rgba(0,0,0,0.08)', flexShrink:0 }}>
                    <span style={{ flex:1, background:current.light }}/>
                    <span style={{ flex:1, background:current.primary }}/>
                    <span style={{ flex:1, background:current.dark }}/>
                  </span>
                )}
                <span style={{ fontSize:14, fontWeight:600, color:T.dark }}>{current?.name || 'Escolher cor'}</span>
              </span>
              <ChevronDown size={18} color={T.muted} style={{ transform: paletteOpen?'rotate(180deg)':'none', transition:'transform 0.2s' }}/>
            </button>
          )
        })()}

        {paletteOpen && (
          <div style={{ display:'flex', flexDirection:'column', gap:18 }}>
            {PALETTE_GROUPS.map(group => (
              <div key={group.id}>
                <p style={{ fontSize:12, fontWeight:700, color:T.muted, textTransform:'uppercase', letterSpacing:'0.05em', margin:'0 0 10px' }}>{group.label}</p>
                <div style={{ display:'flex', flexWrap:'wrap', gap:12 }}>
                  {group.swatches.map(p => (
                    <button key={p.id} type="button" onClick={()=>chooseTheme(p.id)} title={p.name}
                      style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:6, background:'none', border:'none', cursor:'pointer', padding:4, fontFamily:T.fontSans }}>
                      <span style={{
                        display:'flex', width:64, height:36, borderRadius:T.r10, overflow:'hidden',
                        border: themeColor===p.id ? `2.5px solid ${T.dark}` : '1px solid rgba(0,0,0,0.08)',
                        boxShadow: themeColor===p.id ? `0 0 0 3px ${p.primary}33` : '0 1px 3px rgba(0,0,0,0.1)',
                        transition:'all 0.15s',
                      }}>
                        <span style={{ flex:1, background:p.light }}/>
                        <span style={{ flex:1, background:p.primary }}/>
                        <span style={{ flex:1, background:p.dark }}/>
                      </span>
                      <span style={{ fontSize:10.5, color: themeColor===p.id ? T.dark : T.muted, fontWeight: themeColor===p.id ? 700 : 500 }}>{p.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        <div style={{ height:1, background:T.nude, margin:'22px 0 18px' }}/>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:14 }}>
          <p style={{ fontSize:12, fontWeight:700, color:T.muted, textTransform:'uppercase', letterSpacing:'0.05em', margin:0 }}>Fonte</p>
          {savingFont && <span style={{ fontSize:12, color:T.muted }}>Salvando...</span>}
        </div>
        <div style={{ display:'flex', flexWrap:'wrap', gap:12 }}>
          {FONT_OPTIONS.map(f => (
            <button key={f.id} type="button" onClick={()=>chooseFont(f.id)}
              style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:6, padding:'14px 20px', borderRadius:T.r14, cursor:'pointer', background: fontStyle===f.id ? T.off : 'transparent', border: fontStyle===f.id ? `2px solid ${T.sage}` : `2px solid ${T.nude}` }}>
              <span style={{ fontFamily:f.serif, fontSize:22, color:T.dark }}>Aa</span>
              <span style={{ fontSize:11, color: fontStyle===f.id ? T.dark : T.muted, fontWeight: fontStyle===f.id ? 700 : 500 }}>{f.name}</span>
            </button>
          ))}
        </div>

        <div style={{ height:1, background:T.nude, margin:'22px 0 18px' }}/>
        <label style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:14, cursor:'pointer' }}>
          <span>
            <span style={{ display:'block', fontSize:14, fontWeight:700, color:T.dark }}>🧸 Página infantil</span>
            <span style={{ display:'block', fontSize:12, color:T.muted, marginTop:2 }}>Para quem atende crianças: letras arredondadas e desenhos leves, com a cor do seu tema. O painel continua igual.</span>
          </span>
          <span onClick={togglePageKids} role="switch" aria-checked={pageKids} style={{ width:42, height:24, borderRadius:T.r100, background: pageKids ? T.sage : T.nude, position:'relative', transition:'background 0.2s', flexShrink:0, opacity: savingKids ? .6 : 1 }}>
            <span style={{ position:'absolute', top:2, left: pageKids?20:2, width:20, height:20, borderRadius:'50%', background:'#fff', boxShadow:'0 1px 3px rgba(0,0,0,0.25)', transition:'left 0.2s' }}/>
          </span>
        </label>
      </div>

      {/* ── SEÇÕES VISÍVEIS ── */}
      <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24, marginBottom:20 }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:4 }}>
          <div style={{ display:'flex', alignItems:'center', gap:10 }}>
            <span style={{ fontSize:20 }}>👁️</span>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:19, color:T.dark, margin:0 }}>Seções da página</h2>
          </div>
          {savingSections && <span style={{ fontSize:12, color:T.muted }}>Salvando...</span>}
        </div>
        <p style={{ fontSize:13, color:T.muted, margin:'0 0 18px' }}>
          Desative seções que não quer mostrar na sua página pública (uma seção só aparece se, além de ativa, tiver conteúdo preenchido).
        </p>
        <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
          {OPTIONAL_SECTIONS.map(s => {
            const on = !hiddenSections.includes(s.id)
            return (
              <label key={s.id} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'12px 14px', background:T.off, borderRadius:T.r12, border:`1px solid ${T.nude}`, cursor:'pointer' }}>
                <span style={{ fontSize:14, fontWeight:600, color:T.dark }}>{s.label}</span>
                <span onClick={()=>toggleSection(s.id)} style={{ width:42, height:24, borderRadius:T.r100, background: on ? T.sage : T.nude, position:'relative', transition:'background 0.2s', flexShrink:0 }}>
                  <span style={{ position:'absolute', top:2, left: on?20:2, width:20, height:20, borderRadius:'50%', background:'#fff', boxShadow:'0 1px 3px rgba(0,0,0,0.25)', transition:'left 0.2s' }}/>
                </span>
              </label>
            )
          })}
        </div>
      </div>

      {/* Photo */}
      <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24, marginBottom:20 }}>
        <PhotoCropper value={photo} onChange={setPhoto} onUpload={uploadPhoto}/>
      </div>

      {/* Info form */}
      <form onSubmit={save} style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24, marginBottom:20 }}>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
          {[['name','Nome completo','Dra. Ana Beatriz Silva'],['crm','Registro profissional (CRM, CRP, CRO, CREFITO...)','CRP 06/12345'],['whatsapp','WhatsApp','(11) 99999-9999'],['instagram','Instagram','@usuario'],['city','Cidade','São Paulo'],['state','Estado','SP']].map(([k,l,p])=>(
            <div key={k}>
              <label style={{ display:'block', fontSize:13, fontWeight:600, color:T.dark, marginBottom:6 }}>{l}</label>
              <InputF value={(form as any)[k]} onChange={(v:string)=>upd(k,v)} placeholder={p} maxLen={k==='state'?2:undefined}/>
            </div>
          ))}
          {panelForProfession(profile?.profession) === 'medicina' && [['medicalCrmUf','UF do CRM','SP'],['medicalRqe','RQE (quando aplicável)','12345']].map(([k,l,p])=>(
            <div key={k}>
              <label style={{ display:'block', fontSize:13, fontWeight:600, color:T.dark, marginBottom:6 }}>{l}</label>
              <InputF value={(form as any)[k]} onChange={(v:string)=>upd(k,v)} placeholder={p} maxLen={k==='medicalCrmUf'?2:undefined}/>
            </div>
          ))}
          {panelForProfession(profile?.profession) === 'odontologia' && [['dentalCroUf','UF do CRO','SP'],['dentalRqe','RQE (quando aplicável)','12345']].map(([k,l,p])=>(
            <div key={k}>
              <label style={{ display:'block', fontSize:13, fontWeight:600, color:T.dark, marginBottom:6 }}>{l}</label>
              <InputF value={(form as any)[k]} onChange={(v:string)=>upd(k,v)} placeholder={p} maxLen={k==='dentalCroUf'?2:undefined}/>
            </div>
          ))}
          {panelForProfession(profile?.profession) === 'veterinaria' && [['vetCrmvUf','UF do CRMV','SP']].map(([k,l,p])=>(
            <div key={k}>
              <label style={{ display:'block', fontSize:13, fontWeight:600, color:T.dark, marginBottom:6 }}>{l}</label>
              <InputF value={(form as any)[k]} onChange={(v:string)=>upd(k,v)} placeholder={p} maxLen={2}/>
            </div>
          ))}
        </div>
        <div style={{ marginTop:4 }}>
          <label style={{ display:'block', fontSize:13, fontWeight:600, color:T.dark, marginBottom:10 }}>Especialidades</label>
          <div style={{ background:T.off, borderRadius:T.r12, padding:'16px', border:`1px solid ${T.nude}` }}>
            <DynamicSpecialties
              profession={profile?.profession || ''}
              value={form.specialties ? form.specialties.split(',').map((s:string)=>s.trim()).filter(Boolean) : []}
              onChange={specs => upd('specialties', specs.join(', '))}
            />
          </div>
        </div>
        <div style={{ marginTop:4 }}>
          <label style={{ display:'block', fontSize:13, fontWeight:600, color:T.dark, marginBottom:6 }}>Bio</label>
          <textarea rows={4} value={form.bio} onChange={e=>upd('bio',e.target.value)}
            style={{ ...inputStyle, resize:'vertical' }}
            onFocus={e=>e.target.style.borderColor=T.sage} onBlur={e=>e.target.style.borderColor=T.nude}/>
        </div>
        <button type="submit" disabled={saving} style={{ marginTop:20, width:'100%', padding:'14px', fontSize:15, fontWeight:700, color:T.cream, background:saved?T.sage:T.dark, border:'none', borderRadius:T.r14, cursor:'pointer', fontFamily:T.fontSans, transition:'background 0.2s' }}>
          {saved ? '✓ Perfil salvo!' : saving ? 'Salvando...' : 'Salvar perfil'}
        </button>
      </form>

      {/* ── MODALIDADES ── */}
      <form onSubmit={saveModality} style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24, marginBottom:20 }}>
        <h2 style={{ fontFamily:T.fontSerif, fontSize:19, color:T.dark, margin:'0 0 4px' }}>Modalidades de Atendimento</h2>
        <p style={{ fontSize:13, color:T.muted, margin:'0 0 20px' }}>Configure como você atende e os valores cobrados. Tudo é opcional.</p>

        {/* Presencial */}
        <div style={{ border:`2px solid ${mod.in_person ? T.sage : T.nude}`, borderRadius:T.r16, padding:20, marginBottom:14, transition:'border-color 0.2s' }}>
          <label style={{ display:'flex', alignItems:'center', gap:12, cursor:'pointer', marginBottom: mod.in_person ? 20 : 0 }}>
            <div onClick={()=>updM('in_person',!mod.in_person)}
              style={{ width:22, height:22, borderRadius:6, border:`2px solid ${mod.in_person?T.sage:T.nude}`, background:mod.in_person?T.sage:'transparent', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, cursor:'pointer', transition:'all 0.15s' }}>
              {mod.in_person && <span style={{ color:'#fff', fontSize:13, lineHeight:1 }}>✓</span>}
            </div>
            <div>
              <span style={{ fontSize:15, fontWeight:700, color:T.dark }}>📍 Atendimento Presencial</span>
              {!mod.in_person && <span style={{ fontSize:12, color:T.muted, marginLeft:8 }}>Clique para ativar</span>}
            </div>
          </label>
          {mod.in_person && (
            <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
              <div>
                <label style={{ display:'block', fontSize:12, fontWeight:600, color:T.muted, marginBottom:6 }}>Nome do consultório / clínica (opcional)</label>
                <input value={mod.clinic_name} onChange={e=>updM('clinic_name',e.target.value)}
                  placeholder="Clínica Bem-Estar"
                  style={inputStyle}
                  onFocus={e=>e.currentTarget.style.borderColor=T.sage} onBlur={e=>e.currentTarget.style.borderColor=T.nude}/>
              </div>
              <div>
                <label style={{ display:'block', fontSize:12, fontWeight:600, color:T.muted, marginBottom:6 }}>Endereço completo (opcional)</label>
                <input value={mod.clinic_address} onChange={e=>updM('clinic_address',e.target.value)}
                  placeholder="Rua das Flores, 123, Sala 4 — Jardim Paulista, São Paulo/SP, CEP 01401-001"
                  style={inputStyle}
                  onFocus={e=>e.currentTarget.style.borderColor=T.sage} onBlur={e=>e.currentTarget.style.borderColor=T.nude}/>
              </div>
              <div>
                <label style={{ display:'block', fontSize:12, fontWeight:600, color:T.muted, marginBottom:6 }}>Link do Google Maps (opcional)</label>
                <input value={mod.clinic_maps_link} onChange={e=>updM('clinic_maps_link',e.target.value)}
                  placeholder="https://maps.google.com/..."
                  style={inputStyle}
                  onFocus={e=>e.currentTarget.style.borderColor=T.sage} onBlur={e=>e.currentTarget.style.borderColor=T.nude}/>
              </div>
              <div>
                <label style={{ display:'block', fontSize:12, fontWeight:600, color:T.muted, marginBottom:6 }}>Valor da consulta presencial (opcional)</label>
                <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                  <span style={{ fontSize:14, fontWeight:600, color:T.muted, whiteSpace:'nowrap' }}>R$</span>
                  <input value={mod.presential_price} onChange={e=>updM('presential_price',e.target.value)}
                    placeholder="180,00"
                    style={{ ...inputStyle, width:'auto', flex:1 }}
                    onFocus={e=>e.currentTarget.style.borderColor=T.sage} onBlur={e=>e.currentTarget.style.borderColor=T.nude}/>
                </div>
                <p style={{ fontSize:11, color:T.muted, margin:'5px 0 0' }}>Se não preenchido, o valor não aparece na sua página.</p>
              </div>
            </div>
          )}
        </div>

        {/* Online */}
        <div style={{ border:`2px solid ${mod.online ? T.sage : T.nude}`, borderRadius:T.r16, padding:20, marginBottom:20, transition:'border-color 0.2s' }}>
          <label style={{ display:'flex', alignItems:'center', gap:12, cursor:'pointer', marginBottom: mod.online ? 20 : 0 }}>
            <div onClick={()=>updM('online',!mod.online)}
              style={{ width:22, height:22, borderRadius:6, border:`2px solid ${mod.online?T.sage:T.nude}`, background:mod.online?T.sage:'transparent', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, cursor:'pointer', transition:'all 0.15s' }}>
              {mod.online && <span style={{ color:'#fff', fontSize:13, lineHeight:1 }}>✓</span>}
            </div>
            <div>
              <span style={{ fontSize:15, fontWeight:700, color:T.dark }}>💻 Atendimento Online</span>
              {!mod.online && <span style={{ fontSize:12, color:T.muted, marginLeft:8 }}>Clique para ativar</span>}
            </div>
          </label>
          {mod.online && (
            <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
              <div>
                <label style={{ display:'block', fontSize:12, fontWeight:600, color:T.muted, marginBottom:6 }}>Plataforma utilizada</label>
                <select value={mod.online_platform} onChange={e=>updM('online_platform',e.target.value)}
                  style={{ ...inputStyle, cursor:'pointer' }}>
                  {PLATFORMS.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div>
                <label style={{ display:'block', fontSize:12, fontWeight:600, color:T.muted, marginBottom:6 }}>Valor da consulta online (opcional)</label>
                <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                  <span style={{ fontSize:14, fontWeight:600, color:T.muted, whiteSpace:'nowrap' }}>R$</span>
                  <input value={mod.online_price} onChange={e=>updM('online_price',e.target.value)}
                    placeholder="150,00"
                    style={{ ...inputStyle, width:'auto', flex:1 }}
                    onFocus={e=>e.currentTarget.style.borderColor=T.sage} onBlur={e=>e.currentTarget.style.borderColor=T.nude}/>
                </div>
                <p style={{ fontSize:11, color:T.muted, margin:'5px 0 0' }}>Se não preenchido, o valor não aparece na sua página.</p>
              </div>
            </div>
          )}
        </div>

        <button type="submit" disabled={savingM} style={{ width:'100%', padding:'14px', fontSize:15, fontWeight:700, color:T.cream, background:savedM?T.sage:T.dark, border:'none', borderRadius:T.r14, cursor:'pointer', fontFamily:T.fontSans, transition:'background 0.2s' }}>
          {savedM ? '✓ Modalidades salvas!' : savingM ? 'Salvando...' : 'Salvar modalidades'}
        </button>
      </form>

      {/* ── POLÍTICA DE COBRANÇA (Financeiro) ── */}
      <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24, marginBottom:20 }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:4, flexWrap:'wrap', gap:10 }}>
          <div style={{ display:'flex', alignItems:'center', gap:10 }}>
            <span style={{ fontSize:20 }}>💸</span>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:19, color:T.dark, margin:0 }}>Política de Cobrança</h2>
          </div>
          <span style={{ background:T.sageG, color:T.sage, border:`1px solid ${T.sageP}`, fontSize:11, fontWeight:700, padding:'4px 10px', borderRadius:T.r100 }}>💎 Premium</span>
        </div>
        <p style={{ fontSize:13, color:T.muted, margin:'0 0 20px' }}>
          Defina se você cobra adiantamento antes de confirmar um agendamento. Você revisa e envia a cobrança pelo WhatsApp — nada é marcado como pago automaticamente.
        </p>

        {profile?.plan !== 'premium' ? (
          <div style={{ background:T.off, border:`1px dashed ${T.nude}`, borderRadius:T.r16, padding:'24px 20px', textAlign:'center' }}>
            <p style={{ fontSize:14, color:T.dark, fontWeight:600, margin:'0 0 6px' }}>Recurso exclusivo do plano Premium</p>
            <p style={{ fontSize:13, color:T.muted, margin:'0 0 16px' }}>Faça upgrade para controlar cobrança de adiantamento e ter acesso ao módulo financeiro.</p>
            <Link href="/planos" style={{ display:'inline-block', padding:'10px 20px', fontSize:13, fontWeight:700, color:T.cream, background:T.dark, borderRadius:T.r12, textDecoration:'none' }}>
              Ver planos
            </Link>
          </div>
        ) : (
          <>
            {/* Lista de políticas cadastradas */}
            <div style={{ display:'flex', flexDirection:'column', gap:8, marginBottom:18 }}>
              {policies.length === 0 && (
                <p style={{ fontSize:13, color:T.muted, fontStyle:'italic', margin:0 }}>Nenhuma política cadastrada ainda.</p>
              )}
              {policies.map(p => (
                <div key={p.id} style={{ display:'flex', alignItems:'center', gap:10, padding:'11px 14px', background:T.off, border:`1.5px solid ${p.is_default?T.sage:T.nude}`, borderRadius:T.r12, flexWrap:'wrap' }}>
                  <div style={{ flex:1, minWidth:140 }}>
                    <p style={{ fontSize:13, fontWeight:700, color:T.dark, margin:0 }}>{p.name} {p.is_default && <span style={{ fontSize:10, color:T.sage, fontWeight:700 }}>· padrão</span>}</p>
                    <p style={{ fontSize:12, color:T.muted, margin:'2px 0 0' }}>
                      {p.type==='none' ? 'Sem adiantamento' : p.type==='full' ? 'Pagamento integral antecipado' : p.type==='percent' ? `${p.percent}% de adiantamento` : `R$ ${(p.fixed_value||0).toLocaleString('pt-BR',{minimumFractionDigits:2})} de adiantamento`}
                    </p>
                  </div>
                  <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
                    {!p.is_default && (
                      <button type="button" onClick={()=>setDefaultPolicy(p.id)} style={{ padding:'6px 10px', fontSize:11, fontWeight:600, color:T.sage, background:T.sageG, border:`1px solid ${T.sageP}`, borderRadius:T.r8, cursor:'pointer', fontFamily:T.fontSans }}>Tornar padrão</button>
                    )}
                    <button type="button" onClick={()=>startEditPolicy(p)} style={{ padding:'6px 10px', fontSize:11, fontWeight:600, color:T.dark, background:T.white, border:`1px solid ${T.nude}`, borderRadius:T.r8, cursor:'pointer', fontFamily:T.fontSans }}>Editar</button>
                    <button type="button" onClick={()=>deletePolicy(p.id)} style={{ padding:'6px 10px', fontSize:11, fontWeight:600, color:T.red, background:T.redL, border:'none', borderRadius:T.r8, cursor:'pointer', fontFamily:T.fontSans }}>Excluir</button>
                  </div>
                </div>
              ))}
            </div>

            {/* Form de nova política / edição */}
            <div style={{ background:T.off, border:`1px dashed ${T.nude}`, borderRadius:T.r16, padding:16, marginBottom:18 }}>
              <p style={{ fontSize:12, fontWeight:700, color:T.muted, margin:'0 0 10px', textTransform:'uppercase', letterSpacing:'0.05em' }}>
                {policyForm.id ? 'Editar política' : 'Nova política de cobrança'}
              </p>
              <input value={policyForm.name} onChange={e=>setPolicyForm(f=>({...f, name:e.target.value}))} placeholder="Nome da política (ex: 30% antecipado)"
                style={{ width:'100%', padding:'11px 14px', fontSize:13, color:T.dark, background:T.white, border:`1.5px solid ${T.nude}`, borderRadius:T.r10, outline:'none', fontFamily:T.fontSans, boxSizing:'border-box', marginBottom:10 }}/>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(130px,1fr))', gap:8, marginBottom:10 }}>
                {([
                  ['none','Sem adiantamento'],['fixed','Valor fixo'],['percent','Percentual'],['full','Integral antecipado'],
                ] as const).map(([id,label]) => (
                  <button key={id} type="button" onClick={()=>setPolicyForm(f=>({...f, type:id}))}
                    style={{ padding:'9px 8px', borderRadius:T.r10, border:`2px solid ${policyForm.type===id?T.sage:T.nude}`, background:policyForm.type===id?T.sageG:T.white, color:policyForm.type===id?T.sage:T.muted, fontSize:12, fontWeight:600, cursor:'pointer', fontFamily:T.fontSans }}>
                    {label}
                  </button>
                ))}
              </div>
              {policyForm.type === 'fixed' && (
                <input value={policyForm.fixed_value} onChange={e=>setPolicyForm(f=>({...f, fixed_value:e.target.value}))} placeholder="Valor fixo (R$) — ex: 100,00"
                  style={{ width:'100%', maxWidth:240, padding:'11px 14px', fontSize:13, color:T.dark, background:T.white, border:`1.5px solid ${T.nude}`, borderRadius:T.r10, outline:'none', fontFamily:T.fontSans, boxSizing:'border-box', marginBottom:10 }}/>
              )}
              {policyForm.type === 'percent' && (
                <input value={policyForm.percent} onChange={e=>setPolicyForm(f=>({...f, percent:e.target.value}))} placeholder="Percentual (%) — ex: 50"
                  style={{ width:'100%', maxWidth:240, padding:'11px 14px', fontSize:13, color:T.dark, background:T.white, border:`1.5px solid ${T.nude}`, borderRadius:T.r10, outline:'none', fontFamily:T.fontSans, boxSizing:'border-box', marginBottom:10 }}/>
              )}
              {policyError && <p style={{ fontSize:12, color:T.red, margin:'0 0 10px', fontWeight:500 }}>{policyError}</p>}
              <div style={{ display:'flex', gap:8 }}>
                <button type="button" onClick={savePolicy} disabled={savingPolicy} style={{ flex:1, padding:'11px', fontSize:13, fontWeight:700, color:T.cream, background:T.dark, border:'none', borderRadius:T.r10, cursor:'pointer', fontFamily:T.fontSans }}>
                  {savingPolicy ? 'Salvando...' : policyForm.id ? 'Salvar alterações' : '+ Adicionar política'}
                </button>
                {policyForm.id && (
                  <button type="button" onClick={resetPolicyForm} style={{ padding:'11px 16px', fontSize:13, fontWeight:600, color:T.muted, background:T.white, border:`1px solid ${T.nude}`, borderRadius:T.r10, cursor:'pointer', fontFamily:T.fontSans }}>Cancelar</button>
                )}
              </div>
            </div>

            <div style={{ marginBottom:4 }}>
              <label style={{ display:'block', fontSize:13, fontWeight:700, color:T.dark, marginBottom:8 }}>Chave Pix <span style={{ fontSize:11, color:T.muted, fontWeight:400 }}>(para gerar Copia e Cola e QR Code nas cobranças)</span></label>
              <input value={pixKey} onChange={e=>setPixKey(e.target.value)} placeholder="CPF, CNPJ, e-mail, telefone ou chave aleatória"
                style={{ width:'100%', padding:'12px 16px', fontSize:14, color:T.dark, background:T.off, border:`2px solid ${T.nude}`, borderRadius:T.r12, outline:'none', fontFamily:T.fontSans, boxSizing:'border-box', marginBottom:12 }}/>
              <button type="button" onClick={savePixKey} disabled={savingPix} style={{ width:'100%', padding:'14px', fontSize:15, fontWeight:700, color:T.cream, background:savedPix?T.sage:T.dark, border:'none', borderRadius:T.r14, cursor:'pointer', fontFamily:T.fontSans, transition:'background 0.2s' }}>
                {savedPix ? '✓ Chave Pix salva!' : savingPix ? 'Salvando...' : 'Salvar chave Pix'}
              </button>
            </div>
          </>
        )}
      </div>

      {/* ── CONTAS E INTEGRAÇÕES DE PAGAMENTO ── */}
      <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24, marginBottom:20 }}>
        <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:4 }}>
          <span style={{ fontSize:20 }}>🏦</span>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:19, color:T.dark, margin:0 }}>Contas e Integrações de Pagamento</h2>
        </div>
        <p style={{ fontSize:13, color:T.muted, margin:'0 0 18px' }}>
          Conecte sua própria conta para receber pagamentos de cobranças diretamente. O dinheiro vai direto para você — o Organiza+ nunca retém valores.
        </p>

        {paymentAccounts.map(acc => (
          <div key={acc.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'12px 14px', borderRadius:T.r12, border:`1.5px solid ${T.sageP}`, background:T.sageG, marginBottom:10 }}>
            <div>
              <p style={{ fontSize:13, fontWeight:700, color:T.dark, margin:0 }}>
                {acc.provider === 'mercadopago' ? 'Mercado Pago' : acc.provider} <span style={{ color:T.sage }}>· {acc.status === 'active' ? 'conectado' : acc.status}</span>
              </p>
              <p style={{ fontSize:11, color:T.muted, margin:'2px 0 0' }}>Pix via Mercado Pago habilitado nas cobranças.</p>
            </div>
            <button type="button" onClick={()=>disconnectProvider(acc.id)} style={{ padding:'7px 12px', fontSize:12, fontWeight:600, color:T.red, background:T.white, border:`1px solid ${T.nude}`, borderRadius:T.r10, cursor:'pointer', fontFamily:T.fontSans }}>Desconectar</button>
          </div>
        ))}

        <div style={{ marginBottom:18 }}>
          <label style={{ display:'block', fontSize:13, fontWeight:700, color:T.dark, marginBottom:6 }}>Mercado Pago — Access Token</label>
          <p style={{ fontSize:11, color:T.muted, margin:'0 0 8px' }}>Gere em sua conta Mercado Pago → Suas integrações → Credenciais de produção. Habilita cobrança via Pix com confirmação automática.</p>
          <div style={{ display:'flex', gap:8 }}>
            <input value={mpToken} onChange={e=>setMpToken(e.target.value)} type="password" placeholder="APP_USR-..."
              style={{ flex:1, padding:'11px 14px', fontSize:13, color:T.dark, background:T.off, border:`2px solid ${T.nude}`, borderRadius:T.r12, outline:'none', fontFamily:T.fontSans, boxSizing:'border-box' }}/>
            <button type="button" onClick={connectMercadoPago} disabled={savingMp} style={{ padding:'0 18px', fontSize:13, fontWeight:700, color:T.cream, background:T.dark, border:'none', borderRadius:T.r12, cursor:'pointer', fontFamily:T.fontSans, whiteSpace:'nowrap' }}>
              {savingMp ? 'Conectando...' : 'Conectar'}
            </button>
          </div>
          {mpError && <p style={{ fontSize:12, color:T.red, margin:'6px 0 0' }}>{mpError}</p>}
        </div>
      </div>

      {/* ── GALERIA E VÍDEO ── */}
      <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24, marginBottom:20 }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:4, flexWrap:'wrap', gap:10 }}>
          <div style={{ display:'flex', alignItems:'center', gap:10 }}>
            <span style={{ fontSize:20 }}>🖼️</span>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:19, color:T.dark, margin:0 }}>Galeria de Fotos e Vídeo</h2>
          </div>
          <span style={{ background:T.sageG, color:T.sage, border:`1px solid ${T.sageP}`, fontSize:11, fontWeight:700, padding:'4px 10px', borderRadius:T.r100 }}>💎 Premium</span>
        </div>
        <p style={{ fontSize:13, color:T.muted, margin:'0 0 20px' }}>
          Mostre fotos do seu espaço e um vídeo de apresentação na sua página pública.
        </p>

        {profile?.plan !== 'premium' ? (
          <div style={{ background:T.off, border:`1px dashed ${T.nude}`, borderRadius:T.r16, padding:'24px 20px', textAlign:'center' }}>
            <p style={{ fontSize:14, color:T.dark, fontWeight:600, margin:'0 0 6px' }}>Recurso exclusivo do plano Premium</p>
            <p style={{ fontSize:13, color:T.muted, margin:'0 0 16px' }}>Faça upgrade para adicionar fotos da galeria e um vídeo de apresentação na sua página.</p>
            <Link href="/planos" style={{ display:'inline-block', padding:'10px 20px', fontSize:13, fontWeight:700, color:T.cream, background:T.dark, borderRadius:T.r12, textDecoration:'none' }}>
              Ver planos
            </Link>
          </div>
        ) : (
          <>
            {mediaError && (
              <div style={{ marginBottom:16, padding:'10px 14px', background:T.redL, border:`1px solid rgba(220,38,38,0.2)`, borderRadius:T.r10, fontSize:13, color:T.red, fontWeight:600 }}>
                {mediaError}
              </div>
            )}

            {/* Gallery */}
            <p style={{ fontSize:13, fontWeight:600, color:T.dark, margin:'0 0 10px' }}>Fotos ({galleryUrls.length}/{MAX_GALLERY_PHOTOS})</p>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(100px,1fr))', gap:10, marginBottom:14 }}>
              {galleryUrls.map(url => (
                <div key={url} style={{ position:'relative', aspectRatio:'1', borderRadius:T.r12, overflow:'hidden', border:`1px solid ${T.nude}` }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt="" style={{ width:'100%', height:'100%', objectFit:'cover', display:'block' }}/>
                  <button onClick={()=>removeGalleryPhoto(url)} aria-label="Remover foto"
                    style={{ position:'absolute', top:6, right:6, width:24, height:24, borderRadius:'50%', border:'none', background:'rgba(0,0,0,0.6)', color:'#fff', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
                    <X size={14}/>
                  </button>
                </div>
              ))}
              {galleryUrls.length < MAX_GALLERY_PHOTOS && (
                <label style={{ aspectRatio:'1', borderRadius:T.r12, border:`2px dashed ${T.nude}`, display:'flex', alignItems:'center', justifyContent:'center', cursor:uploadingGallery?'wait':'pointer', color:T.muted, fontSize:12, textAlign:'center', padding:8 }}>
                  {uploadingGallery ? 'Enviando...' : '+ Adicionar foto'}
                  <input type="file" accept="image/jpeg,image/png,image/webp" style={{ display:'none' }} disabled={uploadingGallery}
                    onChange={e => { const f = e.target.files?.[0]; if (f) onGalleryFile(f); e.target.value='' }}/>
                </label>
              )}
            </div>
            <p style={{ fontSize:11, color:T.muted, margin:'0 0 20px' }}>JPEG, PNG ou WebP, até 5MB por foto. Use fotos quadradas (1:1) para não cortar partes importantes da imagem.</p>

            {/* Video */}
            <p style={{ fontSize:13, fontWeight:600, color:T.dark, margin:'0 0 10px' }}>Vídeo de apresentação</p>
            <p style={{ fontSize:12, color:T.muted, margin:'0 0 12px', background:T.off, border:`1px solid ${T.nude}`, borderRadius:T.r10, padding:'10px 12px' }}>
              📹 Grave na <strong>vertical</strong>, proporção <strong>9:16</strong> (igual Stories/Reels). Ele toca em loop, sem som, como um GIF na sua página pública — então não precisa de áudio nem de narração.
            </p>
            {introVideoUrl ? (
              <div style={{ position:'relative', maxWidth:180 }}>
                <video src={introVideoUrl} autoPlay muted loop playsInline style={{ width:'100%', aspectRatio:'9/16', objectFit:'cover', borderRadius:T.r12, border:`1px solid ${T.nude}`, display:'block' }}/>
                <button onClick={removeVideo} style={{ marginTop:10, padding:'8px 16px', fontSize:12, fontWeight:600, color:T.red, background:T.redL, border:'none', borderRadius:T.r10, cursor:'pointer' }}>
                  Remover vídeo
                </button>
              </div>
            ) : (
              <label style={{ display:'inline-block', padding:'10px 18px', fontSize:13, fontWeight:600, color:T.dark, background:T.off, border:`2px dashed ${T.nude}`, borderRadius:T.r12, cursor:uploadingVideo?'wait':'pointer' }}>
                {uploadingVideo ? 'Enviando...' : '+ Adicionar vídeo'}
                <input type="file" accept="video/mp4,video/webm" style={{ display:'none' }} disabled={uploadingVideo}
                  onChange={e => { const f = e.target.files?.[0]; if (f) onVideoFile(f); e.target.value='' }}/>
              </label>
            )}
            <p style={{ fontSize:11, color:T.muted, margin:'10px 0 0' }}>MP4 ou WebM, até 20MB.</p>
          </>
        )}
      </div>

      {/* ── DEPOIMENTOS ── */}
      <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24, marginBottom:20 }}>
        <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:4 }}>
          <span style={{ fontSize:20 }}>💬</span>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:19, color:T.dark, margin:0 }}>Depoimentos</h2>
        </div>
        <p style={{ fontSize:13, color:T.muted, margin:'0 0 20px' }}>
          Avaliações de pacientes/clientes aparecem na sua página pública. Se não houver nenhum, a seção fica oculta.
        </p>

        {testimonials.length > 0 && (
          <div style={{ display:'flex', flexDirection:'column', gap:10, marginBottom:18 }}>
            {testimonials.map((t,i) => (
              <div key={i} style={{ position:'relative', background:T.off, border:`1px solid ${T.nude}`, borderRadius:T.r12, padding:'14px 16px' }}>
                <button onClick={()=>removeTestimonial(i)} aria-label="Remover depoimento"
                  style={{ position:'absolute', top:10, right:10, width:22, height:22, borderRadius:'50%', border:'none', background:'rgba(0,0,0,0.08)', color:T.muted, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
                  <X size={12}/>
                </button>
                <p style={{ fontSize:13, color:T.dark, margin:'0 0 6px', paddingRight:24, fontStyle:'italic' }}>&ldquo;{t.text}&rdquo;</p>
                <p style={{ fontSize:12, color:T.muted, margin:0, fontWeight:700 }}>— {t.name}</p>
              </div>
            ))}
          </div>
        )}

        {testimonials.length < MAX_TESTIMONIALS ? (
          <div style={{ background:T.off, border:`1px dashed ${T.nude}`, borderRadius:T.r14, padding:16 }}>
            <input value={newTesti.name} onChange={e=>setNewTesti(v=>({...v,name:e.target.value}))}
              placeholder="Nome de quem avaliou" style={{ ...inputStyle, marginBottom:10 }}
              onFocus={e=>e.currentTarget.style.borderColor=T.sage} onBlur={e=>e.currentTarget.style.borderColor=T.nude}/>
            <textarea rows={2} value={newTesti.text} onChange={e=>setNewTesti(v=>({...v,text:e.target.value}))}
              placeholder="O que essa pessoa disse sobre o atendimento" style={{ ...inputStyle, resize:'vertical', marginBottom:10 }}
              onFocus={e=>e.currentTarget.style.borderColor=T.sage} onBlur={e=>e.currentTarget.style.borderColor=T.nude}/>
            <button onClick={addTestimonial} disabled={savingTesti || !newTesti.name.trim() || !newTesti.text.trim()}
              style={{ padding:'10px 18px', fontSize:13, fontWeight:700, color:T.cream, background:T.dark, border:'none', borderRadius:T.r12, cursor:'pointer', opacity:(savingTesti||!newTesti.name.trim()||!newTesti.text.trim())?0.5:1 }}>
              {savingTesti ? 'Salvando...' : '+ Adicionar depoimento'}
            </button>
          </div>
        ) : (
          <p style={{ fontSize:12, color:T.muted, margin:0 }}>Limite de {MAX_TESTIMONIALS} depoimentos atingido.</p>
        )}
      </div>

      {/* ── WHATSAPP ── */}
      <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24, marginBottom:20 }}>
        <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:4 }}>
          <span style={{ fontSize:20 }}>💬</span>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:19, color:T.dark, margin:0 }}>WhatsApp</h2>
        </div>
        <p style={{ fontSize:13, color:T.muted, margin:'0 0 20px' }}>
          O número de WhatsApp cadastrado no seu perfil é usado para abrir conversas com seus pacientes. Nenhuma configuração adicional é necessária.
        </p>

        {profile?.whatsapp ? (
          <div style={{ background:T.sageG, border:`1px solid ${T.sageP}`, borderRadius:T.r12, padding:'12px 16px', marginBottom:20, display:'flex', alignItems:'center', gap:10 }}>
            <span style={{ fontSize:16 }}>✅</span>
            <div>
              <p style={{ fontSize:13, fontWeight:600, color:T.sage, margin:0 }}>Número cadastrado</p>
              <p style={{ fontSize:13, color:T.mid, margin:0 }}>{profile.whatsapp}</p>
            </div>
          </div>
        ) : (
          <div style={{ background:T.amberL, border:`1px solid rgba(217,119,6,0.2)`, borderRadius:T.r12, padding:'12px 16px', marginBottom:20 }}>
            <p style={{ fontSize:13, color:T.amber, margin:0 }}>⚠️ Cadastre seu número de WhatsApp no formulário acima para habilitar os botões de WhatsApp.</p>
          </div>
        )}

        <p style={{ fontSize:13, fontWeight:600, color:T.dark, margin:'0 0 12px' }}>Envio de WhatsApp</p>
        <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
          {([
            { key:'confirm',    label:'Abrir automaticamente o WhatsApp ao confirmar um agendamento' },
            { key:'cancel',     label:'Abrir automaticamente o WhatsApp ao cancelar um agendamento' },
            { key:'reschedule', label:'Abrir automaticamente o WhatsApp ao reagendar um agendamento' },
          ] as { key: keyof typeof waAutoPrefs, label: string }[]).map(({ key, label }) => (
            <label key={key} style={{ display:'flex', alignItems:'center', gap:10, cursor:'pointer' }}>
              <input type="checkbox" checked={waAutoPrefs[key]}
                onChange={e => saveWaPrefs({ ...waAutoPrefs, [key]: e.target.checked })}
                style={{ width:16, height:16, accentColor:T.sage, cursor:'pointer' }}/>
              <span style={{ fontSize:13, color:T.dark }}>{label}</span>
            </label>
          ))}
        </div>
        <p style={{ fontSize:12, color:T.muted, margin:'14px 0 0' }}>
          Quando marcado, ao realizar a ação o WhatsApp abre com a mensagem já preenchida para envio manual.
        </p>
      </div>

      {profile && (
        <div style={{ marginTop:4, background:T.sageG, border:`1px solid ${T.sageP}`, borderRadius:T.r16, padding:'16px 20px', display:'flex', alignItems:'center', justifyContent:'space-between' }}>
          <div>
            <p style={{ fontWeight:600, color:T.sage, fontSize:14, margin:0 }}>Sua página pública</p>
            <p style={{ fontSize:12, color:T.mid, margin:0 }}>organizaplusapp.com.br/p/{profile.slug}</p>
          </div>
          <Link href={`/p/${profile.slug}`} target="_blank" style={{ display:'flex', alignItems:'center', gap:5, color:T.sage, fontSize:13, fontWeight:600, textDecoration:'none' }}>
            Ver <ExternalLink size={13}/>
          </Link>
        </div>
      )}
    </div>
  )
}

function InputF({ value, onChange, placeholder, maxLen }: { value:string, onChange:(v:string)=>void, placeholder?:string, maxLen?:number }) {
  const [f,setF] = useState(false)
  return <input value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} maxLength={maxLen}
    style={{ width:'100%', padding:'12px 16px', fontSize:14, color:T.dark, background:T.off, border:`2px solid ${f?T.sage:T.nude}`, borderRadius:T.r12, outline:'none', fontFamily:T.fontSans, transition:'border-color 0.2s' }}
    onFocus={()=>setF(true)} onBlur={()=>setF(false)}/>
}

function PixCharge({ pixKey, merchantName, amount }: { pixKey:string, merchantName:string, amount:number }) {
  const [qr, setQr] = useState('')
  const [copied, setCopied] = useState(false)
  const payload = buildPixPayload({ pixKey, merchantName, amount })

  useEffect(() => {
    let active = true
    import('qrcode').then((mod: any) => (mod.default ?? mod).toDataURL(payload, { width: 160, margin: 1 }))
      .then(url => { if (active) setQr(url) }).catch(()=>{})
    return () => { active = false }
  }, [payload])

  return (
    <div style={{ display:'flex', gap:12, alignItems:'center', flexWrap:'wrap' }}>
      {qr && <img src={qr} alt="QR Code Pix" style={{ width:84, height:84, borderRadius:T.r10, border:`1px solid ${T.nude}` }}/>}
      <div style={{ flex:1, minWidth:160 }}>
        <p style={{ fontSize:10, fontWeight:700, color:T.muted, margin:'0 0 4px', textTransform:'uppercase' }}>Pix Copia e Cola</p>
        <div style={{ display:'flex', gap:6 }}>
          <input readOnly value={payload} style={{ flex:1, fontSize:10, padding:'6px 8px', borderRadius:T.r8, border:`1px solid ${T.nude}`, color:T.muted, fontFamily:'monospace', background:T.white }}/>
          <button type="button" onClick={()=>{navigator.clipboard.writeText(payload).then(()=>{setCopied(true);setTimeout(()=>setCopied(false),1500)})}}
            style={{ padding:'6px 10px', borderRadius:T.r8, border:'none', background:T.sage, color:T.cream, fontSize:11, fontWeight:700, cursor:'pointer', fontFamily:T.fontSans, whiteSpace:'nowrap' }}>
            {copied ? '✓' : 'Copiar'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function Dashboard() {
  return <Suspense fallback={<div style={{ minHeight:'100vh', background:T.off }}/>}><DashboardContent/></Suspense>
}

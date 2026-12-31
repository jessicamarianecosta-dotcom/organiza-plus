'use client'
import { useEffect, useState, useCallback } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { supabase, getUserSafe, Patient, Appointment, FinancialTransaction, PatientDocument, Journey, ClinicalRecord, PrivateNote, Profile, AnthropometricEvaluation, BioimpedanceRecord, MealPlan, JourneyEntry, ParqResponse, PhysicalEvaluation, WorkoutPlan, WorkoutSessionLog, WorkoutSessionLogItem, FunctionalEvaluation, FunctionalTest, PainMapEntry, TreatmentPlan, TreatmentPlanStep, SpeechEvaluation, SpeechGoal, SpeechGoalUpdate, PerformanceLog, OccupationalEvaluation, SkillMatrixEntry, AdlRecord, SensoryProcessingRecord, OccupationalAdaptation, MedicalAnamnesisTemplate, MedicalAnamnesisResponse, MedicalConsultation, VitalSigns, MedicalCondition, Medication, PatientAllergy, Prescription, PrescriptionItem, MedicalExam, MedicalDocument, Referral, DentalProcedure, DentalToothRecord, DentalTreatmentPlan, DentalTreatmentItem, DentalBudget, DentalBudgetItem, DentalConsultation, DentalImage, VetTutor, VetAnimal, VetAnimalSex, VetProcedure, VetProcedureType, VetConsultation, VetClinicalEvaluation, VetPreventiveCare, VetPreventiveCategory } from '@/lib/supabase'
import { T, GlobalStyles, Btn, Input, Select, Alert, Badge } from '@/lib/ds'
import { panelForProfession, isNutrologist, isNursing } from '@/lib/panels'
import { useDiscreteMode, maskName } from '@/lib/discreteMode'
import { DOC_TEMPLATES, DOC_TEMPLATES_ODONTO, DocTemplateId, buildDocument, buildPrescriptionDocument, buildBudgetDocument } from '@/lib/documentTemplates'
import { ACTIVITY_DEFS, JourneyActivityKey } from '@/lib/journeyTemplates'
import { BodyMap, BODY_REGION_LABELS, BodyRegionKey } from '@/lib/BodyMap'
import FisioManualPanel from '@/lib/FisioManualPanel'
import IntegrativePanel from '@/lib/IntegrativePanel'
import DentalChart from '@/lib/DentalOdontogram'
import VetEvolutionChart from '@/lib/VetEvolutionChart'
import { Denticao, FACE_OPTIONS, SUGGESTED_CONDITIONS, ToothRecordStatus, STATUS_LABELS } from '@/lib/dentalChart'
import { ArrowLeft, Calendar, Wallet, FileText, Sparkles, Upload, Trash2, ClipboardList, Lock, Phone, Copy, Printer, X, Ruler, Activity, Utensils, BookOpen, Plus, Dumbbell, ListChecks, TrendingUp, HeartPulse, MapPin, MessageCircle, Target, Pill, Stethoscope, AlertTriangle, Send } from 'lucide-react'

// PAR-Q (Questionário de Prontidão para Atividade Física) — perguntas de
// triagem em linguagem própria, não o texto oficial de terceiros. Serve
// apenas para sinalizar a necessidade de avaliação/encaminhamento — a
// aplicação nunca interpreta as respostas como diagnóstico médico ou
// liberação clínica.
const PARQ_QUESTIONS: { key: string; question: string }[] = [
  { key: 'coracao', question: 'Algum médico já disse que você tem um problema de coração e recomendou atividade física apenas com supervisão médica?' },
  { key: 'dor_peito_esforco', question: 'Você sente dor no peito quando pratica atividade física?' },
  { key: 'dor_peito_repouso', question: 'No último mês, sentiu dor no peito mesmo em repouso?' },
  { key: 'tontura_equilibrio', question: 'Você já perdeu o equilíbrio por tontura, ou já perdeu a consciência?' },
  { key: 'problema_osseo', question: 'Tem algum problema ósseo ou articular que pode piorar com a atividade física proposta?' },
  { key: 'medicamento', question: 'Toma atualmente algum medicamento para pressão arterial ou para o coração?' },
  { key: 'outro_motivo', question: 'Conhece algum outro motivo pelo qual não deveria praticar atividade física sem orientação médica prévia?' },
]

const DOC_TYPE_LABELS: Record<string,string> = {
  documento: 'Documento', encaminhamento: 'Encaminhamento', relatorio: 'Relatório',
  consentimento: 'Consentimento', contrato: 'Contrato', exame: 'Exame',
  atestado: 'Atestado', receita: 'Receita',
  foto_clinica: 'Foto clínica', comprovante_vacinacao: 'Comprovante de vacinação',
}
const FOLLOW_UP_LABELS: Record<string,{label:string,color:'green'|'amber'|'red'}> = {
  active: { label:'Em acompanhamento', color:'green' },
  paused: { label:'Pausado', color:'amber' },
  ended:  { label:'Encerrado', color:'red' },
}
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'

export default function PatientDetail() {
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const [loading, setLoading] = useState(true)
  const [patient, setPatient] = useState<Patient | null>(null)
  const [appts, setAppts] = useState<Appointment[]>([])
  const [txs, setTxs] = useState<FinancialTransaction[]>([])
  const [docs, setDocs] = useState<PatientDocument[]>([])
  const [journey, setJourney] = useState<Journey | null>(null)
  const [planPremium, setPlanPremium] = useState(false)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [docTemplateId, setDocTemplateId] = useState<DocTemplateId | null>(null)
  const [docTemplateText, setDocTemplateText] = useState('')
  const [docCopied, setDocCopied] = useState(false)
  const [isPsych, setIsPsych] = useState(false)
  const [isNutri, setIsNutri] = useState(false)
  const [isNutrolog, setIsNutrolog] = useState(false)
  const [isPersonal, setIsPersonal] = useState(false)
  const [isFisio, setIsFisio] = useState(false)
  const [isFono, setIsFono] = useState(false)
  const [isTO, setIsTO] = useState(false)
  const [isMed, setIsMed] = useState(false)
  // Enfermagem usa o painel de Medicina sem prescrição nem atestado médico.
  const [isNurse, setIsNurse] = useState(false)
  const [isOdonto, setIsOdonto] = useState(false)
  const [isVet, setIsVet] = useState(false)
  const [isInteg, setIsInteg] = useState(false)
  const [discreet] = useDiscreteMode()
  const [notes, setNotes] = useState('')
  const [savingNotes, setSavingNotes] = useState(false)
  const [creatingJourney, setCreatingJourney] = useState(false)
  const [journeyErr, setJourneyErr] = useState('')
  const [uploading, setUploading] = useState(false)
  const [docType, setDocType] = useState('documento')

  // Prontuário clínico (documentação profissional do acompanhamento).
  const [records, setRecords] = useState<ClinicalRecord[]>([])
  const [newRecord, setNewRecord] = useState({ themes_worked:'', evolution:'', objectives:'', clinical_notes:'', agreements:'' })
  const [savingRecord, setSavingRecord] = useState(false)
  const [showRecordForm, setShowRecordForm] = useState(false)

  // Anotações privativas — estritamente separadas do prontuário acima.
  const [privNotes, setPrivNotes] = useState<PrivateNote[]>([])
  const [newPrivNote, setNewPrivNote] = useState('')
  const [savingPrivNote, setSavingPrivNote] = useState(false)

  // Campos administrativos adicionais (emergência, objetivos, situação).
  const [emName, setEmName] = useState('')
  const [emPhone, setEmPhone] = useState('')
  const [goals, setGoals] = useState('')
  const [followUp, setFollowUp] = useState<'active'|'paused'|'ended'>('active')
  const [cpf, setCpf] = useState('')
  const [savingCpf, setSavingCpf] = useState(false)
  const [savingExtra, setSavingExtra] = useState(false)

  // Painel de Nutrição/Nutrologia — anamnese nutricional.
  const [nutriForm, setNutriForm] = useState({
    health_history:'', nutrition_history:'', food_habits:'', routine_notes:'',
    food_restrictions:'', allergies_intolerances:'', food_preferences:'',
    medications_supplements:'', nutrition_objectives:'',
  })
  const [savingNutri, setSavingNutri] = useState(false)

  // Avaliação antropométrica.
  const [evaluations, setEvaluations] = useState<AnthropometricEvaluation[]>([])
  const [showEvalForm, setShowEvalForm] = useState(false)
  const [newEval, setNewEval] = useState({ weight_kg:'', height_cm:'', waist_cm:'', hip_cm:'', body_fat_pct:'', muscle_mass_kg:'', notes:'' })
  const [savingEval, setSavingEval] = useState(false)

  // Bioimpedância.
  const [bioRecords, setBioRecords] = useState<BioimpedanceRecord[]>([])
  const [showBioForm, setShowBioForm] = useState(false)
  const [newBio, setNewBio] = useState({ weight_kg:'', body_fat_pct:'', muscle_mass_kg:'', body_water_pct:'', visceral_fat:'', basal_metabolism_kcal:'', equipment_name:'', notes:'' })
  const [savingBio, setSavingBio] = useState(false)
  const [bioReportFile, setBioReportFile] = useState<File | null>(null)

  // Planos alimentares.
  const [mealPlans, setMealPlans] = useState<MealPlan[]>([])
  const [creatingPlan, setCreatingPlan] = useState(false)

  // Diário alimentar — leitura agregada dos registros que o próprio
  // paciente envia pela Jornada (journey_entries), sem duplicar estrutura.
  const [diaryEntries, setDiaryEntries] = useState<JourneyEntry[]>([])

  // Painel de Personal Trainer/Educação Física — anamnese de atividade física.
  const [personalForm, setPersonalForm] = useState({
    training_objectives:'', training_history:'', training_experience:'', training_restrictions:'',
  })
  const [savingPersonal, setSavingPersonal] = useState(false)

  // PAR-Q.
  const [parqResponses, setParqResponses] = useState<ParqResponse[]>([])
  const [showParqForm, setShowParqForm] = useState(false)
  const [parqAnswers, setParqAnswers] = useState<Record<string, boolean>>({})
  const [parqObservations, setParqObservations] = useState('')
  const [savingParq, setSavingParq] = useState(false)

  // Avaliação física.
  const [physicalEvals, setPhysicalEvals] = useState<PhysicalEvaluation[]>([])
  const [showPhysEvalForm, setShowPhysEvalForm] = useState(false)
  const [newPhysEval, setNewPhysEval] = useState({ weight_kg:'', height_cm:'', waist_cm:'', hip_cm:'', body_fat_pct:'', muscle_mass_kg:'', notes:'' })
  const [savingPhysEval, setSavingPhysEval] = useState(false)

  // Treinos.
  const [workoutPlans, setWorkoutPlans] = useState<WorkoutPlan[]>([])
  const [creatingWorkoutPlan, setCreatingWorkoutPlan] = useState(false)

  // Progressão/cargas — leitura agregada dos treinos registrados pelo
  // próprio aluno via Jornada (workout_session_logs/_items).
  const [sessionLogs, setSessionLogs] = useState<(WorkoutSessionLog & { workout_session_log_items: WorkoutSessionLogItem[] })[]>([])

  // Painel de Fisioterapia — anamnese fisioterapêutica.
  const [fisioForm, setFisioForm] = useState({
    physio_main_complaint:'', physio_clinical_history:'', physio_injury_history:'',
    physio_surgery_history:'', physio_reported_conditions:'', physio_medications:'',
    physio_functional_limitations:'', physio_habitual_activities:'', physio_treatment_objectives:'',
  })
  const [savingFisio, setSavingFisio] = useState(false)

  // Avaliação funcional.
  const [functionalEvals, setFunctionalEvals] = useState<FunctionalEvaluation[]>([])
  const [showFunctionalEvalForm, setShowFunctionalEvalForm] = useState(false)
  const [newFunctionalEval, setNewFunctionalEval] = useState({
    postural_assessment:'', mobility:'', muscle_strength:'', flexibility:'',
    balance:'', coordination:'', gait:'', limitations:'', clinical_notes:'',
  })
  const [savingFunctionalEval, setSavingFunctionalEval] = useState(false)

  // Testes de amplitude de movimento e força.
  const [functionalTests, setFunctionalTests] = useState<FunctionalTest[]>([])
  const [showFunctionalTestForm, setShowFunctionalTestForm] = useState(false)
  const [newFunctionalTest, setNewFunctionalTest] = useState({
    test_type: 'amplitude' as FunctionalTest['test_type'], joint_or_region: '', movement_or_test_name: '',
    side: '', numeric_value: '', unit: '', scale_used: '', result: '', notes: '',
  })
  const [savingFunctionalTest, setSavingFunctionalTest] = useState(false)

  // Mapa corporal / escala de dor.
  const [painMapEntries, setPainMapEntries] = useState<PainMapEntry[]>([])
  const [painFormTarget, setPainFormTarget] = useState<{ view: 'anterior'|'posterior', region: BodyRegionKey } | null>(null)
  const [newPainEntry, setNewPainEntry] = useState({ side:'', symptom_type:'dor', intensity:'5', duration:'', notes:'' })
  const [savingPainEntry, setSavingPainEntry] = useState(false)

  // Plano terapêutico.
  const [treatmentPlans, setTreatmentPlans] = useState<(TreatmentPlan & { treatment_plan_steps: TreatmentPlanStep[] })[]>([])
  const [showTreatmentPlanForm, setShowTreatmentPlanForm] = useState(false)
  const [newTreatmentPlan, setNewTreatmentPlan] = useState({ title:'', objectives:'', goals:'', frequency:'', estimated_duration:'', guidelines:'' })
  const [savingTreatmentPlan, setSavingTreatmentPlan] = useState(false)
  const [newStepByPlan, setNewStepByPlan] = useState<Record<string, string>>({})

  // Registros genéricos da Jornada (desconfortos/tarefas/fotos) — leitura
  // agregada, filtrável por tipo e período.
  const [fisioJourneyEntries, setFisioJourneyEntries] = useState<JourneyEntry[]>([])
  const [fisioEntryTypeFilter, setFisioEntryTypeFilter] = useState('')
  const [fisioEntryDaysFilter, setFisioEntryDaysFilter] = useState('90')

  // Painel de Fonoaudiologia — anamnese fonoaudiológica + dados do responsável.
  const [fonoForm, setFonoForm] = useState({
    guardian_name:'', guardian_phone:'', guardian_relationship:'',
    fono_main_complaint:'', fono_development_history:'', fono_speech_language_history:'',
    fono_communication_notes:'', fono_school_history:'', fono_anamnesis_notes:'',
  })
  const [savingFono, setSavingFono] = useState(false)

  // Avaliação fonoaudiológica.
  const [speechEvals, setSpeechEvals] = useState<SpeechEvaluation[]>([])
  const [showSpeechEvalForm, setShowSpeechEvalForm] = useState(false)
  const [newSpeechEval, setNewSpeechEval] = useState({
    instruments_used:'', receptive_language:'', expressive_language:'', articulation:'',
    phonology:'', fluency:'', voice:'', communication:'', orofacial_motricity:'',
    orofacial_functions:'', hearing_aspects:'', feeding_swallowing:'', clinical_notes:'',
  })
  const [savingSpeechEval, setSavingSpeechEval] = useState(false)

  // Metas por habilidade.
  const [speechGoals, setSpeechGoals] = useState<(SpeechGoal & { speech_goal_updates: SpeechGoalUpdate[] })[]>([])
  const [showSpeechGoalForm, setShowSpeechGoalForm] = useState(false)
  const [newSpeechGoal, setNewSpeechGoal] = useState({ skill_area:'', description:'', objective:'', deadline:'', tracking_criterion:'' })
  const [savingSpeechGoal, setSavingSpeechGoal] = useState(false)
  const [newUpdateByGoal, setNewUpdateByGoal] = useState<Record<string, { performance_level: string; note: string }>>({})

  // Registro de acertos e erros.
  const [performanceLogs, setPerformanceLogs] = useState<PerformanceLog[]>([])
  const [showPerformanceLogForm, setShowPerformanceLogForm] = useState(false)
  const [newPerformanceLog, setNewPerformanceLog] = useState({
    activity:'', skill_area:'', attempts:'', correct_count:'', incorrect_count:'',
    independent_responses:'', assisted_responses:'', support_level:'', notes:'',
  })
  const [savingPerformanceLog, setSavingPerformanceLog] = useState(false)

  // Progressão via Jornada — leitura agregada, mesmo padrão de Fisioterapia.
  const [fonoJourneyEntries, setFonoJourneyEntries] = useState<JourneyEntry[]>([])
  const [fonoEntryTypeFilter, setFonoEntryTypeFilter] = useState('')
  const [fonoEntryDaysFilter, setFonoEntryDaysFilter] = useState('90')

  // Painel de Terapia Ocupacional — anamnese ocupacional + dados do responsável.
  const [occupationalForm, setOccupationalForm] = useState({
    guardian_name:'', guardian_phone:'', guardian_relationship:'',
    occupational_development_history:'', occupational_family_context:'', occupational_school_work_context:'',
    occupational_functional_complaints:'', occupational_daily_activities_notes:'', occupational_skills_notes:'',
    occupational_interests:'', occupational_environmental_barriers:'', occupational_anamnesis_notes:'',
  })
  const [savingOccupational, setSavingOccupational] = useState(false)

  // Avaliação funcional (desempenho ocupacional).
  const [occupationalEvals, setOccupationalEvals] = useState<OccupationalEvaluation[]>([])
  const [showOccupationalEvalForm, setShowOccupationalEvalForm] = useState(false)
  const [newOccupationalEval, setNewOccupationalEval] = useState({
    self_care:'', feeding:'', dressing:'', hygiene:'', bathing:'', toilet_use:'', functional_mobility:'',
    routine_organization:'', social_participation:'', school_activities:'', work_activities:'', leisure:'',
    task_independence:'', assistance_level_notes:'', difficulties:'', capabilities:'', clinical_notes:'',
  })
  const [savingOccupationalEval, setSavingOccupationalEval] = useState(false)

  // Matriz de habilidades.
  const [skillMatrixEntries, setSkillMatrixEntries] = useState<SkillMatrixEntry[]>([])
  const [showSkillMatrixForm, setShowSkillMatrixForm] = useState(false)
  const [newSkillMatrixEntry, setNewSkillMatrixEntry] = useState({ category:'', skill_name:'', performance_level:'', assessed_date: format(new Date(),'yyyy-MM-dd'), observations:'' })
  const [savingSkillMatrixEntry, setSavingSkillMatrixEntry] = useState(false)

  // Atividades de vida diária (AVDs).
  const [adlRecords, setAdlRecords] = useState<AdlRecord[]>([])
  const [showAdlForm, setShowAdlForm] = useState(false)
  const [newAdlRecord, setNewAdlRecord] = useState({ activity:'', independence_level:'', record_date: format(new Date(),'yyyy-MM-dd'), notes:'' })
  const [savingAdlRecord, setSavingAdlRecord] = useState(false)

  // Integração e processamento sensorial.
  const [sensoryRecords, setSensoryRecords] = useState<SensoryProcessingRecord[]>([])
  const [showSensoryForm, setShowSensoryForm] = useState(false)
  const [newSensoryRecord, setNewSensoryRecord] = useState({
    tactile_sensitivity:'', auditory_responses:'', visual_responses:'', vestibular_experiences:'',
    proprioceptive_experiences:'', feeding_oral_aspects:'', strategies_used:'', clinical_notes:'',
  })
  const [savingSensoryRecord, setSavingSensoryRecord] = useState(false)

  // Adaptações e acessibilidade.
  const [occupationalAdaptations, setOccupationalAdaptations] = useState<OccupationalAdaptation[]>([])
  const [showAdaptationForm, setShowAdaptationForm] = useState(false)
  const [newAdaptation, setNewAdaptation] = useState({ category:'', description:'', treatment_plan_id:'' })
  const [savingAdaptation, setSavingAdaptation] = useState(false)

  // Progressão via Jornada — leitura agregada, mesmo padrão de Fono/Fisioterapia.
  const [toJourneyEntries, setToJourneyEntries] = useState<JourneyEntry[]>([])
  const [toEntryTypeFilter, setToEntryTypeFilter] = useState('')
  const [toEntryDaysFilter, setToEntryDaysFilter] = useState('90')

  // ── Painel de Medicina ──────────────────────────────────────────────────
  const [medForm, setMedForm] = useState({ medical_family_history:'', medical_surgical_history:'', medical_relevant_habits:'', medical_anamnesis_notes:'' })
  const [savingMedForm, setSavingMedForm] = useState(false)

  const [anamnesisTemplates, setAnamnesisTemplates] = useState<MedicalAnamnesisTemplate[]>([])
  const [anamnesisResponses, setAnamnesisResponses] = useState<MedicalAnamnesisResponse[]>([])
  const [selectedTemplateId, setSelectedTemplateId] = useState('')
  const [anamnesisAnswers, setAnamnesisAnswers] = useState<Record<string,string>>({})
  const [savingAnamnesisResponse, setSavingAnamnesisResponse] = useState(false)
  const [showTemplateForm, setShowTemplateForm] = useState(false)
  const [newTemplate, setNewTemplate] = useState({ specialty:'', title:'', questionsText:'' })
  const [savingTemplate, setSavingTemplate] = useState(false)

  const [consultations, setConsultations] = useState<MedicalConsultation[]>([])
  const [showConsultationForm, setShowConsultationForm] = useState(false)
  const [newConsultation, setNewConsultation] = useState({
    reason:'', chief_complaint:'', history_present_illness:'', personal_history:'', family_history:'',
    review_of_systems:'', physical_exam:'', diagnostic_hypotheses:'', conduct:'', follow_up_plan:'', guidance:'', referrals_summary:'',
  })
  const [savingConsultation, setSavingConsultation] = useState(false)

  const [vitalSignsList, setVitalSignsList] = useState<VitalSigns[]>([])
  const [showVitalForm, setShowVitalForm] = useState(false)
  const [newVital, setNewVital] = useState({ blood_pressure_systolic:'', blood_pressure_diastolic:'', heart_rate:'', respiratory_rate:'', temperature_c:'', spo2:'', weight_kg:'', height_cm:'', notes:'' })
  const [savingVital, setSavingVital] = useState(false)

  const [medConditions, setMedConditions] = useState<MedicalCondition[]>([])
  const [showConditionForm, setShowConditionForm] = useState(false)
  const [newCondition, setNewCondition] = useState({ name:'', icd_code:'', classification:'', status:'hipotese' as MedicalCondition['status'], notes:'' })
  const [savingCondition, setSavingCondition] = useState(false)

  const [medications, setMedications] = useState<Medication[]>([])
  const [showMedicationForm, setShowMedicationForm] = useState(false)
  const [newMedication, setNewMedication] = useState({ name:'', active_ingredient:'', presentation:'', dosage:'', route:'', frequency:'', start_date:'', notes:'' })
  const [savingMedication, setSavingMedication] = useState(false)

  const [allergies, setAllergies] = useState<PatientAllergy[]>([])
  const [showAllergyForm, setShowAllergyForm] = useState(false)
  const [newAllergy, setNewAllergy] = useState({ substance:'', reaction:'', severity:'', notes:'' })
  const [savingAllergy, setSavingAllergy] = useState(false)

  const [prescriptions, setPrescriptions] = useState<(Prescription & { prescription_items: PrescriptionItem[] })[]>([])
  const [showPrescriptionForm, setShowPrescriptionForm] = useState(false)
  const [prescriptionItems, setPrescriptionItems] = useState<{ medication_name:string, dosage:string, route:string, frequency:string, duration:string }[]>([{ medication_name:'', dosage:'', route:'', frequency:'', duration:'' }])
  const [prescriptionGuidance, setPrescriptionGuidance] = useState('')
  const [savingPrescription, setSavingPrescription] = useState(false)

  const [medExams, setMedExams] = useState<MedicalExam[]>([])
  const [showExamForm, setShowExamForm] = useState(false)
  const [newExam, setNewExam] = useState({ category:'', exam_name:'', institution:'', requested_at: format(new Date(),'yyyy-MM-dd'), notes:'' })
  const [savingExam, setSavingExam] = useState(false)
  const [uploadingExamFile, setUploadingExamFile] = useState<string | null>(null)

  const [medDocuments, setMedDocuments] = useState<MedicalDocument[]>([])
  const [medDocType, setMedDocType] = useState<DocTemplateId>('atestado_medico')
  const [medDocText, setMedDocText] = useState('')
  const [savingMedDocument, setSavingMedDocument] = useState(false)

  const [referrals, setReferrals] = useState<Referral[]>([])
  const [showReferralForm, setShowReferralForm] = useState(false)
  const [newReferral, setNewReferral] = useState({ destination:'', reason:'', clinical_summary:'', guidance:'' })
  const [savingReferral, setSavingReferral] = useState(false)

  const [medJourneyEntries, setMedJourneyEntries] = useState<JourneyEntry[]>([])
  const [medEntryTypeFilter, setMedEntryTypeFilter] = useState('')

  // ── Painel de Odontologia ────────────────────────────────────────────────
  const [dentalForm, setDentalForm] = useState({ dental_chief_complaint:'', dental_history:'', dental_relevant_habits:'', dental_anamnesis_notes:'' })
  const [savingDentalForm, setSavingDentalForm] = useState(false)

  const [dentalProcedures, setDentalProcedures] = useState<DentalProcedure[]>([])
  const [showProcedureForm, setShowProcedureForm] = useState(false)
  const [newProcedure, setNewProcedure] = useState({ name:'', category:'', estimated_duration_min:'', default_value:'', materials:'', notes:'' })
  const [savingProcedure, setSavingProcedure] = useState(false)

  const [toothRecords, setToothRecords] = useState<DentalToothRecord[]>([])
  const [denticao, setDenticao] = useState<Denticao>('permanente')
  const [selectedTooth, setSelectedTooth] = useState<string | null>(null)
  const [newToothRecord, setNewToothRecord] = useState({ face:'', condition_type:'Cárie', status:'identificada' as ToothRecordStatus, notes:'' })
  const [savingToothRecord, setSavingToothRecord] = useState(false)

  const [dentalPlans, setDentalPlans] = useState<(DentalTreatmentPlan & { dental_treatment_items: DentalTreatmentItem[] })[]>([])
  const [showPlanForm, setShowPlanForm] = useState(false)
  const [newPlan, setNewPlan] = useState({ title:'', notes:'' })
  const [savingPlan, setSavingPlan] = useState(false)
  const [newPlanItem, setNewPlanItem] = useState({ tooth_code:'', face:'', procedure_id:'', procedure_name:'', priority:'', estimated_value:'' })
  const [addingItemToPlan, setAddingItemToPlan] = useState<string | null>(null)

  const [dentalBudgets, setDentalBudgets] = useState<(DentalBudget & { dental_budget_items: DentalBudgetItem[] })[]>([])
  const [showBudgetForm, setShowBudgetForm] = useState(false)
  const [newBudget, setNewBudget] = useState({ title:'', treatment_plan_id:'', payment_terms:'', discount_value:'', discount_percent:'', valid_until:'' })
  const [savingBudget, setSavingBudget] = useState(false)
  const [newBudgetItem, setNewBudgetItem] = useState({ procedure_name:'', tooth_code:'', face:'', quantity:'1', unit_value:'' })
  const [addingItemToBudget, setAddingItemToBudget] = useState<string | null>(null)

  const [dentalConsultations, setDentalConsultations] = useState<DentalConsultation[]>([])
  const [showDentalConsultationForm, setShowDentalConsultationForm] = useState(false)
  const [newDentalConsultation, setNewDentalConsultation] = useState({ chief_complaint:'', teeth_examined:'', procedures_performed:'', materials_used:'', conduct:'', guidance:'', next_steps:'' })
  const [savingDentalConsultation, setSavingDentalConsultation] = useState(false)

  const [dentalImages, setDentalImages] = useState<DentalImage[]>([])
  const [uploadingDentalImage, setUploadingDentalImage] = useState(false)
  const [newImageMeta, setNewImageMeta] = useState({ image_type: 'foto_intraoral' as DentalImage['image_type'], tooth_code:'', region:'', notes:'' })
  const [compareImages, setCompareImages] = useState<string[]>([])

  // ── Painel de Medicina Veterinária ──────────────────────────────────────
  const [vetTutor, setVetTutor] = useState<VetTutor | null>(null)
  const [vetOtherTutors, setVetOtherTutors] = useState<VetTutor[]>([])
  const [vetTutorAnimals, setVetTutorAnimals] = useState<Patient[]>([])
  const [showVetTutorForm, setShowVetTutorForm] = useState(false)
  const [newVetTutor, setNewVetTutor] = useState({ name:'', cpf:'', phone:'', whatsapp:'', email:'', address:'', alternative_contacts:'', notes:'' })
  const [savingVetTutor, setSavingVetTutor] = useState(false)
  const [selectedExistingTutorId, setSelectedExistingTutorId] = useState('')

  const [vetAnimal, setVetAnimal] = useState<VetAnimal | null>(null)
  const [vetAnimalForm, setVetAnimalForm] = useState({ species:'', breed:'', sex:'indefinido' as VetAnimalSex, color:'', size:'', microchip_number:'', is_neutered:false, neutered_at:'', preexisting_conditions:'' })
  const [savingVetAnimal, setSavingVetAnimal] = useState(false)

  const [vetProcedures, setVetProcedures] = useState<VetProcedure[]>([])
  const [showVetProcedureForm, setShowVetProcedureForm] = useState(false)
  const [newVetProcedure, setNewVetProcedure] = useState({ procedure_name:'', procedure_type:'procedimento' as VetProcedureType, indication:'', procedure_date: format(new Date(),'yyyy-MM-dd'), materials_used:'', medications_used:'', anesthesia:'', post_op_guidance:'', notes:'' })
  const [savingVetProcedure, setSavingVetProcedure] = useState(false)

  const [vetConsultations, setVetConsultations] = useState<VetConsultation[]>([])
  const [showVetConsultationForm, setShowVetConsultationForm] = useState(false)
  const [newVetConsultation, setNewVetConsultation] = useState({ visit_reason:'', chief_complaint:'', anamnesis:'', feeding_history:'', surgical_history:'', behavior_notes:'', physical_exam:'', clinical_signs:'', diagnostic_hypotheses:'', diagnosis:'', conduct:'', treatment:'', guidance:'', recommended_return:'', notes:'', procedure_id:'' })
  const [savingVetConsultation, setSavingVetConsultation] = useState(false)

  const [vetEvaluations, setVetEvaluations] = useState<VetClinicalEvaluation[]>([])
  const [showVetEvalForm, setShowVetEvalForm] = useState(false)
  const [newVetEval, setNewVetEval] = useState({ weight_kg:'', temperature_c:'', heart_rate:'', respiratory_rate:'', hydration_status:'', mucous_membranes:'', body_condition_score:'', dermatological_assessment:'', dental_assessment:'', nutritional_assessment:'', other_parameters:'', notes:'' })
  const [savingVetEval, setSavingVetEval] = useState(false)

  const [vetPreventiveCare, setVetPreventiveCare] = useState<VetPreventiveCare[]>([])
  const [showVetPreventiveForm, setShowVetPreventiveForm] = useState(false)
  const [newVetPreventive, setNewVetPreventive] = useState({ category:'vacina' as VetPreventiveCategory, product_name:'', manufacturer:'', batch_number:'', expiry_date:'', application_date: format(new Date(),'yyyy-MM-dd'), dose:'', route:'', next_due_date:'', notes:'' })
  const [savingVetPreventive, setSavingVetPreventive] = useState(false)

  const load = useCallback(async () => {
    const { user } = await getUserSafe()
    if (!user) { router.push('/login'); return }

    const [{ data: p }, { data: prof }] = await Promise.all([
      supabase.from('patients').select('*').eq('id', params.id).eq('professional_id', user.id).single(),
      supabase.from('profiles').select('plan, plan_active, profession, name, crm_cro_crp, medical_crm_uf, medical_rqe, dental_cro_uf, dental_rqe, vet_crmv_uf, city, state, specialties').eq('id', user.id).single(),
    ])
    if (!p) { router.push('/dashboard/pacientes'); return }
    setPatient(p as Patient)
    setNotes(p.notes || '')
    setEmName(p.emergency_contact_name || ''); setEmPhone(p.emergency_contact_phone || '')
    setGoals(p.therapeutic_goals || ''); setFollowUp(p.follow_up_status || 'active')
    setCpf(p.cpf || '')
    setPlanPremium(!!(prof?.plan === 'premium' && prof?.plan_active))
    setProfile(prof as Profile)
    const panel = panelForProfession(prof?.profession)
    setIsPsych(panel === 'psicologia')
    const nutri = panel === 'nutricao'
    setIsNutri(nutri)
    setIsNutrolog(nutri && isNutrologist(prof?.profession))
    const personal = panel === 'personal'
    setIsPersonal(personal)
    const fisio = panel === 'fisioterapia'
    setIsFisio(fisio)
    const fono = panel === 'fonoaudiologia'
    setIsFono(fono)
    const to = panel === 'terapia_ocupacional'
    setIsTO(to)
    const med = panel === 'medicina'
    setIsMed(med)
    setIsNurse(med && isNursing(prof?.profession))
    const odonto = panel === 'odontologia'
    setIsOdonto(odonto)
    const vet = panel === 'veterinaria'
    setIsVet(vet)
    setIsInteg(panel === 'integrativas')
    setMedForm({
      medical_family_history: p.medical_family_history || '', medical_surgical_history: p.medical_surgical_history || '',
      medical_relevant_habits: p.medical_relevant_habits || '', medical_anamnesis_notes: p.medical_anamnesis_notes || '',
    })
    setDentalForm({
      dental_chief_complaint: p.dental_chief_complaint || '', dental_history: p.dental_history || '',
      dental_relevant_habits: p.dental_relevant_habits || '', dental_anamnesis_notes: p.dental_anamnesis_notes || '',
    })
    setNutriForm({
      health_history: p.health_history || '', nutrition_history: p.nutrition_history || '',
      food_habits: p.food_habits || '', routine_notes: p.routine_notes || '',
      food_restrictions: p.food_restrictions || '', allergies_intolerances: p.allergies_intolerances || '',
      food_preferences: p.food_preferences || '', medications_supplements: p.medications_supplements || '',
      nutrition_objectives: p.nutrition_objectives || '',
    })
    setPersonalForm({
      training_objectives: p.training_objectives || '', training_history: p.training_history || '',
      training_experience: p.training_experience || '', training_restrictions: p.training_restrictions || '',
    })
    setFisioForm({
      physio_main_complaint: p.physio_main_complaint || '', physio_clinical_history: p.physio_clinical_history || '',
      physio_injury_history: p.physio_injury_history || '', physio_surgery_history: p.physio_surgery_history || '',
      physio_reported_conditions: p.physio_reported_conditions || '', physio_medications: p.physio_medications || '',
      physio_functional_limitations: p.physio_functional_limitations || '', physio_habitual_activities: p.physio_habitual_activities || '',
      physio_treatment_objectives: p.physio_treatment_objectives || '',
    })
    setFonoForm({
      guardian_name: p.guardian_name || '', guardian_phone: p.guardian_phone || '', guardian_relationship: p.guardian_relationship || '',
      fono_main_complaint: p.fono_main_complaint || '', fono_development_history: p.fono_development_history || '',
      fono_speech_language_history: p.fono_speech_language_history || '', fono_communication_notes: p.fono_communication_notes || '',
      fono_school_history: p.fono_school_history || '', fono_anamnesis_notes: p.fono_anamnesis_notes || '',
    })
    setOccupationalForm({
      guardian_name: p.guardian_name || '', guardian_phone: p.guardian_phone || '', guardian_relationship: p.guardian_relationship || '',
      occupational_development_history: p.occupational_development_history || '', occupational_family_context: p.occupational_family_context || '',
      occupational_school_work_context: p.occupational_school_work_context || '', occupational_functional_complaints: p.occupational_functional_complaints || '',
      occupational_daily_activities_notes: p.occupational_daily_activities_notes || '', occupational_skills_notes: p.occupational_skills_notes || '',
      occupational_interests: p.occupational_interests || '', occupational_environmental_barriers: p.occupational_environmental_barriers || '',
      occupational_anamnesis_notes: p.occupational_anamnesis_notes || '',
    })

    const [{ data: a }, { data: t }, { data: d }, { data: j }, { data: cr }, { data: pn }, { data: ev }, { data: bio }, { data: mp }, { data: pq }, { data: pe }, { data: wp }, { data: fe }, { data: ft }, { data: pm }, { data: tp }, { data: se }, { data: sg }, { data: pl }, { data: oe }, { data: sme }, { data: adl }, { data: spr }, { data: oa }, { data: mat }, { data: mar }, { data: mc }, { data: vs }, { data: mcon }, { data: mmed }, { data: mall }, { data: mrx }, { data: mex }, { data: mdoc }, { data: mref }, { data: dproc }, { data: dtooth }, { data: dplans }, { data: dbud }, { data: dcons }, { data: dimg }] = await Promise.all([
      supabase.from('appointments').select('*').eq('patient_id', params.id).order('appt_date', { ascending: false }),
      supabase.from('financial_transactions').select('*').eq('patient_id', params.id).order('occurred_at', { ascending: false }),
      supabase.from('patient_documents').select('*').eq('patient_id', params.id).order('created_at', { ascending: false }),
      supabase.from('journeys').select('*').eq('patient_id', params.id).maybeSingle(),
      supabase.from('clinical_records').select('*').eq('patient_id', params.id).order('session_date', { ascending: false }),
      supabase.from('private_notes').select('*').eq('patient_id', params.id).order('created_at', { ascending: false }),
      nutri ? supabase.from('anthropometric_evaluations').select('*').eq('patient_id', params.id).order('evaluation_date', { ascending: false }) : Promise.resolve({ data: [] }),
      nutri ? supabase.from('bioimpedance_records').select('*').eq('patient_id', params.id).order('measured_at', { ascending: false }) : Promise.resolve({ data: [] }),
      nutri ? supabase.from('meal_plans').select('*').eq('patient_id', params.id).order('created_at', { ascending: false }) : Promise.resolve({ data: [] }),
      personal ? supabase.from('parq_responses').select('*').eq('patient_id', params.id).order('answered_at', { ascending: false }) : Promise.resolve({ data: [] }),
      personal ? supabase.from('physical_evaluations').select('*').eq('patient_id', params.id).order('evaluation_date', { ascending: false }) : Promise.resolve({ data: [] }),
      (personal || fisio) ? supabase.from('workout_plans').select('*').eq('patient_id', params.id).order('created_at', { ascending: false }) : Promise.resolve({ data: [] }),
      fisio ? supabase.from('functional_evaluations').select('*').eq('patient_id', params.id).order('evaluation_date', { ascending: false }) : Promise.resolve({ data: [] }),
      fisio ? supabase.from('functional_tests').select('*').eq('patient_id', params.id).order('test_date', { ascending: false }) : Promise.resolve({ data: [] }),
      fisio ? supabase.from('pain_map_entries').select('*').eq('patient_id', params.id).order('recorded_at', { ascending: false }) : Promise.resolve({ data: [] }),
      (fisio || fono || to || med) ? supabase.from('treatment_plans').select('*, treatment_plan_steps(*)').eq('patient_id', params.id).order('created_at', { ascending: false }) : Promise.resolve({ data: [] }),
      fono ? supabase.from('speech_evaluations').select('*').eq('patient_id', params.id).order('evaluation_date', { ascending: false }) : Promise.resolve({ data: [] }),
      fono ? supabase.from('speech_goals').select('*, speech_goal_updates(*)').eq('patient_id', params.id).order('created_at', { ascending: false }) : Promise.resolve({ data: [] }),
      fono ? supabase.from('performance_logs').select('*').eq('patient_id', params.id).order('log_date', { ascending: false }) : Promise.resolve({ data: [] }),
      to ? supabase.from('occupational_evaluations').select('*').eq('patient_id', params.id).order('evaluation_date', { ascending: false }) : Promise.resolve({ data: [] }),
      to ? supabase.from('skill_matrix_entries').select('*').eq('patient_id', params.id).order('assessed_date', { ascending: false }) : Promise.resolve({ data: [] }),
      to ? supabase.from('adl_records').select('*').eq('patient_id', params.id).order('record_date', { ascending: false }) : Promise.resolve({ data: [] }),
      to ? supabase.from('sensory_processing_records').select('*').eq('patient_id', params.id).order('record_date', { ascending: false }) : Promise.resolve({ data: [] }),
      to ? supabase.from('occupational_adaptations').select('*').eq('patient_id', params.id).order('created_at', { ascending: false }) : Promise.resolve({ data: [] }),
      med ? supabase.from('medical_anamnesis_templates').select('*').eq('professional_id', user.id).order('created_at', { ascending: false }) : Promise.resolve({ data: [] }),
      med ? supabase.from('medical_anamnesis_responses').select('*').eq('patient_id', params.id).order('response_date', { ascending: false }) : Promise.resolve({ data: [] }),
      med ? supabase.from('medical_consultations').select('*').eq('patient_id', params.id).order('consultation_date', { ascending: false }) : Promise.resolve({ data: [] }),
      med ? supabase.from('vital_signs').select('*').eq('patient_id', params.id).order('recorded_at', { ascending: false }) : Promise.resolve({ data: [] }),
      med ? supabase.from('medical_conditions').select('*').eq('patient_id', params.id).order('record_date', { ascending: false }) : Promise.resolve({ data: [] }),
      (med || odonto || vet) ? supabase.from('medications').select('*').eq('patient_id', params.id).order('start_date', { ascending: false }) : Promise.resolve({ data: [] }),
      (med || odonto || vet) ? supabase.from('patient_allergies').select('*').eq('patient_id', params.id).order('created_at', { ascending: false }) : Promise.resolve({ data: [] }),
      (med || odonto || vet) ? supabase.from('prescriptions').select('*, prescription_items(*)').eq('patient_id', params.id).order('issued_at', { ascending: false }) : Promise.resolve({ data: [] }),
      (med || vet) ? supabase.from('medical_exams').select('*').eq('patient_id', params.id).order('requested_at', { ascending: false }) : Promise.resolve({ data: [] }),
      (med || odonto || vet) ? supabase.from('medical_documents').select('*').eq('patient_id', params.id).order('issued_at', { ascending: false }) : Promise.resolve({ data: [] }),
      (med || odonto || vet) ? supabase.from('referrals').select('*').eq('patient_id', params.id).order('referral_date', { ascending: false }) : Promise.resolve({ data: [] }),
      odonto ? supabase.from('dental_procedures').select('*').eq('professional_id', user.id).order('name') : Promise.resolve({ data: [] }),
      odonto ? supabase.from('dental_tooth_records').select('*').eq('patient_id', params.id).order('record_date', { ascending: false }) : Promise.resolve({ data: [] }),
      odonto ? supabase.from('dental_treatment_plans').select('*, dental_treatment_items(*)').eq('patient_id', params.id).order('created_at', { ascending: false }) : Promise.resolve({ data: [] }),
      odonto ? supabase.from('dental_budgets').select('*, dental_budget_items(*)').eq('patient_id', params.id).order('created_at', { ascending: false }) : Promise.resolve({ data: [] }),
      odonto ? supabase.from('dental_consultations').select('*').eq('patient_id', params.id).order('consultation_date', { ascending: false }) : Promise.resolve({ data: [] }),
      odonto ? supabase.from('dental_images').select('*').eq('patient_id', params.id).order('taken_at', { ascending: false }) : Promise.resolve({ data: [] }),
    ])
    setAppts((a || []) as Appointment[])
    setTxs((t || []) as FinancialTransaction[])
    setDocs((d || []) as PatientDocument[])
    setJourney(j as Journey | null)
    setRecords((cr || []) as ClinicalRecord[])
    setPrivNotes((pn || []) as PrivateNote[])
    setEvaluations((ev || []) as AnthropometricEvaluation[])
    setBioRecords((bio || []) as BioimpedanceRecord[])
    setMealPlans((mp || []) as MealPlan[])
    setParqResponses((pq || []) as ParqResponse[])
    setPhysicalEvals((pe || []) as PhysicalEvaluation[])
    setWorkoutPlans((wp || []) as WorkoutPlan[])
    setFunctionalEvals((fe || []) as FunctionalEvaluation[])
    setFunctionalTests((ft || []) as FunctionalTest[])
    setPainMapEntries((pm || []) as PainMapEntry[])
    setTreatmentPlans((tp || []) as (TreatmentPlan & { treatment_plan_steps: TreatmentPlanStep[] })[])
    setSpeechEvals((se || []) as SpeechEvaluation[])
    setSpeechGoals((sg || []) as (SpeechGoal & { speech_goal_updates: SpeechGoalUpdate[] })[])
    setPerformanceLogs((pl || []) as PerformanceLog[])
    setOccupationalEvals((oe || []) as OccupationalEvaluation[])
    setSkillMatrixEntries((sme || []) as SkillMatrixEntry[])
    setAdlRecords((adl || []) as AdlRecord[])
    setSensoryRecords((spr || []) as SensoryProcessingRecord[])
    setOccupationalAdaptations((oa || []) as OccupationalAdaptation[])
    setAnamnesisTemplates((mat || []) as MedicalAnamnesisTemplate[])
    setAnamnesisResponses((mar || []) as MedicalAnamnesisResponse[])
    setConsultations((mc || []) as MedicalConsultation[])
    setVitalSignsList((vs || []) as VitalSigns[])
    setMedConditions((mcon || []) as MedicalCondition[])
    setMedications((mmed || []) as Medication[])
    setAllergies((mall || []) as PatientAllergy[])
    setPrescriptions((mrx || []) as (Prescription & { prescription_items: PrescriptionItem[] })[])
    setMedExams((mex || []) as MedicalExam[])
    setMedDocuments((mdoc || []) as MedicalDocument[])
    setReferrals((mref || []) as Referral[])
    setDentalProcedures((dproc || []) as DentalProcedure[])
    setToothRecords((dtooth || []) as DentalToothRecord[])
    setDentalPlans((dplans || []) as (DentalTreatmentPlan & { dental_treatment_items: DentalTreatmentItem[] })[])
    setDentalBudgets((dbud || []) as (DentalBudget & { dental_budget_items: DentalBudgetItem[] })[])
    setDentalConsultations((dcons || []) as DentalConsultation[])
    setDentalImages((dimg || []) as DentalImage[])

    if (vet) {
      const [{ data: vanimal }, { data: vprocs }, { data: vcons }, { data: vevals }, { data: vprev }] = await Promise.all([
        supabase.from('vet_animals').select('*').eq('patient_id', params.id).maybeSingle(),
        supabase.from('vet_procedures').select('*').eq('patient_id', params.id).order('procedure_date', { ascending: false }),
        supabase.from('vet_consultations').select('*').eq('patient_id', params.id).order('consultation_date', { ascending: false }),
        supabase.from('vet_clinical_evaluations').select('*').eq('patient_id', params.id).order('evaluation_date', { ascending: true }),
        supabase.from('vet_preventive_care').select('*').eq('patient_id', params.id).order('application_date', { ascending: false }),
      ])
      setVetAnimal((vanimal || null) as VetAnimal | null)
      setVetAnimalForm({
        species: vanimal?.species || '', breed: vanimal?.breed || '', sex: (vanimal?.sex || 'indefinido') as VetAnimalSex,
        color: vanimal?.color || '', size: vanimal?.size || '', microchip_number: vanimal?.microchip_number || '',
        is_neutered: !!vanimal?.is_neutered, neutered_at: vanimal?.neutered_at || '', preexisting_conditions: vanimal?.preexisting_conditions || '',
      })
      setVetProcedures((vprocs || []) as VetProcedure[])
      setVetConsultations((vcons || []) as VetConsultation[])
      setVetEvaluations((vevals || []) as VetClinicalEvaluation[])
      setVetPreventiveCare((vprev || []) as VetPreventiveCare[])

      if (p.vet_tutor_id) {
        const { data: tutor } = await supabase.from('vet_tutors').select('*').eq('id', p.vet_tutor_id).maybeSingle()
        setVetTutor((tutor || null) as VetTutor | null)
        if (tutor) {
          const { data: others } = await supabase.from('patients').select('id, name, birth_date').eq('vet_tutor_id', p.vet_tutor_id).neq('id', params.id)
          setVetTutorAnimals((others || []) as Patient[])
        }
      } else {
        setVetTutor(null)
        setVetTutorAnimals([])
      }
      const { data: others } = await supabase.from('vet_tutors').select('*').eq('professional_id', user.id).order('name')
      setVetOtherTutors((others || []) as VetTutor[])
    }

    if (nutri && j) {
      const { data: de } = await supabase.from('journey_entries').select('*')
        .eq('journey_id', (j as Journey).id)
        .in('type_key', ['meal_log', 'water_log', 'weight_log'])
        .order('entry_date', { ascending: false }).limit(60)
      setDiaryEntries((de || []) as JourneyEntry[])
    } else {
      setDiaryEntries([])
    }

    if ((personal || fisio) && j) {
      const { data: sl } = await supabase.from('workout_session_logs').select('*, workout_session_log_items(*)')
        .eq('journey_id', (j as Journey).id)
        .order('performed_at', { ascending: false }).limit(30)
      setSessionLogs((sl || []) as (WorkoutSessionLog & { workout_session_log_items: WorkoutSessionLogItem[] })[])
    } else {
      setSessionLogs([])
    }

    if (fisio && j) {
      const { data: fje } = await supabase.from('journey_entries').select('*')
        .eq('journey_id', (j as Journey).id)
        .in('type_key', ['pain_checkin', 'post_session_checkin', 'task_log', 'photo_log', 'exercise_log'])
        .order('entry_date', { ascending: false }).limit(100)
      setFisioJourneyEntries((fje || []) as JourneyEntry[])
    } else {
      setFisioJourneyEntries([])
    }

    if (fono && j) {
      const { data: foje } = await supabase.from('journey_entries').select('*')
        .eq('journey_id', (j as Journey).id)
        .in('type_key', ['performance_checkin', 'audio_log', 'photo_log', 'task_log', 'practice_log'])
        .order('entry_date', { ascending: false }).limit(100)
      setFonoJourneyEntries((foje || []) as JourneyEntry[])
    } else {
      setFonoJourneyEntries([])
    }

    if (to && j) {
      const { data: toje } = await supabase.from('journey_entries').select('*')
        .eq('journey_id', (j as Journey).id)
        .in('type_key', ['task_log', 'photo_log', 'video_log', 'practice_log', 'performance_checkin'])
        .order('entry_date', { ascending: false }).limit(100)
      setToJourneyEntries((toje || []) as JourneyEntry[])
    } else {
      setToJourneyEntries([])
    }

    if ((med || odonto || vet) && j) {
      const { data: mje } = await supabase.from('journey_entries').select('*')
        .eq('journey_id', (j as Journey).id)
        .in('type_key', vet ? ['file_log', 'photo_log', 'video_log', 'symptom_log', 'behavior_log', 'meal_log', 'question_log', 'health_checkin'] : ['file_log', 'photo_log', 'symptom_log', 'question_log', 'health_checkin'])
        .order('entry_date', { ascending: false }).limit(100)
      setMedJourneyEntries((mje || []) as JourneyEntry[])
    } else {
      setMedJourneyEntries([])
    }

    setLoading(false)
  }, [params.id, router])

  useEffect(() => { load() }, [load])

  async function saveNotes() {
    if (!patient) return
    setSavingNotes(true)
    await supabase.from('patients').update({ notes: notes || null }).eq('id', patient.id)
    setSavingNotes(false)
  }

  async function saveExtra() {
    if (!patient) return
    setSavingExtra(true)
    await supabase.from('patients').update({
      emergency_contact_name: emName.trim() || null,
      emergency_contact_phone: emPhone.trim() || null,
      therapeutic_goals: goals.trim() || null,
      follow_up_status: followUp,
    }).eq('id', patient.id)
    setSavingExtra(false)
  }

  async function saveCpf() {
    if (!patient) return
    setSavingCpf(true)
    await supabase.from('patients').update({ cpf: cpf.replace(/\D/g,'') || null }).eq('id', patient.id)
    setSavingCpf(false)
  }

  async function saveNutriForm() {
    if (!patient) return
    setSavingNutri(true)
    await supabase.from('patients').update({
      health_history: nutriForm.health_history.trim() || null,
      nutrition_history: nutriForm.nutrition_history.trim() || null,
      food_habits: nutriForm.food_habits.trim() || null,
      routine_notes: nutriForm.routine_notes.trim() || null,
      food_restrictions: nutriForm.food_restrictions.trim() || null,
      allergies_intolerances: nutriForm.allergies_intolerances.trim() || null,
      food_preferences: nutriForm.food_preferences.trim() || null,
      medications_supplements: nutriForm.medications_supplements.trim() || null,
      nutrition_objectives: nutriForm.nutrition_objectives.trim() || null,
    }).eq('id', patient.id)
    setSavingNutri(false)
  }

  async function addEvaluation() {
    if (!patient) return
    setSavingEval(true)
    const circumferences: Record<string, number> = {}
    if (newEval.waist_cm) circumferences.cintura_cm = Number(newEval.waist_cm)
    if (newEval.hip_cm) circumferences.quadril_cm = Number(newEval.hip_cm)
    const { data } = await supabase.from('anthropometric_evaluations').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      weight_kg: newEval.weight_kg ? Number(newEval.weight_kg) : null,
      height_cm: newEval.height_cm ? Number(newEval.height_cm) : null,
      circumferences,
      body_fat_pct: newEval.body_fat_pct ? Number(newEval.body_fat_pct) : null,
      muscle_mass_kg: newEval.muscle_mass_kg ? Number(newEval.muscle_mass_kg) : null,
      notes: newEval.notes.trim() || null,
    }).select().single()
    setSavingEval(false)
    if (data) {
      setEvaluations(p => [data as AnthropometricEvaluation, ...p])
      setNewEval({ weight_kg:'', height_cm:'', waist_cm:'', hip_cm:'', body_fat_pct:'', muscle_mass_kg:'', notes:'' })
      setShowEvalForm(false)
    }
  }

  async function addBioimpedance() {
    if (!patient) return
    setSavingBio(true)
    let reportDocumentId: string | null = null
    if (bioReportFile) {
      const body = new FormData()
      body.append('file', bioReportFile)
      body.append('document_type', 'exame')
      const res = await fetch(`/api/patients/${patient.id}/documents`, { method: 'POST', body })
      const json = await res.json().catch(() => null)
      reportDocumentId = json?.document?.id || null
    }
    const { data } = await supabase.from('bioimpedance_records').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      weight_kg: newBio.weight_kg ? Number(newBio.weight_kg) : null,
      body_fat_pct: newBio.body_fat_pct ? Number(newBio.body_fat_pct) : null,
      muscle_mass_kg: newBio.muscle_mass_kg ? Number(newBio.muscle_mass_kg) : null,
      body_water_pct: newBio.body_water_pct ? Number(newBio.body_water_pct) : null,
      visceral_fat: newBio.visceral_fat ? Number(newBio.visceral_fat) : null,
      basal_metabolism_kcal: newBio.basal_metabolism_kcal ? Number(newBio.basal_metabolism_kcal) : null,
      equipment_name: newBio.equipment_name.trim() || null,
      report_document_id: reportDocumentId,
      notes: newBio.notes.trim() || null,
    }).select().single()
    setSavingBio(false)
    if (data) {
      setBioRecords(p => [data as BioimpedanceRecord, ...p])
      setNewBio({ weight_kg:'', body_fat_pct:'', muscle_mass_kg:'', body_water_pct:'', visceral_fat:'', basal_metabolism_kcal:'', equipment_name:'', notes:'' })
      setBioReportFile(null)
      setShowBioForm(false)
      load()
    }
  }

  async function savePersonalForm() {
    if (!patient) return
    setSavingPersonal(true)
    await supabase.from('patients').update({
      training_objectives: personalForm.training_objectives.trim() || null,
      training_history: personalForm.training_history.trim() || null,
      training_experience: personalForm.training_experience.trim() || null,
      training_restrictions: personalForm.training_restrictions.trim() || null,
    }).eq('id', patient.id)
    setSavingPersonal(false)
  }

  async function addParqResponse() {
    if (!patient) return
    setSavingParq(true)
    const answers = PARQ_QUESTIONS.map(q => ({ key: q.key, question: q.question, answer: !!parqAnswers[q.key] }))
    const flagged = answers.some(a => a.answer)
    const { data } = await supabase.from('parq_responses').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      answers, flagged_for_evaluation: flagged,
      observations: parqObservations.trim() || null,
    }).select().single()
    setSavingParq(false)
    if (data) {
      setParqResponses(p => [data as ParqResponse, ...p])
      setParqAnswers({}); setParqObservations(''); setShowParqForm(false)
    }
  }

  async function addPhysicalEval() {
    if (!patient) return
    setSavingPhysEval(true)
    const circumferences: Record<string, number> = {}
    if (newPhysEval.waist_cm) circumferences.cintura_cm = Number(newPhysEval.waist_cm)
    if (newPhysEval.hip_cm) circumferences.quadril_cm = Number(newPhysEval.hip_cm)
    const { data } = await supabase.from('physical_evaluations').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      weight_kg: newPhysEval.weight_kg ? Number(newPhysEval.weight_kg) : null,
      height_cm: newPhysEval.height_cm ? Number(newPhysEval.height_cm) : null,
      circumferences,
      body_fat_pct: newPhysEval.body_fat_pct ? Number(newPhysEval.body_fat_pct) : null,
      muscle_mass_kg: newPhysEval.muscle_mass_kg ? Number(newPhysEval.muscle_mass_kg) : null,
      notes: newPhysEval.notes.trim() || null,
    }).select().single()
    setSavingPhysEval(false)
    if (data) {
      setPhysicalEvals(p => [data as PhysicalEvaluation, ...p])
      setNewPhysEval({ weight_kg:'', height_cm:'', waist_cm:'', hip_cm:'', body_fat_pct:'', muscle_mass_kg:'', notes:'' })
      setShowPhysEvalForm(false)
    }
  }

  async function saveFisioForm() {
    if (!patient) return
    setSavingFisio(true)
    await supabase.from('patients').update({
      physio_main_complaint: fisioForm.physio_main_complaint.trim() || null,
      physio_clinical_history: fisioForm.physio_clinical_history.trim() || null,
      physio_injury_history: fisioForm.physio_injury_history.trim() || null,
      physio_surgery_history: fisioForm.physio_surgery_history.trim() || null,
      physio_reported_conditions: fisioForm.physio_reported_conditions.trim() || null,
      physio_medications: fisioForm.physio_medications.trim() || null,
      physio_functional_limitations: fisioForm.physio_functional_limitations.trim() || null,
      physio_habitual_activities: fisioForm.physio_habitual_activities.trim() || null,
      physio_treatment_objectives: fisioForm.physio_treatment_objectives.trim() || null,
    }).eq('id', patient.id)
    setSavingFisio(false)
  }

  async function addFunctionalEvaluation() {
    if (!patient) return
    setSavingFunctionalEval(true)
    const { data } = await supabase.from('functional_evaluations').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      postural_assessment: newFunctionalEval.postural_assessment.trim() || null,
      mobility: newFunctionalEval.mobility.trim() || null,
      muscle_strength: newFunctionalEval.muscle_strength.trim() || null,
      flexibility: newFunctionalEval.flexibility.trim() || null,
      balance: newFunctionalEval.balance.trim() || null,
      coordination: newFunctionalEval.coordination.trim() || null,
      gait: newFunctionalEval.gait.trim() || null,
      limitations: newFunctionalEval.limitations.trim() || null,
      clinical_notes: newFunctionalEval.clinical_notes.trim() || null,
    }).select().single()
    setSavingFunctionalEval(false)
    if (data) {
      setFunctionalEvals(p => [data as FunctionalEvaluation, ...p])
      setNewFunctionalEval({ postural_assessment:'', mobility:'', muscle_strength:'', flexibility:'', balance:'', coordination:'', gait:'', limitations:'', clinical_notes:'' })
      setShowFunctionalEvalForm(false)
    }
  }

  async function addFunctionalTest() {
    if (!patient) return
    if (!newFunctionalTest.joint_or_region.trim() || !newFunctionalTest.movement_or_test_name.trim()) return
    setSavingFunctionalTest(true)
    const { data } = await supabase.from('functional_tests').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      test_type: newFunctionalTest.test_type,
      joint_or_region: newFunctionalTest.joint_or_region.trim(),
      movement_or_test_name: newFunctionalTest.movement_or_test_name.trim(),
      side: newFunctionalTest.side || null,
      numeric_value: newFunctionalTest.numeric_value ? Number(newFunctionalTest.numeric_value) : null,
      unit: newFunctionalTest.unit.trim() || null,
      scale_used: newFunctionalTest.scale_used.trim() || null,
      result: newFunctionalTest.result.trim() || null,
      notes: newFunctionalTest.notes.trim() || null,
    }).select().single()
    setSavingFunctionalTest(false)
    if (data) {
      setFunctionalTests(p => [data as FunctionalTest, ...p])
      setNewFunctionalTest({ test_type:'amplitude', joint_or_region:'', movement_or_test_name:'', side:'', numeric_value:'', unit:'', scale_used:'', result:'', notes:'' })
      setShowFunctionalTestForm(false)
    }
  }

  async function addPainMapEntry() {
    if (!patient || !painFormTarget) return
    setSavingPainEntry(true)
    const { data } = await supabase.from('pain_map_entries').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      view: painFormTarget.view, region: painFormTarget.region,
      side: newPainEntry.side || null,
      symptom_type: newPainEntry.symptom_type.trim() || null,
      intensity: Number(newPainEntry.intensity) || 0,
      duration: newPainEntry.duration.trim() || null,
      notes: newPainEntry.notes.trim() || null,
    }).select().single()
    setSavingPainEntry(false)
    if (data) {
      setPainMapEntries(p => [data as PainMapEntry, ...p])
      setNewPainEntry({ side:'', symptom_type:'dor', intensity:'5', duration:'', notes:'' })
      setPainFormTarget(null)
    }
  }

  async function createTreatmentPlan() {
    if (!patient) return
    if (!newTreatmentPlan.title.trim()) return
    setSavingTreatmentPlan(true)
    const { data } = await supabase.from('treatment_plans').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      title: newTreatmentPlan.title.trim(),
      objectives: newTreatmentPlan.objectives.trim() || null,
      goals: newTreatmentPlan.goals.trim() || null,
      frequency: newTreatmentPlan.frequency.trim() || null,
      estimated_duration: newTreatmentPlan.estimated_duration.trim() || null,
      guidelines: newTreatmentPlan.guidelines.trim() || null,
    }).select().single()
    setSavingTreatmentPlan(false)
    if (data) {
      setTreatmentPlans(p => [{ ...(data as TreatmentPlan), treatment_plan_steps: [] }, ...p])
      setNewTreatmentPlan({ title:'', objectives:'', goals:'', frequency:'', estimated_duration:'', guidelines:'' })
      setShowTreatmentPlanForm(false)
    }
  }

  async function addTreatmentPlanStep(planId: string) {
    const description = (newStepByPlan[planId] || '').trim()
    if (!description) return
    const plan = treatmentPlans.find(p => p.id === planId)
    const { data } = await supabase.from('treatment_plan_steps').insert({
      plan_id: planId, description, sort_order: plan?.treatment_plan_steps.length || 0,
    }).select().single()
    if (data) {
      setTreatmentPlans(p => p.map(tp => tp.id === planId ? { ...tp, treatment_plan_steps: [...tp.treatment_plan_steps, data as TreatmentPlanStep] } : tp))
      setNewStepByPlan(s => ({ ...s, [planId]: '' }))
    }
  }

  async function toggleTreatmentPlanStepStatus(planId: string, stepId: string, status: TreatmentPlanStep['status']) {
    await supabase.from('treatment_plan_steps').update({ status }).eq('id', stepId)
    setTreatmentPlans(p => p.map(tp => tp.id === planId ? { ...tp, treatment_plan_steps: tp.treatment_plan_steps.map(s => s.id === stepId ? { ...s, status } : s) } : tp))
  }

  async function saveFonoForm() {
    if (!patient) return
    setSavingFono(true)
    await supabase.from('patients').update({
      guardian_name: fonoForm.guardian_name.trim() || null,
      guardian_phone: fonoForm.guardian_phone.trim() || null,
      guardian_relationship: fonoForm.guardian_relationship.trim() || null,
      fono_main_complaint: fonoForm.fono_main_complaint.trim() || null,
      fono_development_history: fonoForm.fono_development_history.trim() || null,
      fono_speech_language_history: fonoForm.fono_speech_language_history.trim() || null,
      fono_communication_notes: fonoForm.fono_communication_notes.trim() || null,
      fono_school_history: fonoForm.fono_school_history.trim() || null,
      fono_anamnesis_notes: fonoForm.fono_anamnesis_notes.trim() || null,
    }).eq('id', patient.id)
    setSavingFono(false)
  }

  async function addSpeechEvaluation() {
    if (!patient) return
    setSavingSpeechEval(true)
    const { data } = await supabase.from('speech_evaluations').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      instruments_used: newSpeechEval.instruments_used.trim() || null,
      receptive_language: newSpeechEval.receptive_language.trim() || null,
      expressive_language: newSpeechEval.expressive_language.trim() || null,
      articulation: newSpeechEval.articulation.trim() || null,
      phonology: newSpeechEval.phonology.trim() || null,
      fluency: newSpeechEval.fluency.trim() || null,
      voice: newSpeechEval.voice.trim() || null,
      communication: newSpeechEval.communication.trim() || null,
      orofacial_motricity: newSpeechEval.orofacial_motricity.trim() || null,
      orofacial_functions: newSpeechEval.orofacial_functions.trim() || null,
      hearing_aspects: newSpeechEval.hearing_aspects.trim() || null,
      feeding_swallowing: newSpeechEval.feeding_swallowing.trim() || null,
      clinical_notes: newSpeechEval.clinical_notes.trim() || null,
    }).select().single()
    setSavingSpeechEval(false)
    if (data) {
      setSpeechEvals(p => [data as SpeechEvaluation, ...p])
      setNewSpeechEval({ instruments_used:'', receptive_language:'', expressive_language:'', articulation:'', phonology:'', fluency:'', voice:'', communication:'', orofacial_motricity:'', orofacial_functions:'', hearing_aspects:'', feeding_swallowing:'', clinical_notes:'' })
      setShowSpeechEvalForm(false)
    }
  }

  async function createSpeechGoal() {
    if (!patient) return
    if (!newSpeechGoal.skill_area.trim()) return
    setSavingSpeechGoal(true)
    const { data } = await supabase.from('speech_goals').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      skill_area: newSpeechGoal.skill_area.trim(),
      description: newSpeechGoal.description.trim() || null,
      objective: newSpeechGoal.objective.trim() || null,
      deadline: newSpeechGoal.deadline || null,
      tracking_criterion: newSpeechGoal.tracking_criterion.trim() || null,
    }).select().single()
    setSavingSpeechGoal(false)
    if (data) {
      setSpeechGoals(p => [{ ...(data as SpeechGoal), speech_goal_updates: [] }, ...p])
      setNewSpeechGoal({ skill_area:'', description:'', objective:'', deadline:'', tracking_criterion:'' })
      setShowSpeechGoalForm(false)
    }
  }

  async function updateSpeechGoalStatus(goalId: string, status: SpeechGoal['status']) {
    await supabase.from('speech_goals').update({ status }).eq('id', goalId)
    setSpeechGoals(p => p.map(g => g.id === goalId ? { ...g, status } : g))
  }

  async function addSpeechGoalUpdate(goalId: string) {
    const entry = newUpdateByGoal[goalId]
    if (!entry || (!entry.performance_level?.trim() && !entry.note?.trim())) return
    const { data } = await supabase.from('speech_goal_updates').insert({
      goal_id: goalId, performance_level: entry.performance_level?.trim() || null, note: entry.note?.trim() || null,
    }).select().single()
    if (data) {
      setSpeechGoals(p => p.map(g => g.id === goalId ? { ...g, speech_goal_updates: [data as SpeechGoalUpdate, ...g.speech_goal_updates], performance_level: entry.performance_level?.trim() || g.performance_level } : g))
      if (entry.performance_level?.trim()) {
        await supabase.from('speech_goals').update({ performance_level: entry.performance_level.trim() }).eq('id', goalId)
      }
      setNewUpdateByGoal(s => ({ ...s, [goalId]: { performance_level:'', note:'' } }))
    }
  }

  async function addPerformanceLog() {
    if (!patient) return
    if (!newPerformanceLog.activity.trim()) return
    setSavingPerformanceLog(true)
    const { data } = await supabase.from('performance_logs').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      activity: newPerformanceLog.activity.trim(),
      skill_area: newPerformanceLog.skill_area.trim() || null,
      attempts: newPerformanceLog.attempts ? Number(newPerformanceLog.attempts) : null,
      correct_count: newPerformanceLog.correct_count ? Number(newPerformanceLog.correct_count) : null,
      incorrect_count: newPerformanceLog.incorrect_count ? Number(newPerformanceLog.incorrect_count) : null,
      independent_responses: newPerformanceLog.independent_responses ? Number(newPerformanceLog.independent_responses) : null,
      assisted_responses: newPerformanceLog.assisted_responses ? Number(newPerformanceLog.assisted_responses) : null,
      support_level: newPerformanceLog.support_level.trim() || null,
      notes: newPerformanceLog.notes.trim() || null,
    }).select().single()
    setSavingPerformanceLog(false)
    if (data) {
      setPerformanceLogs(p => [data as PerformanceLog, ...p])
      setNewPerformanceLog({ activity:'', skill_area:'', attempts:'', correct_count:'', incorrect_count:'', independent_responses:'', assisted_responses:'', support_level:'', notes:'' })
      setShowPerformanceLogForm(false)
    }
  }

  async function saveOccupationalForm() {
    if (!patient) return
    setSavingOccupational(true)
    await supabase.from('patients').update({
      guardian_name: occupationalForm.guardian_name.trim() || null,
      guardian_phone: occupationalForm.guardian_phone.trim() || null,
      guardian_relationship: occupationalForm.guardian_relationship.trim() || null,
      occupational_development_history: occupationalForm.occupational_development_history.trim() || null,
      occupational_family_context: occupationalForm.occupational_family_context.trim() || null,
      occupational_school_work_context: occupationalForm.occupational_school_work_context.trim() || null,
      occupational_functional_complaints: occupationalForm.occupational_functional_complaints.trim() || null,
      occupational_daily_activities_notes: occupationalForm.occupational_daily_activities_notes.trim() || null,
      occupational_skills_notes: occupationalForm.occupational_skills_notes.trim() || null,
      occupational_interests: occupationalForm.occupational_interests.trim() || null,
      occupational_environmental_barriers: occupationalForm.occupational_environmental_barriers.trim() || null,
      occupational_anamnesis_notes: occupationalForm.occupational_anamnesis_notes.trim() || null,
    }).eq('id', patient.id)
    setSavingOccupational(false)
  }

  async function addOccupationalEvaluation() {
    if (!patient) return
    setSavingOccupationalEval(true)
    const { data } = await supabase.from('occupational_evaluations').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      self_care: newOccupationalEval.self_care.trim() || null,
      feeding: newOccupationalEval.feeding.trim() || null,
      dressing: newOccupationalEval.dressing.trim() || null,
      hygiene: newOccupationalEval.hygiene.trim() || null,
      bathing: newOccupationalEval.bathing.trim() || null,
      toilet_use: newOccupationalEval.toilet_use.trim() || null,
      functional_mobility: newOccupationalEval.functional_mobility.trim() || null,
      routine_organization: newOccupationalEval.routine_organization.trim() || null,
      social_participation: newOccupationalEval.social_participation.trim() || null,
      school_activities: newOccupationalEval.school_activities.trim() || null,
      work_activities: newOccupationalEval.work_activities.trim() || null,
      leisure: newOccupationalEval.leisure.trim() || null,
      task_independence: newOccupationalEval.task_independence.trim() || null,
      assistance_level_notes: newOccupationalEval.assistance_level_notes.trim() || null,
      difficulties: newOccupationalEval.difficulties.trim() || null,
      capabilities: newOccupationalEval.capabilities.trim() || null,
      clinical_notes: newOccupationalEval.clinical_notes.trim() || null,
    }).select().single()
    setSavingOccupationalEval(false)
    if (data) {
      setOccupationalEvals(p => [data as OccupationalEvaluation, ...p])
      setNewOccupationalEval({ self_care:'', feeding:'', dressing:'', hygiene:'', bathing:'', toilet_use:'', functional_mobility:'', routine_organization:'', social_participation:'', school_activities:'', work_activities:'', leisure:'', task_independence:'', assistance_level_notes:'', difficulties:'', capabilities:'', clinical_notes:'' })
      setShowOccupationalEvalForm(false)
    }
  }

  async function addSkillMatrixEntry() {
    if (!patient) return
    if (!newSkillMatrixEntry.category.trim()) return
    setSavingSkillMatrixEntry(true)
    const { data } = await supabase.from('skill_matrix_entries').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      category: newSkillMatrixEntry.category.trim(),
      skill_name: newSkillMatrixEntry.skill_name.trim() || null,
      performance_level: newSkillMatrixEntry.performance_level.trim() || null,
      assessed_date: newSkillMatrixEntry.assessed_date || format(new Date(), 'yyyy-MM-dd'),
      observations: newSkillMatrixEntry.observations.trim() || null,
    }).select().single()
    setSavingSkillMatrixEntry(false)
    if (data) {
      setSkillMatrixEntries(p => [data as SkillMatrixEntry, ...p])
      setNewSkillMatrixEntry({ category:'', skill_name:'', performance_level:'', assessed_date: format(new Date(),'yyyy-MM-dd'), observations:'' })
      setShowSkillMatrixForm(false)
    }
  }

  async function addAdlRecord() {
    if (!patient) return
    if (!newAdlRecord.activity.trim()) return
    setSavingAdlRecord(true)
    const { data } = await supabase.from('adl_records').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      activity: newAdlRecord.activity.trim(),
      independence_level: newAdlRecord.independence_level.trim() || null,
      record_date: newAdlRecord.record_date || format(new Date(), 'yyyy-MM-dd'),
      notes: newAdlRecord.notes.trim() || null,
    }).select().single()
    setSavingAdlRecord(false)
    if (data) {
      setAdlRecords(p => [data as AdlRecord, ...p])
      setNewAdlRecord({ activity:'', independence_level:'', record_date: format(new Date(),'yyyy-MM-dd'), notes:'' })
      setShowAdlForm(false)
    }
  }

  async function addSensoryRecord() {
    if (!patient) return
    setSavingSensoryRecord(true)
    const { data } = await supabase.from('sensory_processing_records').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      tactile_sensitivity: newSensoryRecord.tactile_sensitivity.trim() || null,
      auditory_responses: newSensoryRecord.auditory_responses.trim() || null,
      visual_responses: newSensoryRecord.visual_responses.trim() || null,
      vestibular_experiences: newSensoryRecord.vestibular_experiences.trim() || null,
      proprioceptive_experiences: newSensoryRecord.proprioceptive_experiences.trim() || null,
      feeding_oral_aspects: newSensoryRecord.feeding_oral_aspects.trim() || null,
      strategies_used: newSensoryRecord.strategies_used.trim() || null,
      clinical_notes: newSensoryRecord.clinical_notes.trim() || null,
    }).select().single()
    setSavingSensoryRecord(false)
    if (data) {
      setSensoryRecords(p => [data as SensoryProcessingRecord, ...p])
      setNewSensoryRecord({ tactile_sensitivity:'', auditory_responses:'', visual_responses:'', vestibular_experiences:'', proprioceptive_experiences:'', feeding_oral_aspects:'', strategies_used:'', clinical_notes:'' })
      setShowSensoryForm(false)
    }
  }

  async function addAdaptation() {
    if (!patient) return
    if (!newAdaptation.description.trim()) return
    setSavingAdaptation(true)
    const { data } = await supabase.from('occupational_adaptations').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      category: newAdaptation.category.trim() || null,
      description: newAdaptation.description.trim(),
      treatment_plan_id: newAdaptation.treatment_plan_id || null,
    }).select().single()
    setSavingAdaptation(false)
    if (data) {
      setOccupationalAdaptations(p => [data as OccupationalAdaptation, ...p])
      setNewAdaptation({ category:'', description:'', treatment_plan_id:'' })
      setShowAdaptationForm(false)
    }
  }

  // ── Painel de Medicina ──────────────────────────────────────────────────
  async function saveMedForm() {
    if (!patient) return
    setSavingMedForm(true)
    await supabase.from('patients').update({
      medical_family_history: medForm.medical_family_history.trim() || null,
      medical_surgical_history: medForm.medical_surgical_history.trim() || null,
      medical_relevant_habits: medForm.medical_relevant_habits.trim() || null,
      medical_anamnesis_notes: medForm.medical_anamnesis_notes.trim() || null,
    }).eq('id', patient.id)
    setSavingMedForm(false)
  }

  async function addAnamnesisTemplate() {
    if (!patient || !newTemplate.title.trim()) return
    setSavingTemplate(true)
    const questions = newTemplate.questionsText.split('\n').map(l => l.trim()).filter(Boolean).map((label, i) => ({ key: `q${i+1}`, label }))
    const { data } = await supabase.from('medical_anamnesis_templates').insert({
      professional_id: patient.professional_id,
      specialty: newTemplate.specialty.trim() || null,
      title: newTemplate.title.trim(),
      questions,
    }).select().single()
    setSavingTemplate(false)
    if (data) {
      setAnamnesisTemplates(p => [data as MedicalAnamnesisTemplate, ...p])
      setNewTemplate({ specialty:'', title:'', questionsText:'' })
      setShowTemplateForm(false)
    }
  }

  async function saveAnamnesisResponse() {
    if (!patient || !selectedTemplateId) return
    setSavingAnamnesisResponse(true)
    const { data } = await supabase.from('medical_anamnesis_responses').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      template_id: selectedTemplateId, answers: anamnesisAnswers,
    }).select().single()
    setSavingAnamnesisResponse(false)
    if (data) {
      setAnamnesisResponses(p => [data as MedicalAnamnesisResponse, ...p])
      setAnamnesisAnswers({})
    }
  }

  async function addConsultation() {
    if (!patient) return
    setSavingConsultation(true)
    const { data } = await supabase.from('medical_consultations').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      reason: newConsultation.reason.trim() || null,
      chief_complaint: newConsultation.chief_complaint.trim() || null,
      history_present_illness: newConsultation.history_present_illness.trim() || null,
      personal_history: newConsultation.personal_history.trim() || null,
      family_history: newConsultation.family_history.trim() || null,
      review_of_systems: newConsultation.review_of_systems.trim() || null,
      physical_exam: newConsultation.physical_exam.trim() || null,
      diagnostic_hypotheses: newConsultation.diagnostic_hypotheses.trim() || null,
      conduct: newConsultation.conduct.trim() || null,
      follow_up_plan: newConsultation.follow_up_plan.trim() || null,
      guidance: newConsultation.guidance.trim() || null,
      referrals_summary: newConsultation.referrals_summary.trim() || null,
    }).select().single()
    setSavingConsultation(false)
    if (data) {
      setConsultations(p => [data as MedicalConsultation, ...p])
      setNewConsultation({ reason:'', chief_complaint:'', history_present_illness:'', personal_history:'', family_history:'', review_of_systems:'', physical_exam:'', diagnostic_hypotheses:'', conduct:'', follow_up_plan:'', guidance:'', referrals_summary:'' })
      setShowConsultationForm(false)
    }
  }

  async function addVitalSigns() {
    if (!patient) return
    setSavingVital(true)
    const weight = newVital.weight_kg ? Number(newVital.weight_kg) : null
    const height = newVital.height_cm ? Number(newVital.height_cm) : null
    const bmi = weight && height ? Math.round((weight / ((height/100) ** 2)) * 10) / 10 : null
    const { data } = await supabase.from('vital_signs').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      blood_pressure_systolic: newVital.blood_pressure_systolic ? Number(newVital.blood_pressure_systolic) : null,
      blood_pressure_diastolic: newVital.blood_pressure_diastolic ? Number(newVital.blood_pressure_diastolic) : null,
      heart_rate: newVital.heart_rate ? Number(newVital.heart_rate) : null,
      respiratory_rate: newVital.respiratory_rate ? Number(newVital.respiratory_rate) : null,
      temperature_c: newVital.temperature_c ? Number(newVital.temperature_c) : null,
      spo2: newVital.spo2 ? Number(newVital.spo2) : null,
      weight_kg: weight, height_cm: height, bmi,
      notes: newVital.notes.trim() || null,
    }).select().single()
    setSavingVital(false)
    if (data) {
      setVitalSignsList(p => [data as VitalSigns, ...p])
      setNewVital({ blood_pressure_systolic:'', blood_pressure_diastolic:'', heart_rate:'', respiratory_rate:'', temperature_c:'', spo2:'', weight_kg:'', height_cm:'', notes:'' })
      setShowVitalForm(false)
    }
  }

  async function addCondition() {
    if (!patient || !newCondition.name.trim()) return
    setSavingCondition(true)
    const { data } = await supabase.from('medical_conditions').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      name: newCondition.name.trim(), icd_code: newCondition.icd_code.trim() || null,
      classification: newCondition.classification.trim() || null, status: newCondition.status,
      notes: newCondition.notes.trim() || null,
    }).select().single()
    setSavingCondition(false)
    if (data) {
      setMedConditions(p => [data as MedicalCondition, ...p])
      setNewCondition({ name:'', icd_code:'', classification:'', status:'hipotese', notes:'' })
      setShowConditionForm(false)
    }
  }

  async function addMedication() {
    if (!patient || !newMedication.name.trim()) return
    setSavingMedication(true)
    const { data } = await supabase.from('medications').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      name: newMedication.name.trim(), active_ingredient: newMedication.active_ingredient.trim() || null,
      presentation: newMedication.presentation.trim() || null, dosage: newMedication.dosage.trim() || null,
      route: newMedication.route.trim() || null, frequency: newMedication.frequency.trim() || null,
      start_date: newMedication.start_date || null, notes: newMedication.notes.trim() || null,
    }).select().single()
    setSavingMedication(false)
    if (data) {
      setMedications(p => [data as Medication, ...p])
      setNewMedication({ name:'', active_ingredient:'', presentation:'', dosage:'', route:'', frequency:'', start_date:'', notes:'' })
      setShowMedicationForm(false)
    }
  }

  async function setMedicationStatus(id: string, status: Medication['status']) {
    await supabase.from('medications').update({ status }).eq('id', id)
    setMedications(p => p.map(m => m.id === id ? { ...m, status } : m))
  }

  async function addAllergy() {
    if (!patient || !newAllergy.substance.trim()) return
    setSavingAllergy(true)
    const { data } = await supabase.from('patient_allergies').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      substance: newAllergy.substance.trim(), reaction: newAllergy.reaction.trim() || null,
      severity: newAllergy.severity.trim() || null, notes: newAllergy.notes.trim() || null,
    }).select().single()
    setSavingAllergy(false)
    if (data) {
      setAllergies(p => [data as PatientAllergy, ...p])
      setNewAllergy({ substance:'', reaction:'', severity:'', notes:'' })
      setShowAllergyForm(false)
    }
  }

  async function addPrescription() {
    if (!patient) return
    const items = prescriptionItems.filter(it => it.medication_name.trim())
    if (!items.length) return
    setSavingPrescription(true)
    const { data: rx } = await supabase.from('prescriptions').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      guidance: prescriptionGuidance.trim() || null,
    }).select().single()
    if (rx) {
      await supabase.from('prescription_items').insert(items.map((it, i) => ({
        prescription_id: rx.id, medication_name: it.medication_name.trim(),
        dosage: it.dosage.trim() || null, route: it.route.trim() || null,
        frequency: it.frequency.trim() || null, duration: it.duration.trim() || null, sort_order: i,
      })))
      const { data: full } = await supabase.from('prescriptions').select('*, prescription_items(*)').eq('id', rx.id).single()
      if (full) setPrescriptions(p => [full as Prescription & { prescription_items: PrescriptionItem[] }, ...p])
    }
    setSavingPrescription(false)
    setPrescriptionItems([{ medication_name:'', dosage:'', route:'', frequency:'', duration:'' }])
    setPrescriptionGuidance('')
    setShowPrescriptionForm(false)
  }

  function printPrescription(rx: Prescription & { prescription_items: PrescriptionItem[] }) {
    if (!patient || !profile) return
    const text = buildPrescriptionDocument(rx.prescription_items, rx.guidance, patient, profile)
    const w = window.open('', '_blank')
    if (!w) return
    w.document.write(`<pre style="font-family:sans-serif;font-size:14px;white-space:pre-wrap;padding:40px;">${text.replace(/</g, '&lt;')}</pre>`)
    w.document.close(); w.focus(); w.print()
  }

  async function addExam() {
    if (!patient || !newExam.exam_name.trim()) return
    setSavingExam(true)
    const { data } = await supabase.from('medical_exams').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      category: newExam.category.trim() || null, exam_name: newExam.exam_name.trim(),
      institution: newExam.institution.trim() || null, requested_at: newExam.requested_at || null,
      notes: newExam.notes.trim() || null,
    }).select().single()
    setSavingExam(false)
    if (data) {
      setMedExams(p => [data as MedicalExam, ...p])
      setNewExam({ category:'', exam_name:'', institution:'', requested_at: format(new Date(),'yyyy-MM-dd'), notes:'' })
      setShowExamForm(false)
    }
  }

  async function setExamStatus(id: string, status: MedicalExam['status']) {
    const patch: Partial<MedicalExam> = { status }
    if (status === 'revisado') patch.reviewed_at = new Date().toISOString()
    await supabase.from('medical_exams').update(patch).eq('id', id)
    setMedExams(p => p.map(e => e.id === id ? { ...e, ...patch } : e))
  }

  async function toggleExamShared(id: string, shared: boolean) {
    await supabase.from('medical_exams').update({ shared_with_patient: shared }).eq('id', id)
    setMedExams(p => p.map(e => e.id === id ? { ...e, shared_with_patient: shared } : e))
  }

  async function uploadExamResult(examId: string, file: File) {
    if (!patient) return
    setUploadingExamFile(examId)
    const body = new FormData()
    body.append('file', file); body.append('document_type', 'exame'); body.append('exam_id', examId)
    const res = await fetch(`/api/patients/${patient.id}/documents`, { method: 'POST', body })
    setUploadingExamFile(null)
    if (res.ok) {
      const json = await res.json()
      setDocs(p => [json.document as PatientDocument, ...p])
      setExamStatus(examId, 'resultado_disponivel')
    }
  }

  function openMedDocTemplate(id: DocTemplateId) {
    if (!patient || !profile) return
    const lastAppt = appts.find(a => a.status === 'completed')?.appt_date || null
    setMedDocType(id)
    setMedDocText(buildDocument(id, patient, profile, lastAppt, isOdonto || isNurse))
  }

  async function saveMedDocument(shared: boolean) {
    if (!patient || !medDocText.trim()) return
    setSavingMedDocument(true)
    const typeMap: Record<string, MedicalDocument['document_type']> = {
      atestado_medico: 'atestado', relatorio_medico: 'relatorio', encaminhamento_medico: 'declaracao',
      orientacao_medica: 'orientacao', orientacao_pos_procedimento: 'orientacao_pos_procedimento',
    }
    const label = ((isOdonto || isNurse) ? DOC_TEMPLATES_ODONTO[medDocType] : null)?.label || DOC_TEMPLATES[medDocType].label
    const { data } = await supabase.from('medical_documents').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      document_type: typeMap[medDocType] || 'personalizado',
      title: label,
      content: medDocText, shared_with_patient: shared,
    }).select().single()
    setSavingMedDocument(false)
    if (data) setMedDocuments(p => [data as MedicalDocument, ...p])
  }

  function printMedDocText() {
    const w = window.open('', '_blank')
    if (!w) return
    w.document.write(`<pre style="font-family:sans-serif;font-size:14px;white-space:pre-wrap;padding:40px;">${medDocText.replace(/</g, '&lt;')}</pre>`)
    w.document.close(); w.focus(); w.print()
  }

  async function addReferral() {
    if (!patient || !newReferral.destination.trim()) return
    setSavingReferral(true)
    const { data } = await supabase.from('referrals').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      destination: newReferral.destination.trim(), reason: newReferral.reason.trim() || null,
      clinical_summary: newReferral.clinical_summary.trim() || null, guidance: newReferral.guidance.trim() || null,
    }).select().single()
    setSavingReferral(false)
    if (data) {
      setReferrals(p => [data as Referral, ...p])
      setNewReferral({ destination:'', reason:'', clinical_summary:'', guidance:'' })
      setShowReferralForm(false)
    }
  }

  async function setReferralStatus(id: string, status: Referral['status']) {
    await supabase.from('referrals').update({ status }).eq('id', id)
    setReferrals(p => p.map(r => r.id === id ? { ...r, status } : r))
  }

  // ── Painel de Medicina Veterinária ──────────────────────────────────────
  async function createVetTutor() {
    if (!patient || !newVetTutor.name.trim()) return
    setSavingVetTutor(true)
    const { data: tutor } = await supabase.from('vet_tutors').insert({
      professional_id: patient.professional_id, name: newVetTutor.name.trim(),
      cpf: newVetTutor.cpf.trim() || null, phone: newVetTutor.phone.trim() || null,
      whatsapp: newVetTutor.whatsapp.trim() || null, email: newVetTutor.email.trim() || null,
      address: newVetTutor.address.trim() || null, alternative_contacts: newVetTutor.alternative_contacts.trim() || null,
      notes: newVetTutor.notes.trim() || null,
    }).select().single()
    if (tutor) await linkVetTutor((tutor as VetTutor).id)
    setSavingVetTutor(false)
    setShowVetTutorForm(false)
    setNewVetTutor({ name:'', cpf:'', phone:'', whatsapp:'', email:'', address:'', alternative_contacts:'', notes:'' })
  }

  async function linkVetTutor(tutorId: string) {
    if (!patient) return
    const { data: tutor } = await supabase.from('vet_tutors').select('*').eq('id', tutorId).maybeSingle()
    if (!tutor) return
    // vet_tutor_id é atualizado à parte: patients.phone tem unicidade por
    // profissional (professional_id, phone), então dois animais do mesmo
    // tutor não podem compartilhar o mesmo telefone — a cópia do contato do
    // tutor só é aplicada quando não gera conflito (ex.: primeiro animal do
    // tutor, ou telefone ainda não usado por outro animal deste profissional).
    await supabase.from('patients').update({ vet_tutor_id: tutorId }).eq('id', patient.id)
    let appliedPhone = ''
    let appliedEmail = ''
    if (tutor.phone && tutor.phone !== patient.phone) {
      const { error } = await supabase.from('patients').update({ phone: tutor.phone }).eq('id', patient.id)
      if (!error) appliedPhone = tutor.phone
    }
    if (tutor.email && tutor.email !== patient.email) {
      const { error } = await supabase.from('patients').update({ email: tutor.email }).eq('id', patient.id)
      if (!error) appliedEmail = tutor.email
    }
    setVetTutor(tutor as VetTutor)
    setPatient(p => p ? { ...p, vet_tutor_id: tutorId, ...(appliedPhone ? { phone: appliedPhone } : {}), ...(appliedEmail ? { email: appliedEmail } : {}) } : p)
    const { data: others } = await supabase.from('patients').select('id, name, birth_date').eq('vet_tutor_id', tutorId).neq('id', patient.id)
    setVetTutorAnimals((others || []) as Patient[])
    setSelectedExistingTutorId('')
  }

  async function saveVetAnimal() {
    if (!patient) return
    setSavingVetAnimal(true)
    const payload = {
      patient_id: patient.id, professional_id: patient.professional_id,
      species: vetAnimalForm.species.trim(), breed: vetAnimalForm.breed.trim() || null,
      sex: vetAnimalForm.sex, color: vetAnimalForm.color.trim() || null, size: vetAnimalForm.size.trim() || null,
      microchip_number: vetAnimalForm.microchip_number.trim() || null,
      is_neutered: vetAnimalForm.is_neutered, neutered_at: vetAnimalForm.is_neutered ? (vetAnimalForm.neutered_at || null) : null,
      preexisting_conditions: vetAnimalForm.preexisting_conditions.trim() || null,
    }
    const { data } = vetAnimal
      ? await supabase.from('vet_animals').update(payload).eq('id', vetAnimal.id).select().single()
      : await supabase.from('vet_animals').insert(payload).select().single()
    setSavingVetAnimal(false)
    if (data) setVetAnimal(data as VetAnimal)
  }

  async function addVetProcedure() {
    if (!patient || !newVetProcedure.procedure_name.trim()) return
    setSavingVetProcedure(true)
    const { data } = await supabase.from('vet_procedures').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      procedure_name: newVetProcedure.procedure_name.trim(), procedure_type: newVetProcedure.procedure_type,
      indication: newVetProcedure.indication.trim() || null, procedure_date: newVetProcedure.procedure_date,
      materials_used: newVetProcedure.materials_used.trim() || null, medications_used: newVetProcedure.medications_used.trim() || null,
      anesthesia: newVetProcedure.anesthesia.trim() || null, post_op_guidance: newVetProcedure.post_op_guidance.trim() || null,
      notes: newVetProcedure.notes.trim() || null,
    }).select().single()
    setSavingVetProcedure(false)
    if (data) {
      setVetProcedures(p => [data as VetProcedure, ...p])
      setNewVetProcedure({ procedure_name:'', procedure_type:'procedimento', indication:'', procedure_date: format(new Date(),'yyyy-MM-dd'), materials_used:'', medications_used:'', anesthesia:'', post_op_guidance:'', notes:'' })
      setShowVetProcedureForm(false)
    }
  }

  async function addVetConsultation() {
    if (!patient) return
    setSavingVetConsultation(true)
    const { data } = await supabase.from('vet_consultations').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      procedure_id: newVetConsultation.procedure_id || null,
      visit_reason: newVetConsultation.visit_reason.trim() || null, chief_complaint: newVetConsultation.chief_complaint.trim() || null,
      anamnesis: newVetConsultation.anamnesis.trim() || null, feeding_history: newVetConsultation.feeding_history.trim() || null,
      surgical_history: newVetConsultation.surgical_history.trim() || null, behavior_notes: newVetConsultation.behavior_notes.trim() || null,
      physical_exam: newVetConsultation.physical_exam.trim() || null, clinical_signs: newVetConsultation.clinical_signs.trim() || null,
      diagnostic_hypotheses: newVetConsultation.diagnostic_hypotheses.trim() || null, diagnosis: newVetConsultation.diagnosis.trim() || null,
      conduct: newVetConsultation.conduct.trim() || null, treatment: newVetConsultation.treatment.trim() || null,
      guidance: newVetConsultation.guidance.trim() || null, recommended_return: newVetConsultation.recommended_return.trim() || null,
      notes: newVetConsultation.notes.trim() || null,
    }).select().single()
    setSavingVetConsultation(false)
    if (data) {
      setVetConsultations(p => [data as VetConsultation, ...p])
      setNewVetConsultation({ visit_reason:'', chief_complaint:'', anamnesis:'', feeding_history:'', surgical_history:'', behavior_notes:'', physical_exam:'', clinical_signs:'', diagnostic_hypotheses:'', diagnosis:'', conduct:'', treatment:'', guidance:'', recommended_return:'', notes:'', procedure_id:'' })
      setShowVetConsultationForm(false)
    }
  }

  async function addVetEvaluation() {
    if (!patient) return
    setSavingVetEval(true)
    const { data } = await supabase.from('vet_clinical_evaluations').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      weight_kg: newVetEval.weight_kg ? Number(newVetEval.weight_kg) : null,
      temperature_c: newVetEval.temperature_c ? Number(newVetEval.temperature_c) : null,
      heart_rate: newVetEval.heart_rate ? Number(newVetEval.heart_rate) : null,
      respiratory_rate: newVetEval.respiratory_rate ? Number(newVetEval.respiratory_rate) : null,
      hydration_status: newVetEval.hydration_status.trim() || null, mucous_membranes: newVetEval.mucous_membranes.trim() || null,
      body_condition_score: newVetEval.body_condition_score.trim() || null,
      dermatological_assessment: newVetEval.dermatological_assessment.trim() || null,
      dental_assessment: newVetEval.dental_assessment.trim() || null, nutritional_assessment: newVetEval.nutritional_assessment.trim() || null,
      other_parameters: newVetEval.other_parameters.trim() || null, notes: newVetEval.notes.trim() || null,
    }).select().single()
    setSavingVetEval(false)
    if (data) {
      setVetEvaluations(p => [...p, data as VetClinicalEvaluation])
      setNewVetEval({ weight_kg:'', temperature_c:'', heart_rate:'', respiratory_rate:'', hydration_status:'', mucous_membranes:'', body_condition_score:'', dermatological_assessment:'', dental_assessment:'', nutritional_assessment:'', other_parameters:'', notes:'' })
      setShowVetEvalForm(false)
    }
  }

  async function addVetPreventive() {
    if (!patient || !newVetPreventive.product_name.trim()) return
    setSavingVetPreventive(true)
    const { data } = await supabase.from('vet_preventive_care').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      category: newVetPreventive.category, product_name: newVetPreventive.product_name.trim(),
      manufacturer: newVetPreventive.manufacturer.trim() || null, batch_number: newVetPreventive.batch_number.trim() || null,
      expiry_date: newVetPreventive.expiry_date || null, application_date: newVetPreventive.application_date,
      dose: newVetPreventive.dose.trim() || null, route: newVetPreventive.route.trim() || null,
      next_due_date: newVetPreventive.next_due_date || null, notes: newVetPreventive.notes.trim() || null,
    }).select().single()
    setSavingVetPreventive(false)
    if (data) {
      setVetPreventiveCare(p => [data as VetPreventiveCare, ...p])
      setNewVetPreventive({ category:'vacina', product_name:'', manufacturer:'', batch_number:'', expiry_date:'', application_date: format(new Date(),'yyyy-MM-dd'), dose:'', route:'', next_due_date:'', notes:'' })
      setShowVetPreventiveForm(false)
    }
  }

  async function markEntryViewed(id: string) {
    await supabase.from('journey_entries').update({ viewed_at: new Date().toISOString() }).eq('id', id)
    setMedJourneyEntries(p => p.map(e => e.id === id ? { ...e, viewed_at: new Date().toISOString() } : e))
  }

  async function saveEntryNote(id: string, note: string) {
    await supabase.from('journey_entries').update({ professional_note: note || null }).eq('id', id)
    setMedJourneyEntries(p => p.map(e => e.id === id ? { ...e, professional_note: note || null } : e))
  }

  // ── Painel de Odontologia ────────────────────────────────────────────────
  async function saveDentalForm() {
    if (!patient) return
    setSavingDentalForm(true)
    await supabase.from('patients').update({
      dental_chief_complaint: dentalForm.dental_chief_complaint.trim() || null,
      dental_history: dentalForm.dental_history.trim() || null,
      dental_relevant_habits: dentalForm.dental_relevant_habits.trim() || null,
      dental_anamnesis_notes: dentalForm.dental_anamnesis_notes.trim() || null,
    }).eq('id', patient.id)
    setSavingDentalForm(false)
  }

  async function addProcedure() {
    if (!patient || !newProcedure.name.trim()) return
    setSavingProcedure(true)
    const { data } = await supabase.from('dental_procedures').insert({
      professional_id: patient.professional_id, name: newProcedure.name.trim(),
      category: newProcedure.category.trim() || null,
      estimated_duration_min: newProcedure.estimated_duration_min ? Number(newProcedure.estimated_duration_min) : null,
      default_value: newProcedure.default_value ? Number(newProcedure.default_value) : null,
      materials: newProcedure.materials.trim() || null, notes: newProcedure.notes.trim() || null,
    }).select().single()
    setSavingProcedure(false)
    if (data) {
      setDentalProcedures(p => [...p, data as DentalProcedure].sort((a,b)=>a.name.localeCompare(b.name)))
      setNewProcedure({ name:'', category:'', estimated_duration_min:'', default_value:'', materials:'', notes:'' })
      setShowProcedureForm(false)
    }
  }

  async function addToothRecord() {
    if (!patient || !selectedTooth) return
    setSavingToothRecord(true)
    const { data } = await supabase.from('dental_tooth_records').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      tooth_code: selectedTooth, face: newToothRecord.face || null,
      condition_type: newToothRecord.condition_type.trim() || 'Outro', status: newToothRecord.status,
      notes: newToothRecord.notes.trim() || null,
    }).select().single()
    setSavingToothRecord(false)
    if (data) {
      setToothRecords(p => [data as DentalToothRecord, ...p])
      setNewToothRecord({ face:'', condition_type:'Cárie', status:'identificada', notes:'' })
    }
  }

  async function addPlan() {
    if (!patient) return
    setSavingPlan(true)
    const { data } = await supabase.from('dental_treatment_plans').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      title: newPlan.title.trim() || null, notes: newPlan.notes.trim() || null,
    }).select('*, dental_treatment_items(*)').single()
    setSavingPlan(false)
    if (data) {
      setDentalPlans(p => [data as DentalTreatmentPlan & { dental_treatment_items: DentalTreatmentItem[] }, ...p])
      setNewPlan({ title:'', notes:'' })
      setShowPlanForm(false)
    }
  }

  async function setPlanStatus(id: string, status: DentalTreatmentPlan['status']) {
    await supabase.from('dental_treatment_plans').update({ status }).eq('id', id)
    setDentalPlans(p => p.map(pl => pl.id === id ? { ...pl, status } : pl))
  }

  async function addPlanItem(planId: string) {
    if (!newPlanItem.procedure_name.trim() && !newPlanItem.procedure_id) return
    const proc = dentalProcedures.find(pr => pr.id === newPlanItem.procedure_id)
    const { data } = await supabase.from('dental_treatment_items').insert({
      treatment_plan_id: planId,
      tooth_code: newPlanItem.tooth_code.trim() || null,
      face: newPlanItem.face || null,
      procedure_id: newPlanItem.procedure_id || null,
      procedure_name: proc?.name || newPlanItem.procedure_name.trim(),
      priority: newPlanItem.priority.trim() || null,
      estimated_value: newPlanItem.estimated_value ? Number(newPlanItem.estimated_value) : (proc?.default_value ?? null),
    }).select().single()
    if (data) {
      setDentalPlans(p => p.map(pl => pl.id === planId ? { ...pl, dental_treatment_items: [...pl.dental_treatment_items, data as DentalTreatmentItem] } : pl))
      setNewPlanItem({ tooth_code:'', face:'', procedure_id:'', procedure_name:'', priority:'', estimated_value:'' })
      setAddingItemToPlan(null)
    }
  }

  async function setPlanItemStatus(planId: string, itemId: string, status: DentalTreatmentItem['status']) {
    await supabase.from('dental_treatment_items').update({ status }).eq('id', itemId)
    setDentalPlans(p => p.map(pl => pl.id === planId ? { ...pl, dental_treatment_items: pl.dental_treatment_items.map(it => it.id === itemId ? { ...it, status } : it) } : pl))
  }

  async function addBudget() {
    if (!patient) return
    setSavingBudget(true)
    const { data } = await supabase.from('dental_budgets').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      title: newBudget.title.trim() || null, treatment_plan_id: newBudget.treatment_plan_id || null,
      payment_terms: newBudget.payment_terms.trim() || null,
      discount_value: newBudget.discount_value ? Number(newBudget.discount_value) : 0,
      discount_percent: newBudget.discount_percent ? Number(newBudget.discount_percent) : 0,
      valid_until: newBudget.valid_until || null,
    }).select('*, dental_budget_items(*)').single()
    setSavingBudget(false)
    if (data) {
      setDentalBudgets(p => [data as DentalBudget & { dental_budget_items: DentalBudgetItem[] }, ...p])
      setNewBudget({ title:'', treatment_plan_id:'', payment_terms:'', discount_value:'', discount_percent:'', valid_until:'' })
      setShowBudgetForm(false)
    }
  }

  async function addBudgetItem(budgetId: string) {
    if (!newBudgetItem.procedure_name.trim()) return
    const { data } = await supabase.from('dental_budget_items').insert({
      budget_id: budgetId, procedure_name: newBudgetItem.procedure_name.trim(),
      tooth_code: newBudgetItem.tooth_code.trim() || null, face: newBudgetItem.face || null,
      quantity: Number(newBudgetItem.quantity) || 1, unit_value: Number(newBudgetItem.unit_value) || 0,
    }).select().single()
    if (data) {
      setDentalBudgets(p => p.map(b => b.id === budgetId ? { ...b, dental_budget_items: [...b.dental_budget_items, data as DentalBudgetItem] } : b))
      setNewBudgetItem({ procedure_name:'', tooth_code:'', face:'', quantity:'1', unit_value:'' })
      setAddingItemToBudget(null)
    }
  }

  // status do orçamento é independente do status dos procedimentos: nunca
  // altera dental_treatment_items ao aprovar/recusar (spec seção 10).
  async function setBudgetStatus(id: string, status: DentalBudget['status']) {
    const patch: Partial<DentalBudget> = { status }
    if (status === 'aprovado' || status === 'recusado') patch.decision_at = new Date().toISOString()
    await supabase.from('dental_budgets').update(patch).eq('id', id)
    setDentalBudgets(p => p.map(b => b.id === id ? { ...b, ...patch } : b))
  }

  async function toggleBudgetShared(id: string, shared: boolean) {
    await supabase.from('dental_budgets').update({ shared_with_patient: shared, status: shared ? 'enviado' : 'elaborado' }).eq('id', id)
    setDentalBudgets(p => p.map(b => b.id === id ? { ...b, shared_with_patient: shared, status: shared ? 'enviado' : 'elaborado' } : b))
  }

  function printBudget(budget: DentalBudget & { dental_budget_items: DentalBudgetItem[] }) {
    if (!patient || !profile) return
    const text = buildBudgetDocument(budget, budget.dental_budget_items, patient, profile)
    const w = window.open('', '_blank')
    if (!w) return
    w.document.write(`<pre style="font-family:sans-serif;font-size:14px;white-space:pre-wrap;padding:40px;">${text.replace(/</g, '&lt;')}</pre>`)
    w.document.close(); w.focus(); w.print()
  }

  async function addDentalConsultation() {
    if (!patient) return
    setSavingDentalConsultation(true)
    const { data } = await supabase.from('dental_consultations').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      chief_complaint: newDentalConsultation.chief_complaint.trim() || null,
      teeth_examined: newDentalConsultation.teeth_examined.trim() || null,
      procedures_performed: newDentalConsultation.procedures_performed.trim() || null,
      materials_used: newDentalConsultation.materials_used.trim() || null,
      conduct: newDentalConsultation.conduct.trim() || null,
      guidance: newDentalConsultation.guidance.trim() || null,
      next_steps: newDentalConsultation.next_steps.trim() || null,
    }).select().single()
    setSavingDentalConsultation(false)
    if (data) {
      setDentalConsultations(p => [data as DentalConsultation, ...p])
      setNewDentalConsultation({ chief_complaint:'', teeth_examined:'', procedures_performed:'', materials_used:'', conduct:'', guidance:'', next_steps:'' })
      setShowDentalConsultationForm(false)
    }
  }

  async function uploadDentalImage(file: File) {
    if (!patient) return
    setUploadingDentalImage(true)
    const body = new FormData()
    body.append('file', file)
    body.append('image_type', newImageMeta.image_type)
    if (newImageMeta.tooth_code) body.append('tooth_code', newImageMeta.tooth_code)
    if (newImageMeta.region) body.append('region', newImageMeta.region)
    if (newImageMeta.notes) body.append('notes', newImageMeta.notes)
    const res = await fetch(`/api/patients/${patient.id}/dental-images`, { method: 'POST', body })
    setUploadingDentalImage(false)
    if (res.ok) {
      const json = await res.json()
      setDentalImages(p => [json.image as DentalImage, ...p])
    }
  }

  async function viewDentalImage(id: string) {
    const res = await fetch(`/api/patients/dental-images/${id}/signed-url`)
    if (res.ok) { const json = await res.json(); window.open(json.url, '_blank') }
  }

  function toggleCompareImage(id: string) {
    setCompareImages(p => p.includes(id) ? p.filter(x => x !== id) : p.length >= 2 ? [p[1], id] : [...p, id])
  }

  async function createWorkoutPlan() {
    if (!patient) return
    setCreatingWorkoutPlan(true)
    const { data } = await supabase.from('workout_plans').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      title: `${isFisio ? 'Plano de exercícios domiciliares' : 'Plano de treino'} ${format(new Date(), 'dd/MM/yyyy')}`,
    }).select().single()
    setCreatingWorkoutPlan(false)
    if (data) router.push(`/dashboard/pacientes/${patient.id}/treino/${data.id}`)
  }

  async function createMealPlan() {
    if (!patient) return
    setCreatingPlan(true)
    const { data } = await supabase.from('meal_plans').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      title: `Plano alimentar ${format(new Date(), 'dd/MM/yyyy')}`,
    }).select().single()
    setCreatingPlan(false)
    if (data) router.push(`/dashboard/pacientes/${patient.id}/plano-alimentar/${data.id}`)
  }

  async function addRecord() {
    if (!patient) return
    if (!newRecord.themes_worked.trim() && !newRecord.evolution.trim() && !newRecord.objectives.trim() && !newRecord.clinical_notes.trim() && !newRecord.agreements.trim()) return
    setSavingRecord(true)
    const { data } = await supabase.from('clinical_records').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      themes_worked: newRecord.themes_worked.trim() || null,
      evolution: newRecord.evolution.trim() || null,
      objectives: newRecord.objectives.trim() || null,
      clinical_notes: newRecord.clinical_notes.trim() || null,
      agreements: newRecord.agreements.trim() || null,
    }).select().single()
    setSavingRecord(false)
    if (data) {
      setRecords(p => [data as ClinicalRecord, ...p])
      setNewRecord({ themes_worked:'', evolution:'', objectives:'', clinical_notes:'', agreements:'' })
      setShowRecordForm(false)
    }
  }

  async function addPrivNote() {
    if (!patient || !newPrivNote.trim()) return
    setSavingPrivNote(true)
    const { data } = await supabase.from('private_notes').insert({
      patient_id: patient.id, professional_id: patient.professional_id, content: newPrivNote.trim(),
    }).select().single()
    setSavingPrivNote(false)
    if (data) { setPrivNotes(p => [data as PrivateNote, ...p]); setNewPrivNote('') }
  }

  async function deletePrivNote(id: string) {
    await supabase.from('private_notes').delete().eq('id', id)
    setPrivNotes(p => p.filter(n => n.id !== id))
  }

  async function createJourney() {
    setCreatingJourney(true); setJourneyErr('')
    const vMethod = (isMed || isOdonto || isVet) ? 'contact_code' : (patient!.birth_date ? 'birth_date' : 'phone_last4')
    const res = await fetch('/api/jornada/create', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ patient_id: patient!.id, verification_method: vMethod }),
    })
    const json = await res.json()
    setCreatingJourney(false)
    if (!res.ok) { setJourneyErr(json.error || 'Erro ao criar Jornada.'); return }
    setJourney(json.journey)
  }

  function openTemplate(id: DocTemplateId) {
    if (!patient || !profile) return
    const lastAppt = appts.find(a => a.status === 'completed')?.appt_date || null
    setDocTemplateId(id)
    setDocTemplateText(buildDocument(id, patient, profile, lastAppt))
    setDocCopied(false)
  }

  async function copyTemplate() {
    await navigator.clipboard.writeText(docTemplateText)
    setDocCopied(true)
    setTimeout(() => setDocCopied(false), 2500)
  }

  function printTemplate() {
    const w = window.open('', '_blank')
    if (!w) return
    w.document.write(`<pre style="font-family:sans-serif;font-size:14px;white-space:pre-wrap;padding:40px;">${docTemplateText.replace(/</g, '&lt;')}</pre>`)
    w.document.close()
    w.focus()
    w.print()
  }

  async function uploadDoc(file: File) {
    if (!patient) return
    setUploading(true)
    const body = new FormData()
    body.append('file', file)
    body.append('document_type', docType)
    await fetch(`/api/patients/${patient.id}/documents`, { method: 'POST', body })
    await load()
    setUploading(false)
  }

  async function openDoc(docId: string) {
    const res = await fetch(`/api/patients/documents/${docId}/signed-url`)
    const json = await res.json()
    if (json.url) window.open(json.url, '_blank')
  }

  // Rótulos do bloco de prontuário/acompanhamento, trocados conforme a
  // categoria profissional — mesma estrutura de dados (clinical_records),
  // vocabulário diferente. "Conduta médica/prescrição" só para quem é
  // médico (Nutrólogo); Nutricionista nunca vê esse rótulo.
  const recordLabels = isNutri
    ? {
        sectionTitle: 'Acompanhamento nutricional', followUpTitle: 'Situação do acompanhamento',
        objectivesLabel: 'Objetivos do acompanhamento', objectivesHint: 'Visão geral do que está sendo trabalhado (ex.: emagrecimento, reeducação alimentar).',
        recordTitle: 'Prontuário', themesLabel: 'Observações da consulta', themesHint: 'Como foi a consulta, o que foi avaliado.',
        notesLabel: isNutrolog ? 'Conduta médica / prescrição' : 'Conduta nutricional',
        notesHint: isNutrolog ? 'Orientações médicas, prescrição, exames solicitados.' : 'Orientações nutricionais dadas na consulta.',
      }
    : isPersonal
    ? {
        sectionTitle: 'Acompanhamento do treino', followUpTitle: 'Situação do acompanhamento',
        objectivesLabel: 'Objetivos do treino', objectivesHint: 'Visão geral do que está sendo trabalhado (ex.: hipertrofia, emagrecimento, condicionamento).',
        recordTitle: 'Registro de sessões', themesLabel: 'Observações da sessão de treino', themesHint: 'Como foi a sessão, o que foi trabalhado.',
        notesLabel: 'Orientações de treino', notesHint: 'Orientações dadas ao aluno na sessão.',
      }
    : isFisio
    ? {
        sectionTitle: 'Acompanhamento fisioterapêutico', followUpTitle: 'Situação do acompanhamento',
        objectivesLabel: 'Objetivos do tratamento', objectivesHint: 'Visão geral do que está sendo trabalhado no tratamento.',
        recordTitle: 'Evolução por sessão', themesLabel: 'Procedimentos e exercícios realizados', themesHint: 'O que foi feito na sessão (procedimentos, exercícios executados, resposta do paciente).',
        notesLabel: 'Próximas condutas', notesHint: 'Observações profissionais e condutas para as próximas sessões.',
      }
    : isFono
    ? {
        sectionTitle: 'Acompanhamento fonoaudiológico', followUpTitle: 'Situação do acompanhamento',
        objectivesLabel: 'Objetivos terapêuticos', objectivesHint: 'Visão geral do que está sendo trabalhado no acompanhamento fonoaudiológico.',
        recordTitle: 'Evolução por sessão', themesLabel: 'Atividades e habilidades trabalhadas', themesHint: 'O que foi feito na sessão (atividades realizadas, habilidades trabalhadas, desempenho observado).',
        notesLabel: 'Orientações para continuidade', notesHint: 'Dificuldades observadas e orientações profissionais para as próximas sessões.',
      }
    : isTO
    ? {
        sectionTitle: 'Acompanhamento de terapia ocupacional', followUpTitle: 'Situação do acompanhamento',
        objectivesLabel: 'Objetivos terapêuticos', objectivesHint: 'Visão geral do que está sendo trabalhado no acompanhamento ocupacional.',
        recordTitle: 'Evolução por sessão', themesLabel: 'Atividades e habilidades trabalhadas', themesHint: 'O que foi feito na sessão (atividades realizadas, nível de participação e assistência, respostas observadas).',
        notesLabel: 'Observações profissionais e orientações', notesHint: 'Dificuldades observadas e orientações para a continuidade do acompanhamento.',
      }
    : isMed
    ? {
        sectionTitle: 'Contato e acompanhamento', followUpTitle: 'Situação do acompanhamento',
        objectivesLabel: 'Objetivos do acompanhamento', objectivesHint: 'Visão geral do que está sendo acompanhado (ex.: controle de doença crônica).',
        recordTitle: 'Notas rápidas', themesLabel: 'Observações rápidas', themesHint: 'Anotação rápida fora de uma consulta formal — o prontuário completo fica na seção "Prontuário médico" abaixo.',
        notesLabel: 'Observações', notesHint: 'Observações adicionais.',
      }
    : isInteg
    ? {
        sectionTitle: 'Contato e acompanhamento', followUpTitle: 'Situação do acompanhamento',
        objectivesLabel: 'O que estamos cuidando', objectivesHint: 'Visão geral do que a pessoa busca nas sessões (ex.: dormir melhor, lidar com a ansiedade junto com o tratamento dela).',
        recordTitle: 'Evolução por sessão', themesLabel: 'Como foi a sessão', themesHint: 'O que a pessoa trouxe e como ela saiu. A prática, os pontos e o bem-estar ficam no "Registro de prática por sessão".',
        notesLabel: 'Próximos passos', notesHint: 'O que retomar na próxima sessão.',
      }
    : isVet
    ? {
        sectionTitle: 'Contato e acompanhamento', followUpTitle: 'Situação do acompanhamento',
        objectivesLabel: 'Objetivos do acompanhamento', objectivesHint: 'Visão geral do que está sendo acompanhado (ex.: tratamento em andamento, pós-operatório).',
        recordTitle: 'Notas rápidas', themesLabel: 'Observações rápidas', themesHint: 'Anotação rápida fora de uma consulta formal — o prontuário completo fica na seção "Prontuário veterinário" abaixo.',
        notesLabel: 'Observações', notesHint: 'Observações adicionais.',
      }
    : {
        sectionTitle: 'Contato de emergência e acompanhamento', followUpTitle: 'Situação do acompanhamento',
        objectivesLabel: 'Objetivos terapêuticos', objectivesHint: 'Visão geral do que está sendo trabalhado no acompanhamento.',
        recordTitle: 'Prontuário clínico', themesLabel: 'Síntese da sessão', themesHint: 'Como foi a sessão, temas trabalhados.',
        notesLabel: 'Procedimentos', notesHint: 'Técnicas/abordagens utilizadas.',
      }

  if (loading || !patient) return <div style={{ minHeight:'100vh', background:T.off }} />

  return (
    <div style={{ minHeight:'100vh', background:T.off, fontFamily:T.fontSans }}>
      <GlobalStyles/>
      <div style={{ background:T.white, borderBottom:`1px solid ${T.nude}`, padding:'0 24px', position:'sticky', top:0, zIndex:10 }}>
        <div style={{ maxWidth:1080, margin:'0 auto', height:60, display:'flex', alignItems:'center', gap:16 }}>
          <Link href="/dashboard/pacientes" style={{ display:'flex', alignItems:'center', gap:6, fontSize:13, color:T.muted, textDecoration:'none', fontWeight:500 }}>
            <ArrowLeft size={15}/> Pacientes
          </Link>
        </div>
      </div>

      <div style={{ maxWidth:860, margin:'0 auto', padding:'32px 24px 64px', display:'flex', flexDirection:'column', gap:24 }}>
        <div style={{ display:'flex', alignItems:'center', gap:16 }}>
          <div style={{ width:56, height:56, borderRadius:'50%', background:T.sageG, display:'flex', alignItems:'center', justifyContent:'center', fontWeight:700, color:T.sage, fontSize:22 }}>
            {patient.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <h1 style={{ fontFamily:T.fontSerif, fontSize:26, color:T.dark, margin:0 }}>{discreet ? maskName(patient.name) : patient.name}</h1>
            <p style={{ fontSize:13, color:T.muted, margin:0 }}>{patient.phone}{patient.email ? ` · ${patient.email}` : ''}{patient.birth_date ? ` · nasc. ${format(new Date(patient.birth_date+'T12:00'),'dd/MM/yyyy')}` : ''}</p>
          </div>
          {patient.status === 'archived' && <Badge color="amber">Arquivado</Badge>}
          {(isPsych || isNutri || isPersonal || isFisio || isFono || isTO || isMed || isOdonto || isVet || isInteg) && <Badge color={FOLLOW_UP_LABELS[followUp].color}>{FOLLOW_UP_LABELS[followUp].label}</Badge>}
        </div>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px' }}>Dados para recibo</h2>
          <div style={{ display:'flex', gap:14, alignItems:'flex-end', flexWrap:'wrap' }}>
            <div style={{ flex:'1 1 200px' }}>
              <Input label="CPF (opcional)" value={cpf} onChange={setCpf} placeholder="000.000.000-00"/>
            </div>
            <Btn size="sm" onClick={saveCpf} loading={savingCpf}>Salvar</Btn>
          </div>
        </section>

        {/* Seções clínicas — painéis de Psicologia, Nutrição/Nutrologia, Personal, Fisioterapia, Fonoaudiologia, Terapia Ocupacional e Medicina */}
        {(isPsych || isNutri || isPersonal || isFisio || isFono || isTO || isMed || isOdonto || isVet || isInteg) && <>
        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px', display:'flex', alignItems:'center', gap:8 }}>
            <Phone size={17} color={T.sage}/> {recordLabels.sectionTitle}
          </h2>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14, marginBottom:14 }}>
            <Input label="Contato de emergência — nome" value={emName} onChange={setEmName}/>
            <Input label="Contato de emergência — telefone" value={emPhone} onChange={setEmPhone}/>
          </div>
          <div style={{ marginBottom:14 }}>
            <label style={{ fontSize:12, fontWeight:700, color:T.muted, display:'block', marginBottom:6 }}>{recordLabels.followUpTitle}</label>
            <select value={followUp} onChange={e=>setFollowUp(e.target.value as any)}
              style={{ padding:'10px 14px', fontSize:13, border:`1px solid ${T.nude}`, borderRadius:T.r10, background:T.off, color:T.dark, fontFamily:T.fontSans }}>
              <option value="active">Em acompanhamento</option>
              <option value="paused">Pausado</option>
              <option value="ended">Encerrado</option>
            </select>
          </div>
          <div style={{ marginBottom:14 }}>
            <Input label={recordLabels.objectivesLabel} value={goals} onChange={setGoals} rows={3} hint={recordLabels.objectivesHint}/>
          </div>
          <Btn size="sm" onClick={saveExtra} loading={savingExtra}>Salvar</Btn>
        </section>

        {/* Para a próxima sessão — vem do registro mais recente */}
        {records.length > 0 && (records[0].objectives || records[0].agreements) && (
          <section style={{ background:T.limeL, border:`1px solid ${T.limeB}`, borderRadius:T.r20, padding:'18px 24px' }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:16, color:T.lime, margin:'0 0 8px' }}>Para a próxima sessão</h2>
            {records[0].agreements && <p style={{ fontSize:13, color:T.dark, margin:'0 0 4px' }}><b>Combinados:</b> {records[0].agreements}</p>}
            {records[0].objectives && <p style={{ fontSize:13, color:T.dark, margin:0 }}><b>Retomar:</b> {records[0].objectives}</p>}
          </section>
        )}

        {/* Prontuário */}
        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <ClipboardList size={17} color={T.sage}/> {recordLabels.recordTitle} ({records.length})
            </h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowRecordForm(v=>!v)}>{showRecordForm ? 'Cancelar' : 'Novo registro'}</Btn>
          </div>
          <p style={{ fontSize:12, color:T.muted, margin:'0 0 14px' }}>Documentação profissional do acompanhamento. Não é a mesma coisa que as anotações privativas abaixo.</p>
          {showRecordForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16, display:'flex', flexDirection:'column', gap:10 }}>
              <Input label={recordLabels.themesLabel} value={newRecord.themes_worked} onChange={v=>setNewRecord(r=>({...r,themes_worked:v}))} rows={2} hint={recordLabels.themesHint}/>
              <Input label={recordLabels.notesLabel} value={newRecord.clinical_notes} onChange={v=>setNewRecord(r=>({...r,clinical_notes:v}))} rows={2} hint={recordLabels.notesHint}/>
              <Input label="Combinados" value={newRecord.agreements} onChange={v=>setNewRecord(r=>({...r,agreements:v}))} rows={2} hint="O que ficou acertado com o paciente — um por linha."/>
              <Input label="Para retomar na próxima" value={newRecord.objectives} onChange={v=>setNewRecord(r=>({...r,objectives:v}))} rows={2} hint="O que não terminou e precisa voltar na consulta seguinte — um por linha."/>
              <Input label="Evolução" value={newRecord.evolution} onChange={v=>setNewRecord(r=>({...r,evolution:v}))} rows={2}/>
              <Btn size="sm" onClick={addRecord} loading={savingRecord}>Salvar registro</Btn>
            </div>
          )}
          {!records.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum registro de prontuário ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
              {records.map(r => (
                <div key={r.id} style={{ borderLeft:`3px solid ${T.sageP}`, paddingLeft:14 }}>
                  <p style={{ fontSize:12, fontWeight:700, color:T.sage, margin:'0 0 4px' }}>{format(new Date(r.session_date+'T12:00'), "dd 'de' MMM yyyy", { locale: ptBR })}</p>
                  {r.themes_worked && <p style={{ fontSize:13, color:T.dark, margin:'0 0 4px' }}><b>{recordLabels.themesLabel}:</b> {r.themes_worked}</p>}
                  {r.clinical_notes && <p style={{ fontSize:13, color:T.dark, margin:'0 0 4px' }}><b>{recordLabels.notesLabel}:</b> {r.clinical_notes}</p>}
                  {r.agreements && <p style={{ fontSize:13, color:T.dark, margin:'0 0 4px' }}><b>Combinados:</b> {r.agreements}</p>}
                  {r.objectives && <p style={{ fontSize:13, color:T.dark, margin:'0 0 4px' }}><b>Para retomar:</b> {r.objectives}</p>}
                  {r.evolution && <p style={{ fontSize:13, color:T.mid, margin:0, fontStyle:'italic' }}>{r.evolution}</p>}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Anotações privativas — nunca misturadas com o prontuário acima */}
        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24, border:`1px dashed ${T.nude}` }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 6px', display:'flex', alignItems:'center', gap:8 }}>
            <Lock size={17} color={T.muted}/> Anotações privativas ({privNotes.length})
          </h2>
          <p style={{ fontSize:12, color:T.muted, margin:'0 0 14px' }}>Acesso restrito a você. Nunca aparece para o paciente, na Jornada ou em relatórios compartilhados.</p>
          <div style={{ display:'flex', gap:8, marginBottom:16 }}>
            <input value={newPrivNote} onChange={e=>setNewPrivNote(e.target.value)} placeholder="Adicionar anotação privativa..."
              style={{ flex:1, padding:'10px 14px', fontSize:13, border:`1px solid ${T.nude}`, borderRadius:T.r10 }}/>
            <Btn size="sm" onClick={addPrivNote} loading={savingPrivNote}>Adicionar</Btn>
          </div>
          {!privNotes.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhuma anotação privativa ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {privNotes.map(n => (
                <div key={n.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', gap:10, padding:'10px 0', borderBottom:`1px solid ${T.nude}` }}>
                  <div>
                    <p style={{ fontSize:13, color:T.dark, margin:0 }}>{n.content}</p>
                    <p style={{ fontSize:11, color:T.muted, margin:'3px 0 0' }}>{format(new Date(n.created_at), 'dd/MM/yyyy HH:mm')}</p>
                  </div>
                  <button onClick={()=>deletePrivNote(n.id)} style={{ background:'none', border:'none', cursor:'pointer', color:T.red, flexShrink:0 }}><Trash2 size={14}/></button>
                </div>
              ))}
            </div>
          )}
        </section>
        </>}

        {/* Seções exclusivas do painel de Nutrição/Nutrologia */}
        {isNutri && <>
        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px' }}>Anamnese e perfil nutricional</h2>
          <Input label="Histórico de saúde" value={nutriForm.health_history} onChange={v=>setNutriForm(f=>({...f,health_history:v}))} rows={2}/>
          <Input label="Histórico nutricional" value={nutriForm.nutrition_history} onChange={v=>setNutriForm(f=>({...f,nutrition_history:v}))} rows={2}/>
          <Input label="Hábitos alimentares" value={nutriForm.food_habits} onChange={v=>setNutriForm(f=>({...f,food_habits:v}))} rows={2}/>
          <Input label="Rotina" value={nutriForm.routine_notes} onChange={v=>setNutriForm(f=>({...f,routine_notes:v}))} rows={2}/>
          <Input label="Restrições alimentares" value={nutriForm.food_restrictions} onChange={v=>setNutriForm(f=>({...f,food_restrictions:v}))} rows={2}/>
          <Input label="Alergias e intolerâncias" value={nutriForm.allergies_intolerances} onChange={v=>setNutriForm(f=>({...f,allergies_intolerances:v}))} rows={2}/>
          <Input label="Preferências alimentares" value={nutriForm.food_preferences} onChange={v=>setNutriForm(f=>({...f,food_preferences:v}))} rows={2}/>
          <Input label="Medicamentos e suplementos informados" value={nutriForm.medications_supplements} onChange={v=>setNutriForm(f=>({...f,medications_supplements:v}))} rows={2}/>
          <Input label="Objetivos" value={nutriForm.nutrition_objectives} onChange={v=>setNutriForm(f=>({...f,nutrition_objectives:v}))} rows={2}/>
          <Btn size="sm" onClick={saveNutriForm} loading={savingNutri}>Salvar anamnese</Btn>
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <Ruler size={17} color={T.sage}/> Avaliação antropométrica ({evaluations.length})
            </h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowEvalForm(v=>!v)}>{showEvalForm ? 'Cancelar' : 'Nova avaliação'}</Btn>
          </div>
          {showEvalForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16 }}>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                <Input label="Peso (kg)" type="number" value={newEval.weight_kg} onChange={v=>setNewEval(e=>({...e,weight_kg:v}))}/>
                <Input label="Altura (cm)" type="number" value={newEval.height_cm} onChange={v=>setNewEval(e=>({...e,height_cm:v}))}/>
                <Input label="Circunferência da cintura (cm)" type="number" value={newEval.waist_cm} onChange={v=>setNewEval(e=>({...e,waist_cm:v}))}/>
                <Input label="Circunferência do quadril (cm)" type="number" value={newEval.hip_cm} onChange={v=>setNewEval(e=>({...e,hip_cm:v}))}/>
                <Input label="% de gordura corporal" type="number" value={newEval.body_fat_pct} onChange={v=>setNewEval(e=>({...e,body_fat_pct:v}))}/>
                <Input label="Massa muscular (kg)" type="number" value={newEval.muscle_mass_kg} onChange={v=>setNewEval(e=>({...e,muscle_mass_kg:v}))}/>
              </div>
              <Input label="Observações" value={newEval.notes} onChange={v=>setNewEval(e=>({...e,notes:v}))} rows={2}/>
              <Btn size="sm" onClick={addEvaluation} loading={savingEval}>Salvar avaliação</Btn>
            </div>
          )}
          {!evaluations.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhuma avaliação registrada ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
              {evaluations.map((e, i) => {
                const prev = evaluations[i+1]
                const diff = prev && e.weight_kg != null && prev.weight_kg != null ? Math.round((e.weight_kg - prev.weight_kg)*10)/10 : null
                return (
                  <div key={e.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                    <span style={{ fontSize:13, color:T.dark }}>
                      {format(new Date(e.evaluation_date+'T12:00'), 'dd/MM/yyyy')} — {e.weight_kg ? `${e.weight_kg} kg` : '—'}{e.imc ? ` · IMC ${e.imc}` : ''}{e.body_fat_pct ? ` · ${e.body_fat_pct}% gordura` : ''}
                    </span>
                    {diff != null && <Badge color={diff <= 0 ? 'green' : 'amber'}>{diff > 0 ? '+' : ''}{diff} kg</Badge>}
                  </div>
                )
              })}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <Activity size={17} color={T.sage}/> Bioimpedância ({bioRecords.length})
            </h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowBioForm(v=>!v)}>{showBioForm ? 'Cancelar' : 'Novo registro'}</Btn>
          </div>
          <p style={{ fontSize:12, color:T.muted, margin:'0 0 14px' }}>Registro manual a partir do equipamento. Anexe o relatório original quando houver — nunca preencha um valor que o aparelho não mostrou.</p>
          {showBioForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16 }}>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                <Input label="Peso (kg)" type="number" value={newBio.weight_kg} onChange={v=>setNewBio(b=>({...b,weight_kg:v}))}/>
                <Input label="% de gordura" type="number" value={newBio.body_fat_pct} onChange={v=>setNewBio(b=>({...b,body_fat_pct:v}))}/>
                <Input label="Massa muscular (kg)" type="number" value={newBio.muscle_mass_kg} onChange={v=>setNewBio(b=>({...b,muscle_mass_kg:v}))}/>
                <Input label="Água corporal (%)" type="number" value={newBio.body_water_pct} onChange={v=>setNewBio(b=>({...b,body_water_pct:v}))}/>
                <Input label="Gordura visceral" type="number" value={newBio.visceral_fat} onChange={v=>setNewBio(b=>({...b,visceral_fat:v}))}/>
                <Input label="Metabolismo basal (kcal)" type="number" value={newBio.basal_metabolism_kcal} onChange={v=>setNewBio(b=>({...b,basal_metabolism_kcal:v}))}/>
                <Input label="Equipamento utilizado" value={newBio.equipment_name} onChange={v=>setNewBio(b=>({...b,equipment_name:v}))}/>
              </div>
              <Input label="Observações" value={newBio.notes} onChange={v=>setNewBio(b=>({...b,notes:v}))} rows={2}/>
              <label style={{ display:'flex', alignItems:'center', gap:8, fontSize:12, fontWeight:600, color:T.sage, cursor:'pointer', marginBottom:14 }}>
                <Upload size={13}/> {bioReportFile ? bioReportFile.name : 'Anexar relatório do equipamento (opcional)'}
                <input type="file" hidden onChange={e => setBioReportFile(e.target.files?.[0] || null)}/>
              </label>
              <Btn size="sm" onClick={addBioimpedance} loading={savingBio}>Salvar registro</Btn>
            </div>
          )}
          {!bioRecords.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum registro de bioimpedância ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {bioRecords.map(b => (
                <div key={b.id} style={{ fontSize:13, color:T.dark, padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                  {format(new Date(b.measured_at+'T12:00'), 'dd/MM/yyyy')} — {b.weight_kg ? `${b.weight_kg} kg` : '—'}{b.body_fat_pct ? ` · ${b.body_fat_pct}% gordura` : ''}{b.muscle_mass_kg ? ` · ${b.muscle_mass_kg} kg massa muscular` : ''}{b.equipment_name ? ` · ${b.equipment_name}` : ''}
                </div>
              ))}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <Utensils size={17} color={T.sage}/> Plano alimentar ({mealPlans.length})
            </h2>
            <Btn size="sm" onClick={createMealPlan} loading={creatingPlan} icon={<Plus size={14}/>}>Novo plano</Btn>
          </div>
          {!mealPlans.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum plano alimentar criado ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {mealPlans.map(mp => (
                <Link key={mp.id} href={`/dashboard/pacientes/${patient.id}/plano-alimentar/${mp.id}`} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'10px 0', borderBottom:`1px solid ${T.nude}`, textDecoration:'none', color:T.dark }}>
                  <span style={{ fontSize:13 }}>{mp.title} <span style={{ color:T.muted }}>· v{mp.version}</span></span>
                  <span style={{ display:'flex', gap:6, alignItems:'center' }}>
                    {mp.shared_in_journey && <Badge color="green">Na Jornada</Badge>}
                    <Badge color={mp.status === 'active' ? 'sage' : 'amber'}>{mp.status === 'active' ? 'Ativo' : 'Arquivado'}</Badge>
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 6px', display:'flex', alignItems:'center', gap:8 }}>
            <BookOpen size={17} color={T.sage}/> Diário alimentar — via Jornada ({diaryEntries.length})
          </h2>
          <p style={{ fontSize:12, color:T.muted, margin:'0 0 14px' }}>Registros enviados pelo próprio paciente pela Organiza+ Jornada (refeições, água e peso).</p>
          {!diaryEntries.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum registro enviado pela Jornada ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {diaryEntries.map(en => (
                <div key={en.id} style={{ fontSize:13, color:T.dark, padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                  <b>{format(new Date(en.entry_date+'T12:00'), 'dd/MM')}</b> — {
                    en.type_key === 'meal_log' ? `🍽️ ${(en.data as any).meal_type || 'Refeição'}: ${(en.data as any).description || ''}` :
                    en.type_key === 'water_log' ? `💧 ${(en.data as any).ml || '?'} ml` :
                    en.type_key === 'weight_log' ? `⚖️ ${(en.data as any).kg || '?'} kg` : en.type_key
                  }
                  {(en.data as any).felt && <span style={{ color:T.muted }}> · sentiu: {(en.data as any).felt}</span>}
                </div>
              ))}
            </div>
          )}
        </section>
        </>}

        {/* Seções exclusivas do painel de Personal Trainer/Educação Física */}
        {isPersonal && <>
        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px' }}>Anamnese de atividade física</h2>
          <Input label="Objetivos" value={personalForm.training_objectives} onChange={v=>setPersonalForm(f=>({...f,training_objectives:v}))} rows={2}/>
          <Input label="Histórico de atividades físicas" value={personalForm.training_history} onChange={v=>setPersonalForm(f=>({...f,training_history:v}))} rows={2}/>
          <Input label="Experiência de treinamento" value={personalForm.training_experience} onChange={v=>setPersonalForm(f=>({...f,training_experience:v}))} rows={2}/>
          <Input label="Restrições informadas" value={personalForm.training_restrictions} onChange={v=>setPersonalForm(f=>({...f,training_restrictions:v}))} rows={2}/>
          <Btn size="sm" onClick={savePersonalForm} loading={savingPersonal}>Salvar anamnese</Btn>
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <ListChecks size={17} color={T.sage}/> PAR-Q ({parqResponses.length})
            </h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowParqForm(v=>!v)}>{showParqForm ? 'Cancelar' : 'Novo questionário'}</Btn>
          </div>
          <p style={{ fontSize:12, color:T.muted, margin:'0 0 14px' }}>Questionário de triagem de prontidão para atividade física. Não é diagnóstico médico nem liberação clínica — apenas sinaliza quando uma avaliação ou encaminhamento profissional pode ser necessário.</p>
          {showParqForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16, display:'flex', flexDirection:'column', gap:10 }}>
              {PARQ_QUESTIONS.map(q => (
                <label key={q.key} style={{ display:'flex', alignItems:'flex-start', gap:10, fontSize:13, color:T.dark, cursor:'pointer' }}>
                  <input type="checkbox" checked={!!parqAnswers[q.key]} onChange={e=>setParqAnswers(a=>({...a,[q.key]:e.target.checked}))} style={{ marginTop:3 }}/>
                  {q.question}
                </label>
              ))}
              <Input label="Observações" value={parqObservations} onChange={setParqObservations} rows={2} hint="Necessidade de avaliação/encaminhamento, se houver."/>
              <Btn size="sm" onClick={addParqResponse} loading={savingParq}>Salvar questionário</Btn>
            </div>
          )}
          {!parqResponses.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum questionário PAR-Q registrado ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {parqResponses.map(pq => (
                <div key={pq.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                  <span style={{ fontSize:13, color:T.dark }}>{format(new Date(pq.answered_at+'T12:00'), 'dd/MM/yyyy')} · {pq.version}</span>
                  {pq.flagged_for_evaluation ? <Badge color="amber">Sinaliza avaliação</Badge> : <Badge color="green">Sem sinalização</Badge>}
                </div>
              ))}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <Ruler size={17} color={T.sage}/> Avaliação física ({physicalEvals.length})
            </h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowPhysEvalForm(v=>!v)}>{showPhysEvalForm ? 'Cancelar' : 'Nova avaliação'}</Btn>
          </div>
          {showPhysEvalForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16 }}>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                <Input label="Peso (kg)" type="number" value={newPhysEval.weight_kg} onChange={v=>setNewPhysEval(e=>({...e,weight_kg:v}))}/>
                <Input label="Altura (cm)" type="number" value={newPhysEval.height_cm} onChange={v=>setNewPhysEval(e=>({...e,height_cm:v}))}/>
                <Input label="Circunferência da cintura (cm)" type="number" value={newPhysEval.waist_cm} onChange={v=>setNewPhysEval(e=>({...e,waist_cm:v}))}/>
                <Input label="Circunferência do quadril (cm)" type="number" value={newPhysEval.hip_cm} onChange={v=>setNewPhysEval(e=>({...e,hip_cm:v}))}/>
                <Input label="% de gordura corporal" type="number" value={newPhysEval.body_fat_pct} onChange={v=>setNewPhysEval(e=>({...e,body_fat_pct:v}))}/>
                <Input label="Massa muscular (kg)" type="number" value={newPhysEval.muscle_mass_kg} onChange={v=>setNewPhysEval(e=>({...e,muscle_mass_kg:v}))}/>
              </div>
              <Input label="Observações (testes físicos, flexibilidade, resistência, força, mobilidade)" value={newPhysEval.notes} onChange={v=>setNewPhysEval(e=>({...e,notes:v}))} rows={2}/>
              <Btn size="sm" onClick={addPhysicalEval} loading={savingPhysEval}>Salvar avaliação</Btn>
            </div>
          )}
          {!physicalEvals.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhuma avaliação registrada ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
              {physicalEvals.map((e, i) => {
                const prev = physicalEvals[i+1]
                const diff = prev && e.weight_kg != null && prev.weight_kg != null ? Math.round((e.weight_kg - prev.weight_kg)*10)/10 : null
                return (
                  <div key={e.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                    <span style={{ fontSize:13, color:T.dark }}>
                      {format(new Date(e.evaluation_date+'T12:00'), 'dd/MM/yyyy')} — {e.weight_kg ? `${e.weight_kg} kg` : '—'}{e.imc ? ` · IMC ${e.imc}` : ''}{e.body_fat_pct ? ` · ${e.body_fat_pct}% gordura` : ''}
                    </span>
                    {diff != null && <Badge color={diff <= 0 ? 'green' : 'amber'}>{diff > 0 ? '+' : ''}{diff} kg</Badge>}
                  </div>
                )
              })}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <Dumbbell size={17} color={T.sage}/> Treinos ({workoutPlans.length})
            </h2>
            <Btn size="sm" onClick={createWorkoutPlan} loading={creatingWorkoutPlan} icon={<Plus size={14}/>}>Novo treino</Btn>
          </div>
          {!workoutPlans.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum treino criado ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {workoutPlans.map(wp => (
                <Link key={wp.id} href={`/dashboard/pacientes/${patient.id}/treino/${wp.id}`} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'10px 0', borderBottom:`1px solid ${T.nude}`, textDecoration:'none', color:T.dark }}>
                  <span style={{ fontSize:13 }}>{wp.title} <span style={{ color:T.muted }}>· v{wp.version}</span></span>
                  <span style={{ display:'flex', gap:6, alignItems:'center' }}>
                    {wp.shared_in_journey && <Badge color="green">Na Jornada</Badge>}
                    <Badge color={wp.status === 'active' ? 'sage' : 'amber'}>{wp.status === 'active' ? 'Ativo' : 'Arquivado'}</Badge>
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 6px', display:'flex', alignItems:'center', gap:8 }}>
            <TrendingUp size={17} color={T.sage}/> Progressão e cargas — via Jornada ({sessionLogs.length})
          </h2>
          <p style={{ fontSize:12, color:T.muted, margin:'0 0 14px' }}>Treinos registrados pelo próprio aluno pela Organiza+ Jornada, com as cargas, séries e repetições executadas.</p>
          {!sessionLogs.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum treino registrado pela Jornada ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
              {sessionLogs.map(sl => (
                <div key={sl.id} style={{ padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                  <p style={{ fontSize:12, fontWeight:700, color:T.sage, margin:'0 0 4px' }}>{format(new Date(sl.performed_at+'T12:00'), 'dd/MM/yyyy')}</p>
                  {sl.workout_session_log_items.map(it => (
                    <p key={it.id} style={{ fontSize:13, color:T.dark, margin:'0 0 2px' }}>
                      {it.completed ? '✅' : '⬜'} {it.custom_label || 'Exercício'} — {it.sets_done ?? '?'}x{it.reps_done ?? '?'}{it.load_kg_done ? ` · ${it.load_kg_done} kg` : ''}
                    </p>
                  ))}
                  {sl.difficulty && <p style={{ fontSize:12, color:T.muted, margin:'4px 0 0', fontStyle:'italic' }}>Dificuldade: {sl.difficulty}</p>}
                </div>
              ))}
            </div>
          )}
        </section>
        </>}

        {/* Terapias Integrativas: anamnese, cuidados, prática por sessão, plano de sessões e Jornada */}
        {isInteg && patient && <IntegrativePanel patient={patient}/>}

        {isFisio && <>
        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px' }}>Anamnese fisioterapêutica</h2>
          <Input label="Queixa principal" value={fisioForm.physio_main_complaint} onChange={v=>setFisioForm(f=>({...f,physio_main_complaint:v}))} rows={2}/>
          <Input label="Histórico clínico relevante" value={fisioForm.physio_clinical_history} onChange={v=>setFisioForm(f=>({...f,physio_clinical_history:v}))} rows={2}/>
          <Input label="Histórico de lesões" value={fisioForm.physio_injury_history} onChange={v=>setFisioForm(f=>({...f,physio_injury_history:v}))} rows={2}/>
          <Input label="Cirurgias anteriores" value={fisioForm.physio_surgery_history} onChange={v=>setFisioForm(f=>({...f,physio_surgery_history:v}))} rows={2}/>
          <Input label="Condições relatadas" value={fisioForm.physio_reported_conditions} onChange={v=>setFisioForm(f=>({...f,physio_reported_conditions:v}))} rows={2}/>
          <Input label="Medicamentos informados" value={fisioForm.physio_medications} onChange={v=>setFisioForm(f=>({...f,physio_medications:v}))} rows={2}/>
          <Input label="Limitações funcionais" value={fisioForm.physio_functional_limitations} onChange={v=>setFisioForm(f=>({...f,physio_functional_limitations:v}))} rows={2}/>
          <Input label="Atividades habituais" value={fisioForm.physio_habitual_activities} onChange={v=>setFisioForm(f=>({...f,physio_habitual_activities:v}))} rows={2}/>
          <Input label="Objetivos do tratamento" value={fisioForm.physio_treatment_objectives} onChange={v=>setFisioForm(f=>({...f,physio_treatment_objectives:v}))} rows={2}/>
          <Btn size="sm" onClick={saveFisioForm} loading={savingFisio}>Salvar anamnese</Btn>
        </section>

        {/* Quiropraxia e osteopatia: cuidados antes da técnica manual, avaliação postural e técnicas por sessão */}
        {patient && <FisioManualPanel patient={patient}/>}

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <Activity size={17} color={T.sage}/> Avaliação funcional ({functionalEvals.length})
            </h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowFunctionalEvalForm(v=>!v)}>{showFunctionalEvalForm ? 'Cancelar' : 'Nova avaliação'}</Btn>
          </div>
          {showFunctionalEvalForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16 }}>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                <Input label="Avaliação postural" value={newFunctionalEval.postural_assessment} onChange={v=>setNewFunctionalEval(e=>({...e,postural_assessment:v}))} rows={2}/>
                <Input label="Mobilidade" value={newFunctionalEval.mobility} onChange={v=>setNewFunctionalEval(e=>({...e,mobility:v}))} rows={2}/>
                <Input label="Força muscular" value={newFunctionalEval.muscle_strength} onChange={v=>setNewFunctionalEval(e=>({...e,muscle_strength:v}))} rows={2}/>
                <Input label="Flexibilidade" value={newFunctionalEval.flexibility} onChange={v=>setNewFunctionalEval(e=>({...e,flexibility:v}))} rows={2}/>
                <Input label="Equilíbrio" value={newFunctionalEval.balance} onChange={v=>setNewFunctionalEval(e=>({...e,balance:v}))} rows={2}/>
                <Input label="Coordenação" value={newFunctionalEval.coordination} onChange={v=>setNewFunctionalEval(e=>({...e,coordination:v}))} rows={2}/>
                <Input label="Marcha" value={newFunctionalEval.gait} onChange={v=>setNewFunctionalEval(e=>({...e,gait:v}))} rows={2}/>
                <Input label="Limitações identificadas" value={newFunctionalEval.limitations} onChange={v=>setNewFunctionalEval(e=>({...e,limitations:v}))} rows={2}/>
              </div>
              <Input label="Observações clínicas" value={newFunctionalEval.clinical_notes} onChange={v=>setNewFunctionalEval(e=>({...e,clinical_notes:v}))} rows={2}/>
              <Btn size="sm" onClick={addFunctionalEvaluation} loading={savingFunctionalEval}>Salvar avaliação</Btn>
            </div>
          )}
          {!functionalEvals.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhuma avaliação funcional registrada ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
              {functionalEvals.map(fe => (
                <div key={fe.id} style={{ padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                  <p style={{ fontSize:12, fontWeight:700, color:T.sage, margin:'0 0 4px' }}>{format(new Date(fe.evaluation_date+'T12:00'), 'dd/MM/yyyy')}</p>
                  <p style={{ fontSize:13, color:T.dark, margin:0 }}>
                    {[fe.postural_assessment && `Postura: ${fe.postural_assessment}`, fe.mobility && `Mobilidade: ${fe.mobility}`, fe.muscle_strength && `Força: ${fe.muscle_strength}`, fe.gait && `Marcha: ${fe.gait}`].filter(Boolean).join(' · ') || '—'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <Ruler size={17} color={T.sage}/> Testes de amplitude e força ({functionalTests.length})
            </h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowFunctionalTestForm(v=>!v)}>{showFunctionalTestForm ? 'Cancelar' : 'Novo teste'}</Btn>
          </div>
          {showFunctionalTestForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16 }}>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                <Select label="Tipo de teste" value={newFunctionalTest.test_type} onChange={v=>setNewFunctionalTest(e=>({...e,test_type:v as FunctionalTest['test_type']}))}
                  options={[{value:'amplitude',label:'Amplitude de movimento'},{value:'forca',label:'Força muscular'},{value:'funcional',label:'Teste funcional'},{value:'outro',label:'Outro'}]}/>
                <Input label="Articulação/região" value={newFunctionalTest.joint_or_region} onChange={v=>setNewFunctionalTest(e=>({...e,joint_or_region:v}))}/>
                <Input label="Movimento/teste" value={newFunctionalTest.movement_or_test_name} onChange={v=>setNewFunctionalTest(e=>({...e,movement_or_test_name:v}))}/>
                <Select label="Lado (opcional)" value={newFunctionalTest.side} onChange={v=>setNewFunctionalTest(e=>({...e,side:v}))}
                  options={[{value:'',label:'—'},{value:'direito',label:'Direito'},{value:'esquerdo',label:'Esquerdo'},{value:'bilateral',label:'Bilateral'}]}/>
                <Input label="Valor numérico" type="number" value={newFunctionalTest.numeric_value} onChange={v=>setNewFunctionalTest(e=>({...e,numeric_value:v}))}/>
                <Input label="Unidade (graus, kg, repetições...)" value={newFunctionalTest.unit} onChange={v=>setNewFunctionalTest(e=>({...e,unit:v}))}/>
                <Input label="Escala/metodologia utilizada" value={newFunctionalTest.scale_used} onChange={v=>setNewFunctionalTest(e=>({...e,scale_used:v}))}/>
                <Input label="Resultado" value={newFunctionalTest.result} onChange={v=>setNewFunctionalTest(e=>({...e,result:v}))}/>
              </div>
              <Input label="Observações" value={newFunctionalTest.notes} onChange={v=>setNewFunctionalTest(e=>({...e,notes:v}))} rows={2}/>
              <Btn size="sm" onClick={addFunctionalTest} loading={savingFunctionalTest}>Salvar teste</Btn>
            </div>
          )}
          {!functionalTests.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum teste registrado ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {functionalTests.map(ft => (
                <div key={ft.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                  <span style={{ fontSize:13, color:T.dark }}>
                    {format(new Date(ft.test_date+'T12:00'), 'dd/MM/yyyy')} — {ft.joint_or_region} · {ft.movement_or_test_name}{ft.side ? ` (${ft.side})` : ''}
                  </span>
                  <span style={{ fontSize:13, color:T.sage, fontWeight:700 }}>{ft.numeric_value != null ? `${ft.numeric_value}${ft.unit ? ' ' + ft.unit : ''}` : ft.result || '—'}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px', display:'flex', alignItems:'center', gap:8 }}>
            <MapPin size={17} color={T.sage}/> Mapa corporal e escala de dor ({painMapEntries.length})
          </h2>
          <BodyMap
            latestByRegion={Object.fromEntries(
              (Object.keys(BODY_REGION_LABELS) as BodyRegionKey[]).map(region => {
                const latest = painMapEntries.find(p => p.region === region)
                return [region, latest ? latest.intensity : undefined]
              }).filter(([,v]) => v !== undefined)
            ) as Partial<Record<BodyRegionKey, number>>}
            onSelectRegion={(view, region) => { setPainFormTarget({ view, region }); setNewPainEntry({ side:'', symptom_type:'dor', intensity:'5', duration:'', notes:'' }) }}
          />
          {painFormTarget && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, margin:'16px 0' }}>
              <p style={{ fontSize:13, fontWeight:700, color:T.dark, margin:'0 0 10px' }}>
                {BODY_REGION_LABELS[painFormTarget.region]} ({painFormTarget.view === 'anterior' ? 'vista anterior' : 'vista posterior'})
              </p>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                <Select label="Lado (opcional)" value={newPainEntry.side} onChange={v=>setNewPainEntry(e=>({...e,side:v}))}
                  options={[{value:'',label:'—'},{value:'direito',label:'Direito'},{value:'esquerdo',label:'Esquerdo'},{value:'bilateral',label:'Bilateral'},{value:'central',label:'Central'}]}/>
                <Input label="Tipo de sintoma" value={newPainEntry.symptom_type} onChange={v=>setNewPainEntry(e=>({...e,symptom_type:v}))} placeholder="dor, formigamento, rigidez..."/>
                <Input label="Intensidade (0 a 10)" type="number" value={newPainEntry.intensity} onChange={v=>setNewPainEntry(e=>({...e,intensity:v}))}/>
                <Input label="Duração" value={newPainEntry.duration} onChange={v=>setNewPainEntry(e=>({...e,duration:v}))} placeholder="constante, intermitente..."/>
              </div>
              <Input label="Observações" value={newPainEntry.notes} onChange={v=>setNewPainEntry(e=>({...e,notes:v}))} rows={2}/>
              <div style={{ display:'flex', gap:8 }}>
                <Btn size="sm" onClick={addPainMapEntry} loading={savingPainEntry}>Registrar</Btn>
                <Btn size="sm" variant="outline" onClick={()=>setPainFormTarget(null)}>Cancelar</Btn>
              </div>
            </div>
          )}
          {!!painMapEntries.length && (
            <div style={{ display:'flex', flexDirection:'column', gap:6, marginTop:10 }}>
              {painMapEntries.slice(0, 12).map(p => (
                <div key={p.id} style={{ display:'flex', justifyContent:'space-between', fontSize:13, padding:'6px 0', borderBottom:`1px solid ${T.nude}` }}>
                  <span>{format(new Date(p.recorded_at+'T12:00'), 'dd/MM/yyyy')} — {BODY_REGION_LABELS[p.region as BodyRegionKey] || p.region}{p.side ? ` (${p.side})` : ''} · {p.symptom_type}</span>
                  <Badge color={p.intensity >= 7 ? 'red' : p.intensity >= 4 ? 'amber' : 'green'}>{p.intensity}/10</Badge>
                </div>
              ))}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <ClipboardList size={17} color={T.sage}/> Plano terapêutico ({treatmentPlans.length})
            </h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowTreatmentPlanForm(v=>!v)}>{showTreatmentPlanForm ? 'Cancelar' : 'Novo plano'}</Btn>
          </div>
          {showTreatmentPlanForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16 }}>
              <Input label="Título" value={newTreatmentPlan.title} onChange={v=>setNewTreatmentPlan(e=>({...e,title:v}))} placeholder="Plano terapêutico"/>
              <Input label="Objetivos terapêuticos" value={newTreatmentPlan.objectives} onChange={v=>setNewTreatmentPlan(e=>({...e,objectives:v}))} rows={2}/>
              <Input label="Metas" value={newTreatmentPlan.goals} onChange={v=>setNewTreatmentPlan(e=>({...e,goals:v}))} rows={2}/>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                <Input label="Frequência" value={newTreatmentPlan.frequency} onChange={v=>setNewTreatmentPlan(e=>({...e,frequency:v}))} placeholder="2x por semana"/>
                <Input label="Duração prevista" value={newTreatmentPlan.estimated_duration} onChange={v=>setNewTreatmentPlan(e=>({...e,estimated_duration:v}))} placeholder="8 semanas"/>
              </div>
              <Input label="Orientações" value={newTreatmentPlan.guidelines} onChange={v=>setNewTreatmentPlan(e=>({...e,guidelines:v}))} rows={2}/>
              <Btn size="sm" onClick={createTreatmentPlan} loading={savingTreatmentPlan}>Criar plano</Btn>
            </div>
          )}
          {!treatmentPlans.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum plano terapêutico criado ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
              {treatmentPlans.map(tp => {
                const done = tp.treatment_plan_steps.filter(s => s.status === 'done').length
                const total = tp.treatment_plan_steps.length
                return (
                  <div key={tp.id} style={{ border:`1px solid ${T.nude}`, borderRadius:T.r14, padding:14 }}>
                    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:6 }}>
                      <span style={{ fontSize:14, fontWeight:700, color:T.dark }}>{tp.title}</span>
                      <Badge color={tp.status === 'active' ? 'sage' : 'amber'}>{tp.status === 'active' ? 'Ativo' : 'Arquivado'}</Badge>
                    </div>
                    {tp.objectives && <p style={{ fontSize:12, color:T.muted, margin:'0 0 6px' }}>{tp.objectives}</p>}
                    {total > 0 && <p style={{ fontSize:11, color:T.sage, fontWeight:700, margin:'0 0 8px' }}>Progresso: {done}/{total} etapas concluídas</p>}
                    <div style={{ display:'flex', flexDirection:'column', gap:4, marginBottom:8 }}>
                      {tp.treatment_plan_steps.sort((a,b)=>a.sort_order-b.sort_order).map(step => (
                        <div key={step.id} style={{ display:'flex', alignItems:'center', gap:8, fontSize:12 }}>
                          <select value={step.status} onChange={e=>toggleTreatmentPlanStepStatus(tp.id, step.id, e.target.value as TreatmentPlanStep['status'])}
                            style={{ fontSize:11, border:`1px solid ${T.nude}`, borderRadius:8, padding:'2px 6px', fontFamily:T.fontSans }}>
                            <option value="pending">Pendente</option>
                            <option value="in_progress">Em andamento</option>
                            <option value="done">Concluída</option>
                          </select>
                          <span style={{ color: step.status === 'done' ? T.muted : T.dark, textDecoration: step.status === 'done' ? 'line-through' : 'none' }}>{step.description}</span>
                        </div>
                      ))}
                    </div>
                    <div style={{ display:'flex', gap:8 }}>
                      <input value={newStepByPlan[tp.id] || ''} onChange={e=>setNewStepByPlan(s=>({...s,[tp.id]:e.target.value}))} placeholder="Nova etapa/intervenção"
                        style={{ flex:1, fontSize:12, border:`1px solid ${T.nude}`, borderRadius:8, padding:'6px 10px', fontFamily:T.fontSans }}/>
                      <Btn size="sm" variant="outline" onClick={()=>addTreatmentPlanStep(tp.id)}>Adicionar</Btn>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <Dumbbell size={17} color={T.sage}/> Exercícios domiciliares ({workoutPlans.length})
            </h2>
            <Btn size="sm" onClick={createWorkoutPlan} loading={creatingWorkoutPlan} icon={<Plus size={14}/>}>Novo plano</Btn>
          </div>
          {!workoutPlans.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum plano de exercícios domiciliares criado ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {workoutPlans.map(wp => (
                <Link key={wp.id} href={`/dashboard/pacientes/${patient.id}/treino/${wp.id}`} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'10px 0', borderBottom:`1px solid ${T.nude}`, textDecoration:'none', color:T.dark }}>
                  <span style={{ fontSize:13 }}>{wp.title} <span style={{ color:T.muted }}>· v{wp.version}</span></span>
                  <span style={{ display:'flex', gap:6, alignItems:'center' }}>
                    {wp.shared_in_journey && <Badge color="green">Na Jornada</Badge>}
                    <Badge color={wp.status === 'active' ? 'sage' : 'amber'}>{wp.status === 'active' ? 'Ativo' : 'Arquivado'}</Badge>
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 6px', display:'flex', alignItems:'center', gap:8 }}>
            <TrendingUp size={17} color={T.sage}/> Progressão — via Jornada
          </h2>
          <p style={{ fontSize:12, color:T.muted, margin:'0 0 14px' }}>Exercícios, desconfortos e tarefas registrados pelo próprio paciente pela Organiza+ Jornada.</p>
          {!sessionLogs.length ? <p style={{ fontSize:13, color:T.muted, marginBottom:14 }}>Nenhum exercício domiciliar registrado pela Jornada ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:10, marginBottom:16 }}>
              {sessionLogs.map(sl => (
                <div key={sl.id} style={{ padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                  <p style={{ fontSize:12, fontWeight:700, color:T.sage, margin:'0 0 4px' }}>{format(new Date(sl.performed_at+'T12:00'), 'dd/MM/yyyy')}</p>
                  {sl.workout_session_log_items.map(it => (
                    <p key={it.id} style={{ fontSize:13, color:T.dark, margin:'0 0 2px' }}>
                      {it.completed ? '✅' : '⬜'} {it.custom_label || 'Exercício'} — {it.sets_done ?? '?'}x{it.reps_done ?? '?'}
                    </p>
                  ))}
                  {sl.difficulty && <p style={{ fontSize:12, color:T.muted, margin:'4px 0 0', fontStyle:'italic' }}>Dificuldade: {sl.difficulty}</p>}
                </div>
              ))}
            </div>
          )}
          <div style={{ display:'flex', gap:10, marginBottom:12, flexWrap:'wrap' }}>
            <Select label="Tipo" value={fisioEntryTypeFilter} onChange={setFisioEntryTypeFilter}
              options={[{value:'',label:'Todos'},{value:'pain_checkin',label:'Desconforto'},{value:'post_session_checkin',label:'Depois da sessão'},{value:'task_log',label:'Tarefa'},{value:'photo_log',label:'Foto'}]}/>
            <Select label="Período" value={fisioEntryDaysFilter} onChange={setFisioEntryDaysFilter}
              options={[{value:'30',label:'Últimos 30 dias'},{value:'90',label:'Últimos 90 dias'},{value:'9999',label:'Todo o período'}]}/>
          </div>
          {(() => {
            const cutoff = Date.now() - Number(fisioEntryDaysFilter) * 86400000
            const filtered = fisioJourneyEntries.filter(e =>
              e.type_key !== 'exercise_log' &&
              (!fisioEntryTypeFilter || e.type_key === fisioEntryTypeFilter) &&
              new Date(e.entry_date+'T12:00').getTime() >= cutoff
            )
            if (!filtered.length) return <p style={{ fontSize:13, color:T.muted }}>Nenhum registro da Jornada neste período.</p>
            return (
              <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                {filtered.map(e => {
                  const def = ACTIVITY_DEFS[e.type_key as JourneyActivityKey]
                  const data = (e.data || {}) as Record<string, unknown>
                  return (
                    <div key={e.id} style={{ padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                      <p style={{ fontSize:12, fontWeight:700, color:T.sage, margin:'0 0 2px' }}>
                        {def?.icon} {def?.label || e.type_key} — {format(new Date(e.entry_date+'T12:00'), 'dd/MM/yyyy')}
                      </p>
                      <p style={{ fontSize:13, color:T.dark, margin:0 }}>
                        {def?.fields.filter(f => f.type !== 'photo' && data[f.key]).map(f => `${f.label}: ${data[f.key]}`).join(' · ') || '—'}
                      </p>
                    </div>
                  )
                })}
              </div>
            )
          })()}
        </section>
        </>}

        {isFono && <>
        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px' }}>Anamnese fonoaudiológica</h2>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14, marginBottom:4 }}>
            <Input label="Nome do responsável (quando aplicável)" value={fonoForm.guardian_name} onChange={v=>setFonoForm(f=>({...f,guardian_name:v}))}/>
            <Input label="Telefone do responsável" value={fonoForm.guardian_phone} onChange={v=>setFonoForm(f=>({...f,guardian_phone:v}))}/>
          </div>
          <Input label="Parentesco/relação com o paciente" value={fonoForm.guardian_relationship} onChange={v=>setFonoForm(f=>({...f,guardian_relationship:v}))} placeholder="mãe, pai, tutor legal..."/>
          <Input label="Queixa principal" value={fonoForm.fono_main_complaint} onChange={v=>setFonoForm(f=>({...f,fono_main_complaint:v}))} rows={2}/>
          <Input label="Histórico de desenvolvimento" value={fonoForm.fono_development_history} onChange={v=>setFonoForm(f=>({...f,fono_development_history:v}))} rows={2}/>
          <Input label="Histórico de fala e linguagem" value={fonoForm.fono_speech_language_history} onChange={v=>setFonoForm(f=>({...f,fono_speech_language_history:v}))} rows={2}/>
          <Input label="Informações sobre comunicação" value={fonoForm.fono_communication_notes} onChange={v=>setFonoForm(f=>({...f,fono_communication_notes:v}))} rows={2}/>
          <Input label="Histórico escolar (quando relevante)" value={fonoForm.fono_school_history} onChange={v=>setFonoForm(f=>({...f,fono_school_history:v}))} rows={2}/>
          <Input label="Observações da anamnese" value={fonoForm.fono_anamnesis_notes} onChange={v=>setFonoForm(f=>({...f,fono_anamnesis_notes:v}))} rows={2}/>
          <Btn size="sm" onClick={saveFonoForm} loading={savingFono}>Salvar anamnese</Btn>
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <MessageCircle size={17} color={T.sage}/> Avaliação fonoaudiológica ({speechEvals.length})
            </h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowSpeechEvalForm(v=>!v)}>{showSpeechEvalForm ? 'Cancelar' : 'Nova avaliação'}</Btn>
          </div>
          <p style={{ fontSize:12, color:T.muted, margin:'0 0 14px' }}>Registre os resultados obtidos com os instrumentos utilizados — não substitui testes padronizados nem inventa resultados.</p>
          {showSpeechEvalForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16 }}>
              <Input label="Instrumentos utilizados" value={newSpeechEval.instruments_used} onChange={v=>setNewSpeechEval(e=>({...e,instruments_used:v}))} placeholder="Testes, protocolos ou escalas aplicadas"/>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                <Input label="Linguagem receptiva" value={newSpeechEval.receptive_language} onChange={v=>setNewSpeechEval(e=>({...e,receptive_language:v}))} rows={2}/>
                <Input label="Linguagem expressiva" value={newSpeechEval.expressive_language} onChange={v=>setNewSpeechEval(e=>({...e,expressive_language:v}))} rows={2}/>
                <Input label="Articulação" value={newSpeechEval.articulation} onChange={v=>setNewSpeechEval(e=>({...e,articulation:v}))} rows={2}/>
                <Input label="Fonologia" value={newSpeechEval.phonology} onChange={v=>setNewSpeechEval(e=>({...e,phonology:v}))} rows={2}/>
                <Input label="Fluência" value={newSpeechEval.fluency} onChange={v=>setNewSpeechEval(e=>({...e,fluency:v}))} rows={2}/>
                <Input label="Voz" value={newSpeechEval.voice} onChange={v=>setNewSpeechEval(e=>({...e,voice:v}))} rows={2}/>
                <Input label="Comunicação" value={newSpeechEval.communication} onChange={v=>setNewSpeechEval(e=>({...e,communication:v}))} rows={2}/>
                <Input label="Motricidade orofacial" value={newSpeechEval.orofacial_motricity} onChange={v=>setNewSpeechEval(e=>({...e,orofacial_motricity:v}))} rows={2}/>
                <Input label="Funções orofaciais" value={newSpeechEval.orofacial_functions} onChange={v=>setNewSpeechEval(e=>({...e,orofacial_functions:v}))} rows={2}/>
                <Input label="Aspectos de audição (quando aplicável)" value={newSpeechEval.hearing_aspects} onChange={v=>setNewSpeechEval(e=>({...e,hearing_aspects:v}))} rows={2}/>
                <Input label="Alimentação e deglutição (quando aplicável)" value={newSpeechEval.feeding_swallowing} onChange={v=>setNewSpeechEval(e=>({...e,feeding_swallowing:v}))} rows={2}/>
              </div>
              <Input label="Observações clínicas" value={newSpeechEval.clinical_notes} onChange={v=>setNewSpeechEval(e=>({...e,clinical_notes:v}))} rows={2}/>
              <Btn size="sm" onClick={addSpeechEvaluation} loading={savingSpeechEval}>Salvar avaliação</Btn>
            </div>
          )}
          {!speechEvals.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhuma avaliação fonoaudiológica registrada ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
              {speechEvals.map(se => (
                <div key={se.id} style={{ padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                  <p style={{ fontSize:12, fontWeight:700, color:T.sage, margin:'0 0 4px' }}>{format(new Date(se.evaluation_date+'T12:00'), 'dd/MM/yyyy')}{se.instruments_used ? ` · ${se.instruments_used}` : ''}</p>
                  <p style={{ fontSize:13, color:T.dark, margin:0 }}>
                    {[se.receptive_language && `Ling. receptiva: ${se.receptive_language}`, se.expressive_language && `Ling. expressiva: ${se.expressive_language}`, se.articulation && `Articulação: ${se.articulation}`, se.voice && `Voz: ${se.voice}`].filter(Boolean).join(' · ') || '—'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <Target size={17} color={T.sage}/> Metas por habilidade ({speechGoals.length})
            </h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowSpeechGoalForm(v=>!v)}>{showSpeechGoalForm ? 'Cancelar' : 'Nova meta'}</Btn>
          </div>
          {showSpeechGoalForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16 }}>
              <Input label="Habilidade" value={newSpeechGoal.skill_area} onChange={v=>setNewSpeechGoal(e=>({...e,skill_area:v}))} placeholder="linguagem, vocabulário, articulação, fonologia, fluência, voz, motricidade orofacial..."/>
              <Input label="Descrição da meta" value={newSpeechGoal.description} onChange={v=>setNewSpeechGoal(e=>({...e,description:v}))} rows={2}/>
              <Input label="Objetivo" value={newSpeechGoal.objective} onChange={v=>setNewSpeechGoal(e=>({...e,objective:v}))} rows={2}/>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                <Input label="Prazo (opcional)" type="date" value={newSpeechGoal.deadline} onChange={v=>setNewSpeechGoal(e=>({...e,deadline:v}))}/>
                <Input label="Critério de acompanhamento" value={newSpeechGoal.tracking_criterion} onChange={v=>setNewSpeechGoal(e=>({...e,tracking_criterion:v}))}/>
              </div>
              <Btn size="sm" onClick={createSpeechGoal} loading={savingSpeechGoal}>Criar meta</Btn>
            </div>
          )}
          {!speechGoals.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhuma meta criada ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
              {speechGoals.map(g => {
                const statusColor = g.status === 'alcancada' ? 'green' : g.status === 'em_andamento' ? 'sage' : g.status === 'revisada' ? 'amber' : 'amber'
                const statusLabel = g.status === 'nao_iniciada' ? 'Não iniciada' : g.status === 'em_andamento' ? 'Em andamento' : g.status === 'alcancada' ? 'Alcançada' : 'Revisada'
                const upd = newUpdateByGoal[g.id] || { performance_level:'', note:'' }
                return (
                  <div key={g.id} style={{ border:`1px solid ${T.nude}`, borderRadius:T.r14, padding:14 }}>
                    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:6 }}>
                      <span style={{ fontSize:14, fontWeight:700, color:T.dark }}>{g.skill_area}</span>
                      <select value={g.status} onChange={e=>updateSpeechGoalStatus(g.id, e.target.value as SpeechGoal['status'])}
                        style={{ fontSize:11, border:`1px solid ${T.nude}`, borderRadius:8, padding:'3px 8px', fontFamily:T.fontSans }}>
                        <option value="nao_iniciada">Não iniciada</option>
                        <option value="em_andamento">Em andamento</option>
                        <option value="alcancada">Alcançada</option>
                        <option value="revisada">Revisada</option>
                      </select>
                    </div>
                    {g.description && <p style={{ fontSize:12, color:T.muted, margin:'0 0 4px' }}>{g.description}</p>}
                    {g.objective && <p style={{ fontSize:12, color:T.dark, margin:'0 0 4px' }}><b>Objetivo:</b> {g.objective}</p>}
                    <p style={{ fontSize:11, margin:'0 0 8px' }}><Badge color={statusColor}>{statusLabel}</Badge>{g.performance_level ? <span style={{ color:T.muted, marginLeft:8 }}>Nível atual: {g.performance_level}</span> : null}</p>
                    {!!g.speech_goal_updates.length && (
                      <div style={{ display:'flex', flexDirection:'column', gap:4, marginBottom:8 }}>
                        {g.speech_goal_updates.slice(0,5).map(u => (
                          <p key={u.id} style={{ fontSize:11, color:T.muted, margin:0 }}>{format(new Date(u.update_date+'T12:00'), 'dd/MM/yyyy')}{u.performance_level ? ` · ${u.performance_level}` : ''}{u.note ? ` — ${u.note}` : ''}</p>
                        ))}
                      </div>
                    )}
                    <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
                      <input value={upd.performance_level} onChange={e=>setNewUpdateByGoal(s=>({...s,[g.id]:{...upd,performance_level:e.target.value}}))} placeholder="Nível de desempenho"
                        style={{ flex:'1 1 140px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:8, padding:'6px 10px', fontFamily:T.fontSans }}/>
                      <input value={upd.note} onChange={e=>setNewUpdateByGoal(s=>({...s,[g.id]:{...upd,note:e.target.value}}))} placeholder="Observação da evolução"
                        style={{ flex:'2 1 200px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:8, padding:'6px 10px', fontFamily:T.fontSans }}/>
                      <Btn size="sm" variant="outline" onClick={()=>addSpeechGoalUpdate(g.id)}>Registrar evolução</Btn>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <ListChecks size={17} color={T.sage}/> Registro de acertos e erros ({performanceLogs.length})
            </h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowPerformanceLogForm(v=>!v)}>{showPerformanceLogForm ? 'Cancelar' : 'Novo registro'}</Btn>
          </div>
          <p style={{ fontSize:12, color:T.muted, margin:'0 0 14px' }}>Desempenho durante atividades — não transforma esses dados em diagnóstico automático.</p>
          {showPerformanceLogForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16 }}>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                <Input label="Atividade realizada" value={newPerformanceLog.activity} onChange={v=>setNewPerformanceLog(e=>({...e,activity:v}))}/>
                <Input label="Habilidade trabalhada" value={newPerformanceLog.skill_area} onChange={v=>setNewPerformanceLog(e=>({...e,skill_area:v}))}/>
                <Input label="Tentativas" type="number" value={newPerformanceLog.attempts} onChange={v=>setNewPerformanceLog(e=>({...e,attempts:v}))}/>
                <Input label="Acertos" type="number" value={newPerformanceLog.correct_count} onChange={v=>setNewPerformanceLog(e=>({...e,correct_count:v}))}/>
                <Input label="Erros" type="number" value={newPerformanceLog.incorrect_count} onChange={v=>setNewPerformanceLog(e=>({...e,incorrect_count:v}))}/>
                <Input label="Respostas espontâneas" type="number" value={newPerformanceLog.independent_responses} onChange={v=>setNewPerformanceLog(e=>({...e,independent_responses:v}))}/>
                <Input label="Respostas com ajuda" type="number" value={newPerformanceLog.assisted_responses} onChange={v=>setNewPerformanceLog(e=>({...e,assisted_responses:v}))}/>
                <Input label="Nível de suporte utilizado" value={newPerformanceLog.support_level} onChange={v=>setNewPerformanceLog(e=>({...e,support_level:v}))}/>
              </div>
              <Input label="Observações" value={newPerformanceLog.notes} onChange={v=>setNewPerformanceLog(e=>({...e,notes:v}))} rows={2}/>
              <Btn size="sm" onClick={addPerformanceLog} loading={savingPerformanceLog}>Salvar registro</Btn>
            </div>
          )}
          {!performanceLogs.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum registro de desempenho ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {performanceLogs.map(pl => {
                const total = (pl.correct_count || 0) + (pl.incorrect_count || 0)
                const pct = total > 0 ? Math.round(((pl.correct_count || 0) / total) * 100) : null
                return (
                  <div key={pl.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                    <span style={{ fontSize:13, color:T.dark }}>
                      {format(new Date(pl.log_date+'T12:00'), 'dd/MM/yyyy')} — {pl.activity}{pl.skill_area ? ` (${pl.skill_area})` : ''}
                    </span>
                    {pct != null && <Badge color={pct >= 70 ? 'green' : pct >= 40 ? 'amber' : 'red'}>{pct}% acerto</Badge>}
                  </div>
                )
              })}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <BookOpen size={17} color={T.sage}/> Biblioteca de atividades
            </h2>
            <Link href="/dashboard/jornada/atividades" style={{ textDecoration:'none' }}>
              <Btn size="sm" variant="outline">Abrir biblioteca →</Btn>
            </Link>
          </div>
          <p style={{ fontSize:12, color:T.muted, margin:'10px 0 0' }}>Atividades de referência + suas atividades personalizadas, organizadas por habilidade.</p>
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <ClipboardList size={17} color={T.sage}/> Plano terapêutico ({treatmentPlans.length})
            </h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowTreatmentPlanForm(v=>!v)}>{showTreatmentPlanForm ? 'Cancelar' : 'Novo plano'}</Btn>
          </div>
          {showTreatmentPlanForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16 }}>
              <Input label="Título" value={newTreatmentPlan.title} onChange={v=>setNewTreatmentPlan(e=>({...e,title:v}))} placeholder="Plano terapêutico"/>
              <Input label="Objetivos terapêuticos" value={newTreatmentPlan.objectives} onChange={v=>setNewTreatmentPlan(e=>({...e,objectives:v}))} rows={2}/>
              <Input label="Metas" value={newTreatmentPlan.goals} onChange={v=>setNewTreatmentPlan(e=>({...e,goals:v}))} rows={2}/>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                <Input label="Frequência" value={newTreatmentPlan.frequency} onChange={v=>setNewTreatmentPlan(e=>({...e,frequency:v}))} placeholder="2x por semana"/>
                <Input label="Duração prevista" value={newTreatmentPlan.estimated_duration} onChange={v=>setNewTreatmentPlan(e=>({...e,estimated_duration:v}))} placeholder="8 semanas"/>
              </div>
              <Input label="Orientações" value={newTreatmentPlan.guidelines} onChange={v=>setNewTreatmentPlan(e=>({...e,guidelines:v}))} rows={2}/>
              <Btn size="sm" onClick={createTreatmentPlan} loading={savingTreatmentPlan}>Criar plano</Btn>
            </div>
          )}
          {!treatmentPlans.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum plano terapêutico criado ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
              {treatmentPlans.map(tp => {
                const done = tp.treatment_plan_steps.filter(s => s.status === 'done').length
                const total = tp.treatment_plan_steps.length
                return (
                  <div key={tp.id} style={{ border:`1px solid ${T.nude}`, borderRadius:T.r14, padding:14 }}>
                    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:6 }}>
                      <span style={{ fontSize:14, fontWeight:700, color:T.dark }}>{tp.title}</span>
                      <Badge color={tp.status === 'active' ? 'sage' : 'amber'}>{tp.status === 'active' ? 'Ativo' : 'Arquivado'}</Badge>
                    </div>
                    {tp.objectives && <p style={{ fontSize:12, color:T.muted, margin:'0 0 6px' }}>{tp.objectives}</p>}
                    {total > 0 && <p style={{ fontSize:11, color:T.sage, fontWeight:700, margin:'0 0 8px' }}>Progresso: {done}/{total} etapas concluídas</p>}
                    <div style={{ display:'flex', flexDirection:'column', gap:4, marginBottom:8 }}>
                      {tp.treatment_plan_steps.sort((a,b)=>a.sort_order-b.sort_order).map(step => (
                        <div key={step.id} style={{ display:'flex', alignItems:'center', gap:8, fontSize:12 }}>
                          <select value={step.status} onChange={e=>toggleTreatmentPlanStepStatus(tp.id, step.id, e.target.value as TreatmentPlanStep['status'])}
                            style={{ fontSize:11, border:`1px solid ${T.nude}`, borderRadius:8, padding:'2px 6px', fontFamily:T.fontSans }}>
                            <option value="pending">Pendente</option>
                            <option value="in_progress">Em andamento</option>
                            <option value="done">Concluída</option>
                          </select>
                          <span style={{ color: step.status === 'done' ? T.muted : T.dark, textDecoration: step.status === 'done' ? 'line-through' : 'none' }}>{step.description}</span>
                        </div>
                      ))}
                    </div>
                    <div style={{ display:'flex', gap:8 }}>
                      <input value={newStepByPlan[tp.id] || ''} onChange={e=>setNewStepByPlan(s=>({...s,[tp.id]:e.target.value}))} placeholder="Nova etapa/atividade vinculada"
                        style={{ flex:1, fontSize:12, border:`1px solid ${T.nude}`, borderRadius:8, padding:'6px 10px', fontFamily:T.fontSans }}/>
                      <Btn size="sm" variant="outline" onClick={()=>addTreatmentPlanStep(tp.id)}>Adicionar</Btn>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 6px', display:'flex', alignItems:'center', gap:8 }}>
            <TrendingUp size={17} color={T.sage}/> Progressão — via Jornada
          </h2>
          <p style={{ fontSize:12, color:T.muted, margin:'0 0 14px' }}>Atividades, áudios, fotos e tarefas registrados pelo próprio paciente ou pelo responsável pela Organiza+ Jornada.</p>
          <div style={{ display:'flex', gap:10, marginBottom:12, flexWrap:'wrap' }}>
            <Select label="Tipo" value={fonoEntryTypeFilter} onChange={setFonoEntryTypeFilter}
              options={[{value:'',label:'Todos'},{value:'performance_checkin',label:'Desempenho'},{value:'audio_log',label:'Áudio'},{value:'photo_log',label:'Foto'},{value:'task_log',label:'Tarefa'},{value:'practice_log',label:'Prática'}]}/>
            <Select label="Período" value={fonoEntryDaysFilter} onChange={setFonoEntryDaysFilter}
              options={[{value:'30',label:'Últimos 30 dias'},{value:'90',label:'Últimos 90 dias'},{value:'9999',label:'Todo o período'}]}/>
          </div>
          {(() => {
            const cutoff = Date.now() - Number(fonoEntryDaysFilter) * 86400000
            const filtered = fonoJourneyEntries.filter(e =>
              (!fonoEntryTypeFilter || e.type_key === fonoEntryTypeFilter) &&
              new Date(e.entry_date+'T12:00').getTime() >= cutoff
            )
            if (!filtered.length) return <p style={{ fontSize:13, color:T.muted }}>Nenhum registro da Jornada neste período.</p>
            return (
              <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                {filtered.map(e => {
                  const def = ACTIVITY_DEFS[e.type_key as JourneyActivityKey]
                  const data = (e.data || {}) as Record<string, unknown>
                  return (
                    <div key={e.id} style={{ padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                      <p style={{ fontSize:12, fontWeight:700, color:T.sage, margin:'0 0 2px', display:'flex', alignItems:'center', gap:6 }}>
                        {def?.icon} {def?.label || e.type_key} — {format(new Date(e.entry_date+'T12:00'), 'dd/MM/yyyy')}
                        {e.submitted_by === 'responsavel' && <Badge color="blue">Enviado pelo responsável</Badge>}
                      </p>
                      <p style={{ fontSize:13, color:T.dark, margin:0 }}>
                        {def?.fields.filter(f => f.type !== 'photo' && f.type !== 'audio' && data[f.key]).map(f => `${f.label}: ${data[f.key]}`).join(' · ') || '—'}
                      </p>
                    </div>
                  )
                })}
              </div>
            )
          })()}
        </section>
        </>}

        {isTO && <>
        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px' }}>Anamnese ocupacional</h2>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14, marginBottom:4 }}>
            <Input label="Nome do responsável (quando aplicável)" value={occupationalForm.guardian_name} onChange={v=>setOccupationalForm(f=>({...f,guardian_name:v}))}/>
            <Input label="Telefone do responsável" value={occupationalForm.guardian_phone} onChange={v=>setOccupationalForm(f=>({...f,guardian_phone:v}))}/>
          </div>
          <Input label="Parentesco/relação com o paciente" value={occupationalForm.guardian_relationship} onChange={v=>setOccupationalForm(f=>({...f,guardian_relationship:v}))} placeholder="mãe, pai, tutor legal..."/>
          <Input label="Histórico de desenvolvimento" value={occupationalForm.occupational_development_history} onChange={v=>setOccupationalForm(f=>({...f,occupational_development_history:v}))} rows={2}/>
          <Input label="Contexto familiar" value={occupationalForm.occupational_family_context} onChange={v=>setOccupationalForm(f=>({...f,occupational_family_context:v}))} rows={2}/>
          <Input label="Contexto escolar/profissional (quando aplicável)" value={occupationalForm.occupational_school_work_context} onChange={v=>setOccupationalForm(f=>({...f,occupational_school_work_context:v}))} rows={2}/>
          <Input label="Queixas e dificuldades funcionais" value={occupationalForm.occupational_functional_complaints} onChange={v=>setOccupationalForm(f=>({...f,occupational_functional_complaints:v}))} rows={2}/>
          <Input label="Atividades cotidianas" value={occupationalForm.occupational_daily_activities_notes} onChange={v=>setOccupationalForm(f=>({...f,occupational_daily_activities_notes:v}))} rows={2}/>
          <Input label="Habilidades observadas" value={occupationalForm.occupational_skills_notes} onChange={v=>setOccupationalForm(f=>({...f,occupational_skills_notes:v}))} rows={2}/>
          <Input label="Interesses" value={occupationalForm.occupational_interests} onChange={v=>setOccupationalForm(f=>({...f,occupational_interests:v}))} rows={2}/>
          <Input label="Barreiras ambientais" value={occupationalForm.occupational_environmental_barriers} onChange={v=>setOccupationalForm(f=>({...f,occupational_environmental_barriers:v}))} rows={2}/>
          <Input label="Observações da anamnese" value={occupationalForm.occupational_anamnesis_notes} onChange={v=>setOccupationalForm(f=>({...f,occupational_anamnesis_notes:v}))} rows={2}/>
          <Btn size="sm" onClick={saveOccupationalForm} loading={savingOccupational}>Salvar anamnese</Btn>
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <HeartPulse size={17} color={T.sage}/> Avaliação funcional ({occupationalEvals.length})
            </h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowOccupationalEvalForm(v=>!v)}>{showOccupationalEvalForm ? 'Cancelar' : 'Nova avaliação'}</Btn>
          </div>
          <p style={{ fontSize:12, color:T.muted, margin:'0 0 14px' }}>Desempenho ocupacional nas atividades do dia a dia — não substitui instrumentos padronizados.</p>
          {showOccupationalEvalForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16 }}>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                <Input label="Autocuidado" value={newOccupationalEval.self_care} onChange={v=>setNewOccupationalEval(e=>({...e,self_care:v}))} rows={2}/>
                <Input label="Alimentação" value={newOccupationalEval.feeding} onChange={v=>setNewOccupationalEval(e=>({...e,feeding:v}))} rows={2}/>
                <Input label="Vestuário" value={newOccupationalEval.dressing} onChange={v=>setNewOccupationalEval(e=>({...e,dressing:v}))} rows={2}/>
                <Input label="Higiene" value={newOccupationalEval.hygiene} onChange={v=>setNewOccupationalEval(e=>({...e,hygiene:v}))} rows={2}/>
                <Input label="Banho" value={newOccupationalEval.bathing} onChange={v=>setNewOccupationalEval(e=>({...e,bathing:v}))} rows={2}/>
                <Input label="Uso do banheiro" value={newOccupationalEval.toilet_use} onChange={v=>setNewOccupationalEval(e=>({...e,toilet_use:v}))} rows={2}/>
                <Input label="Mobilidade funcional" value={newOccupationalEval.functional_mobility} onChange={v=>setNewOccupationalEval(e=>({...e,functional_mobility:v}))} rows={2}/>
                <Input label="Organização da rotina" value={newOccupationalEval.routine_organization} onChange={v=>setNewOccupationalEval(e=>({...e,routine_organization:v}))} rows={2}/>
                <Input label="Participação social" value={newOccupationalEval.social_participation} onChange={v=>setNewOccupationalEval(e=>({...e,social_participation:v}))} rows={2}/>
                <Input label="Atividades escolares" value={newOccupationalEval.school_activities} onChange={v=>setNewOccupationalEval(e=>({...e,school_activities:v}))} rows={2}/>
                <Input label="Atividades profissionais" value={newOccupationalEval.work_activities} onChange={v=>setNewOccupationalEval(e=>({...e,work_activities:v}))} rows={2}/>
                <Input label="Lazer" value={newOccupationalEval.leisure} onChange={v=>setNewOccupationalEval(e=>({...e,leisure:v}))} rows={2}/>
                <Input label="Independência nas tarefas" value={newOccupationalEval.task_independence} onChange={v=>setNewOccupationalEval(e=>({...e,task_independence:v}))} rows={2}/>
              </div>
              <Input label="Nível de assistência necessário" value={newOccupationalEval.assistance_level_notes} onChange={v=>setNewOccupationalEval(e=>({...e,assistance_level_notes:v}))} rows={2}/>
              <Input label="Dificuldades observadas" value={newOccupationalEval.difficulties} onChange={v=>setNewOccupationalEval(e=>({...e,difficulties:v}))} rows={2}/>
              <Input label="Capacidades observadas" value={newOccupationalEval.capabilities} onChange={v=>setNewOccupationalEval(e=>({...e,capabilities:v}))} rows={2}/>
              <Input label="Observações clínicas" value={newOccupationalEval.clinical_notes} onChange={v=>setNewOccupationalEval(e=>({...e,clinical_notes:v}))} rows={2}/>
              <Btn size="sm" onClick={addOccupationalEvaluation} loading={savingOccupationalEval}>Salvar avaliação</Btn>
            </div>
          )}
          {!occupationalEvals.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhuma avaliação funcional registrada ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
              {occupationalEvals.map(oe => (
                <div key={oe.id} style={{ padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                  <p style={{ fontSize:12, fontWeight:700, color:T.sage, margin:'0 0 4px' }}>{format(new Date(oe.evaluation_date+'T12:00'), 'dd/MM/yyyy')}</p>
                  <p style={{ fontSize:13, color:T.dark, margin:0 }}>
                    {[oe.self_care && `Autocuidado: ${oe.self_care}`, oe.functional_mobility && `Mobilidade: ${oe.functional_mobility}`, oe.task_independence && `Independência: ${oe.task_independence}`].filter(Boolean).join(' · ') || '—'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <ListChecks size={17} color={T.sage}/> Matriz de habilidades ({skillMatrixEntries.length})
            </h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowSkillMatrixForm(v=>!v)}>{showSkillMatrixForm ? 'Cancelar' : 'Novo lançamento'}</Btn>
          </div>
          <p style={{ fontSize:12, color:T.muted, margin:'0 0 14px' }}>Coordenação motora, planejamento motor, equilíbrio, organização, atenção funcional, sequenciamento, autonomia, interação social e participação — categorias livres, definidas por você.</p>
          {showSkillMatrixForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16 }}>
              <Input label="Categoria" value={newSkillMatrixEntry.category} onChange={v=>setNewSkillMatrixEntry(e=>({...e,category:v}))} placeholder="coordenação motora fina, planejamento motor, equilíbrio, organização, atenção funcional, sequenciamento, autonomia, interação social, participação..."/>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                <Input label="Habilidade específica (opcional)" value={newSkillMatrixEntry.skill_name} onChange={v=>setNewSkillMatrixEntry(e=>({...e,skill_name:v}))}/>
                <Input label="Nível de desempenho" value={newSkillMatrixEntry.performance_level} onChange={v=>setNewSkillMatrixEntry(e=>({...e,performance_level:v}))}/>
                <Input label="Data" type="date" value={newSkillMatrixEntry.assessed_date} onChange={v=>setNewSkillMatrixEntry(e=>({...e,assessed_date:v}))}/>
              </div>
              <Input label="Observações" value={newSkillMatrixEntry.observations} onChange={v=>setNewSkillMatrixEntry(e=>({...e,observations:v}))} rows={2}/>
              <Btn size="sm" onClick={addSkillMatrixEntry} loading={savingSkillMatrixEntry}>Salvar lançamento</Btn>
            </div>
          )}
          {!skillMatrixEntries.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum lançamento na matriz de habilidades ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
              {Object.entries(
                skillMatrixEntries.reduce<Record<string, SkillMatrixEntry[]>>((acc, e) => {
                  (acc[e.category] = acc[e.category] || []).push(e)
                  return acc
                }, {})
              ).map(([category, entries]) => (
                <div key={category} style={{ border:`1px solid ${T.nude}`, borderRadius:T.r14, padding:14 }}>
                  <p style={{ fontSize:13, fontWeight:700, color:T.dark, margin:'0 0 8px' }}>{category}</p>
                  <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
                    {entries.map(e => (
                      <p key={e.id} style={{ fontSize:12, color:T.muted, margin:0 }}>
                        {format(new Date(e.assessed_date+'T12:00'), 'dd/MM/yyyy')}{e.skill_name ? ` · ${e.skill_name}` : ''}{e.performance_level ? ` · ${e.performance_level}` : ''}{e.observations ? ` — ${e.observations}` : ''}
                      </p>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <Activity size={17} color={T.sage}/> Atividades de vida diária — AVDs ({adlRecords.length})
            </h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowAdlForm(v=>!v)}>{showAdlForm ? 'Cancelar' : 'Novo registro'}</Btn>
          </div>
          {showAdlForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16 }}>
              <Input label="Atividade" value={newAdlRecord.activity} onChange={v=>setNewAdlRecord(e=>({...e,activity:v}))} placeholder="alimentar-se, vestir-se, higiene pessoal, banho, escovação, uso do banheiro, preparação de alimentos, organização de objetos, rotina doméstica..."/>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                <Input label="Nível de independência" value={newAdlRecord.independence_level} onChange={v=>setNewAdlRecord(e=>({...e,independence_level:v}))} placeholder="independente, assistência parcial, assistência total..."/>
                <Input label="Data" type="date" value={newAdlRecord.record_date} onChange={v=>setNewAdlRecord(e=>({...e,record_date:v}))}/>
              </div>
              <Input label="Observações" value={newAdlRecord.notes} onChange={v=>setNewAdlRecord(e=>({...e,notes:v}))} rows={2}/>
              <Btn size="sm" onClick={addAdlRecord} loading={savingAdlRecord}>Salvar registro</Btn>
            </div>
          )}
          {!adlRecords.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum registro de AVD ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
              {Object.entries(
                adlRecords.reduce<Record<string, AdlRecord[]>>((acc, e) => {
                  (acc[e.activity] = acc[e.activity] || []).push(e)
                  return acc
                }, {})
              ).map(([activity, entries]) => (
                <div key={activity} style={{ border:`1px solid ${T.nude}`, borderRadius:T.r14, padding:14 }}>
                  <p style={{ fontSize:13, fontWeight:700, color:T.dark, margin:'0 0 8px' }}>{activity}</p>
                  <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
                    {entries.map(e => (
                      <p key={e.id} style={{ fontSize:12, color:T.muted, margin:0 }}>
                        {format(new Date(e.record_date+'T12:00'), 'dd/MM/yyyy')}{e.independence_level ? ` · ${e.independence_level}` : ''}{e.notes ? ` — ${e.notes}` : ''}
                      </p>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <Sparkles size={17} color={T.sage}/> Integração e processamento sensorial ({sensoryRecords.length})
            </h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowSensoryForm(v=>!v)}>{showSensoryForm ? 'Cancelar' : 'Novo registro'}</Btn>
          </div>
          <p style={{ fontSize:12, color:T.muted, margin:'0 0 14px' }}>Registro descritivo das respostas sensoriais observadas — não representa diagnóstico automático nem substitui instrumentos padronizados.</p>
          {showSensoryForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16 }}>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                <Input label="Sensibilidade tátil" value={newSensoryRecord.tactile_sensitivity} onChange={v=>setNewSensoryRecord(e=>({...e,tactile_sensitivity:v}))} rows={2}/>
                <Input label="Respostas auditivas" value={newSensoryRecord.auditory_responses} onChange={v=>setNewSensoryRecord(e=>({...e,auditory_responses:v}))} rows={2}/>
                <Input label="Respostas visuais" value={newSensoryRecord.visual_responses} onChange={v=>setNewSensoryRecord(e=>({...e,visual_responses:v}))} rows={2}/>
                <Input label="Experiências vestibulares" value={newSensoryRecord.vestibular_experiences} onChange={v=>setNewSensoryRecord(e=>({...e,vestibular_experiences:v}))} rows={2}/>
                <Input label="Experiências proprioceptivas" value={newSensoryRecord.proprioceptive_experiences} onChange={v=>setNewSensoryRecord(e=>({...e,proprioceptive_experiences:v}))} rows={2}/>
                <Input label="Aspectos sensoriais de alimentação (quando pertinente)" value={newSensoryRecord.feeding_oral_aspects} onChange={v=>setNewSensoryRecord(e=>({...e,feeding_oral_aspects:v}))} rows={2}/>
              </div>
              <Input label="Estratégias utilizadas" value={newSensoryRecord.strategies_used} onChange={v=>setNewSensoryRecord(e=>({...e,strategies_used:v}))} rows={2}/>
              <Input label="Observações clínicas" value={newSensoryRecord.clinical_notes} onChange={v=>setNewSensoryRecord(e=>({...e,clinical_notes:v}))} rows={2}/>
              <Btn size="sm" onClick={addSensoryRecord} loading={savingSensoryRecord}>Salvar registro</Btn>
            </div>
          )}
          {!sensoryRecords.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum registro sensorial ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
              {sensoryRecords.map(sr => (
                <div key={sr.id} style={{ padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                  <p style={{ fontSize:12, fontWeight:700, color:T.sage, margin:'0 0 4px' }}>{format(new Date(sr.record_date+'T12:00'), 'dd/MM/yyyy')}</p>
                  <p style={{ fontSize:13, color:T.dark, margin:0 }}>
                    {[sr.tactile_sensitivity && `Tátil: ${sr.tactile_sensitivity}`, sr.auditory_responses && `Auditiva: ${sr.auditory_responses}`, sr.vestibular_experiences && `Vestibular: ${sr.vestibular_experiences}`].filter(Boolean).join(' · ') || '—'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <BookOpen size={17} color={T.sage}/> Biblioteca de atividades
            </h2>
            <Link href="/dashboard/jornada/atividades" style={{ textDecoration:'none' }}>
              <Btn size="sm" variant="outline">Abrir biblioteca →</Btn>
            </Link>
          </div>
          <p style={{ fontSize:12, color:T.muted, margin:'10px 0 0' }}>Atividades de referência + suas atividades personalizadas, organizadas por habilidade (coordenação motora, autonomia, AVDs, planejamento motor, organização, habilidades funcionais, atividades sensoriais, participação social e mais).</p>
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <MapPin size={17} color={T.sage}/> Adaptações e acessibilidade ({occupationalAdaptations.length})
            </h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowAdaptationForm(v=>!v)}>{showAdaptationForm ? 'Cancelar' : 'Nova adaptação'}</Btn>
          </div>
          <p style={{ fontSize:12, color:T.muted, margin:'0 0 14px' }}>Adaptações de atividade, recursos de acessibilidade, tecnologia assistiva, adaptações ambientais, materiais adaptados, estratégias de apoio e orientações familiares.</p>
          {showAdaptationForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16 }}>
              <Input label="Categoria" value={newAdaptation.category} onChange={v=>setNewAdaptation(e=>({...e,category:v}))} placeholder="adaptação de atividade, recurso de acessibilidade, tecnologia assistiva, adaptação ambiental, material adaptado, estratégia de apoio, orientação familiar..."/>
              <Input label="Descrição" value={newAdaptation.description} onChange={v=>setNewAdaptation(e=>({...e,description:v}))} rows={2}/>
              {!!treatmentPlans.length && (
                <Select label="Vincular a um plano terapêutico (opcional)" value={newAdaptation.treatment_plan_id} onChange={v=>setNewAdaptation(e=>({...e,treatment_plan_id:v}))}
                  options={[{value:'',label:'Nenhum'}, ...treatmentPlans.map(tp => ({ value: tp.id, label: tp.title }))]}/>
              )}
              <Btn size="sm" onClick={addAdaptation} loading={savingAdaptation}>Salvar adaptação</Btn>
            </div>
          )}
          {!occupationalAdaptations.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhuma adaptação registrada ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {occupationalAdaptations.map(oa => (
                <div key={oa.id} style={{ padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                  <p style={{ fontSize:12, fontWeight:700, color:T.sage, margin:'0 0 2px' }}>{oa.category || 'Adaptação'}{oa.treatment_plan_id ? ' · vinculada a um plano terapêutico' : ''}</p>
                  <p style={{ fontSize:13, color:T.dark, margin:0 }}>{oa.description}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <ClipboardList size={17} color={T.sage}/> Plano terapêutico ({treatmentPlans.length})
            </h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowTreatmentPlanForm(v=>!v)}>{showTreatmentPlanForm ? 'Cancelar' : 'Novo plano'}</Btn>
          </div>
          {showTreatmentPlanForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16 }}>
              <Input label="Título" value={newTreatmentPlan.title} onChange={v=>setNewTreatmentPlan(e=>({...e,title:v}))} placeholder="Plano terapêutico ocupacional"/>
              <Input label="Objetivos terapêuticos" value={newTreatmentPlan.objectives} onChange={v=>setNewTreatmentPlan(e=>({...e,objectives:v}))} rows={2}/>
              <Input label="Metas funcionais" value={newTreatmentPlan.goals} onChange={v=>setNewTreatmentPlan(e=>({...e,goals:v}))} rows={2}/>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                <Input label="Frequência" value={newTreatmentPlan.frequency} onChange={v=>setNewTreatmentPlan(e=>({...e,frequency:v}))} placeholder="2x por semana"/>
                <Input label="Duração prevista" value={newTreatmentPlan.estimated_duration} onChange={v=>setNewTreatmentPlan(e=>({...e,estimated_duration:v}))} placeholder="8 semanas"/>
              </div>
              <Input label="Orientações e adaptações" value={newTreatmentPlan.guidelines} onChange={v=>setNewTreatmentPlan(e=>({...e,guidelines:v}))} rows={2}/>
              <Btn size="sm" onClick={createTreatmentPlan} loading={savingTreatmentPlan}>Criar plano</Btn>
            </div>
          )}
          {!treatmentPlans.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum plano terapêutico criado ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
              {treatmentPlans.map(tp => {
                const done = tp.treatment_plan_steps.filter(s => s.status === 'done').length
                const total = tp.treatment_plan_steps.length
                return (
                  <div key={tp.id} style={{ border:`1px solid ${T.nude}`, borderRadius:T.r14, padding:14 }}>
                    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:6 }}>
                      <span style={{ fontSize:14, fontWeight:700, color:T.dark }}>{tp.title}</span>
                      <Badge color={tp.status === 'active' ? 'sage' : 'amber'}>{tp.status === 'active' ? 'Ativo' : 'Arquivado'}</Badge>
                    </div>
                    {tp.objectives && <p style={{ fontSize:12, color:T.muted, margin:'0 0 6px' }}>{tp.objectives}</p>}
                    {total > 0 && <p style={{ fontSize:11, color:T.sage, fontWeight:700, margin:'0 0 8px' }}>Progresso: {done}/{total} etapas concluídas</p>}
                    <div style={{ display:'flex', flexDirection:'column', gap:4, marginBottom:8 }}>
                      {tp.treatment_plan_steps.sort((a,b)=>a.sort_order-b.sort_order).map(step => (
                        <div key={step.id} style={{ display:'flex', alignItems:'center', gap:8, fontSize:12 }}>
                          <select value={step.status} onChange={e=>toggleTreatmentPlanStepStatus(tp.id, step.id, e.target.value as TreatmentPlanStep['status'])}
                            style={{ fontSize:11, border:`1px solid ${T.nude}`, borderRadius:8, padding:'2px 6px', fontFamily:T.fontSans }}>
                            <option value="pending">Pendente</option>
                            <option value="in_progress">Em andamento</option>
                            <option value="done">Concluída</option>
                          </select>
                          <span style={{ color: step.status === 'done' ? T.muted : T.dark, textDecoration: step.status === 'done' ? 'line-through' : 'none' }}>{step.description}</span>
                        </div>
                      ))}
                    </div>
                    <div style={{ display:'flex', gap:8 }}>
                      <input value={newStepByPlan[tp.id] || ''} onChange={e=>setNewStepByPlan(s=>({...s,[tp.id]:e.target.value}))} placeholder="Nova etapa/atividade vinculada"
                        style={{ flex:1, fontSize:12, border:`1px solid ${T.nude}`, borderRadius:8, padding:'6px 10px', fontFamily:T.fontSans }}/>
                      <Btn size="sm" variant="outline" onClick={()=>addTreatmentPlanStep(tp.id)}>Adicionar</Btn>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 6px', display:'flex', alignItems:'center', gap:8 }}>
            <TrendingUp size={17} color={T.sage}/> Progressão — via Jornada
          </h2>
          <p style={{ fontSize:12, color:T.muted, margin:'0 0 14px' }}>Atividades, fotos, vídeos e tarefas registrados pelo próprio paciente ou pelo responsável pela Organiza+ Jornada.</p>
          <div style={{ display:'flex', gap:10, marginBottom:12, flexWrap:'wrap' }}>
            <Select label="Tipo" value={toEntryTypeFilter} onChange={setToEntryTypeFilter}
              options={[{value:'',label:'Todos'},{value:'task_log',label:'Atividade'},{value:'photo_log',label:'Foto'},{value:'video_log',label:'Vídeo'},{value:'practice_log',label:'Prática'},{value:'performance_checkin',label:'Desempenho'}]}/>
            <Select label="Período" value={toEntryDaysFilter} onChange={setToEntryDaysFilter}
              options={[{value:'30',label:'Últimos 30 dias'},{value:'90',label:'Últimos 90 dias'},{value:'9999',label:'Todo o período'}]}/>
          </div>
          {(() => {
            const cutoff = Date.now() - Number(toEntryDaysFilter) * 86400000
            const filtered = toJourneyEntries.filter(e =>
              (!toEntryTypeFilter || e.type_key === toEntryTypeFilter) &&
              new Date(e.entry_date+'T12:00').getTime() >= cutoff
            )
            if (!filtered.length) return <p style={{ fontSize:13, color:T.muted }}>Nenhum registro da Jornada neste período.</p>
            return (
              <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                {filtered.map(e => {
                  const def = ACTIVITY_DEFS[e.type_key as JourneyActivityKey]
                  const data = (e.data || {}) as Record<string, unknown>
                  return (
                    <div key={e.id} style={{ padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                      <p style={{ fontSize:12, fontWeight:700, color:T.sage, margin:'0 0 2px', display:'flex', alignItems:'center', gap:6 }}>
                        {def?.icon} {def?.label || e.type_key} — {format(new Date(e.entry_date+'T12:00'), 'dd/MM/yyyy')}
                        {e.submitted_by === 'responsavel' && <Badge color="blue">Enviado pelo responsável</Badge>}
                      </p>
                      <p style={{ fontSize:13, color:T.dark, margin:0 }}>
                        {def?.fields.filter(f => f.type !== 'photo' && f.type !== 'audio' && f.type !== 'video' && data[f.key]).map(f => `${f.label}: ${data[f.key]}`).join(' · ') || '—'}
                      </p>
                    </div>
                  )
                })}
              </div>
            )
          })()}
        </section>
        </>}

        {/* Seções exclusivas do painel de Medicina */}
        {(isMed || isOdonto || isVet) && <>
        {isMed && <>
        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px' }}>Anamnese médica</h2>
          <Input label="Histórico familiar" value={medForm.medical_family_history} onChange={v=>setMedForm(f=>({...f,medical_family_history:v}))} rows={2}/>
          <Input label="Histórico cirúrgico" value={medForm.medical_surgical_history} onChange={v=>setMedForm(f=>({...f,medical_surgical_history:v}))} rows={2}/>
          <Input label="Hábitos relevantes" value={medForm.medical_relevant_habits} onChange={v=>setMedForm(f=>({...f,medical_relevant_habits:v}))} rows={2} hint="Tabagismo, etilismo, atividade física, outros hábitos relevantes."/>
          <Input label="Observações gerais da anamnese" value={medForm.medical_anamnesis_notes} onChange={v=>setMedForm(f=>({...f,medical_anamnesis_notes:v}))} rows={2}/>
          <Btn size="sm" onClick={saveMedForm} loading={savingMedForm}>Salvar</Btn>
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0 }}>Modelos de anamnese por especialidade</h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowTemplateForm(v=>!v)}>{showTemplateForm ? 'Cancelar' : 'Novo modelo'}</Btn>
          </div>
          {showTemplateForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16, display:'flex', flexDirection:'column', gap:10 }}>
              <Input label="Título do modelo" value={newTemplate.title} onChange={v=>setNewTemplate(f=>({...f,title:v}))}/>
              <Input label="Especialidade (vazio = modelo geral)" value={newTemplate.specialty} onChange={v=>setNewTemplate(f=>({...f,specialty:v}))}/>
              <Input label="Perguntas (uma por linha)" value={newTemplate.questionsText} onChange={v=>setNewTemplate(f=>({...f,questionsText:v}))} rows={5}/>
              <Btn size="sm" onClick={addAnamnesisTemplate} loading={savingTemplate}>Salvar modelo</Btn>
            </div>
          )}
          {!anamnesisTemplates.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum modelo criado ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
              {anamnesisTemplates.map(t => (
                <div key={t.id} style={{ fontSize:13, color:T.dark, padding:'6px 0', borderBottom:`1px solid ${T.nude}` }}>
                  <b>{t.title}</b>{t.specialty ? ` — ${t.specialty}` : ' — geral'} ({t.questions.length} pergunta{t.questions.length===1?'':'s'})
                </div>
              ))}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px' }}>Preencher anamnese</h2>
          {!anamnesisTemplates.length ? <p style={{ fontSize:13, color:T.muted }}>Crie um modelo acima para preencher a anamnese.</p> : (
            <>
              <Select label="Modelo" value={selectedTemplateId} onChange={setSelectedTemplateId}
                options={[{value:'',label:'Selecione...'}, ...anamnesisTemplates.map(t=>({value:t.id,label:`${t.title}${t.specialty?` — ${t.specialty}`:''}`}))]}/>
              {selectedTemplateId && (
                <div style={{ marginTop:14, display:'flex', flexDirection:'column', gap:10 }}>
                  {anamnesisTemplates.find(t=>t.id===selectedTemplateId)?.questions.map(q => (
                    <Input key={q.key} label={q.label} value={anamnesisAnswers[q.key]||''} onChange={v=>setAnamnesisAnswers(a=>({...a,[q.key]:v}))} rows={2}/>
                  ))}
                  <Btn size="sm" onClick={saveAnamnesisResponse} loading={savingAnamnesisResponse}>Salvar respostas</Btn>
                </div>
              )}
              {!!anamnesisResponses.length && (
                <div style={{ marginTop:16, display:'flex', flexDirection:'column', gap:8 }}>
                  <p style={{ fontSize:12, fontWeight:700, color:T.muted }}>Respostas anteriores</p>
                  {anamnesisResponses.map(r => (
                    <p key={r.id} style={{ fontSize:12, color:T.dark, margin:0 }}>{format(new Date(r.response_date+'T12:00'),'dd/MM/yyyy')} — {Object.values(r.answers).filter(Boolean).length} resposta(s)</p>
                  ))}
                </div>
              )}
            </>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <Stethoscope size={17} color={T.sage}/> Prontuário médico ({consultations.length})
            </h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowConsultationForm(v=>!v)}>{showConsultationForm ? 'Cancelar' : 'Nova consulta'}</Btn>
          </div>
          <p style={{ fontSize:12, color:T.muted, margin:'0 0 14px' }}>Histórico cronológico, sem edição — uma correção ou complemento entra como nova consulta.</p>
          {showConsultationForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16, display:'flex', flexDirection:'column', gap:10 }}>
              <Input label="Motivo da consulta" value={newConsultation.reason} onChange={v=>setNewConsultation(f=>({...f,reason:v}))}/>
              <Input label="Queixa principal" value={newConsultation.chief_complaint} onChange={v=>setNewConsultation(f=>({...f,chief_complaint:v}))}/>
              <Input label="História da doença atual (HDA)" value={newConsultation.history_present_illness} onChange={v=>setNewConsultation(f=>({...f,history_present_illness:v}))} rows={2}/>
              <Input label="Antecedentes pessoais" value={newConsultation.personal_history} onChange={v=>setNewConsultation(f=>({...f,personal_history:v}))} rows={2}/>
              <Input label="Antecedentes familiares" value={newConsultation.family_history} onChange={v=>setNewConsultation(f=>({...f,family_history:v}))} rows={2}/>
              <Input label="Revisão de sistemas" value={newConsultation.review_of_systems} onChange={v=>setNewConsultation(f=>({...f,review_of_systems:v}))} rows={2}/>
              <Input label="Exame físico" value={newConsultation.physical_exam} onChange={v=>setNewConsultation(f=>({...f,physical_exam:v}))} rows={2}/>
              <Input label="Hipóteses diagnósticas" value={newConsultation.diagnostic_hypotheses} onChange={v=>setNewConsultation(f=>({...f,diagnostic_hypotheses:v}))} rows={2}/>
              <Input label="Condutas" value={newConsultation.conduct} onChange={v=>setNewConsultation(f=>({...f,conduct:v}))} rows={2}/>
              <Input label="Plano de acompanhamento" value={newConsultation.follow_up_plan} onChange={v=>setNewConsultation(f=>({...f,follow_up_plan:v}))} rows={2}/>
              <Input label="Orientações" value={newConsultation.guidance} onChange={v=>setNewConsultation(f=>({...f,guidance:v}))} rows={2}/>
              <Input label="Resumo de encaminhamentos" value={newConsultation.referrals_summary} onChange={v=>setNewConsultation(f=>({...f,referrals_summary:v}))} rows={2}/>
              <Btn size="sm" onClick={addConsultation} loading={savingConsultation}>Salvar consulta</Btn>
            </div>
          )}
          {!consultations.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhuma consulta registrada ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
              {consultations.map(c => (
                <div key={c.id} style={{ borderLeft:`3px solid ${T.sageP}`, paddingLeft:14 }}>
                  <p style={{ fontSize:12, fontWeight:700, color:T.sage, margin:'0 0 4px' }}>{format(new Date(c.consultation_date+'T12:00'), "dd 'de' MMM yyyy", { locale: ptBR })}</p>
                  {c.reason && <p style={{ fontSize:13, color:T.dark, margin:'0 0 2px' }}><b>Motivo:</b> {c.reason}</p>}
                  {c.chief_complaint && <p style={{ fontSize:13, color:T.dark, margin:'0 0 2px' }}><b>Queixa principal:</b> {c.chief_complaint}</p>}
                  {c.diagnostic_hypotheses && <p style={{ fontSize:13, color:T.dark, margin:'0 0 2px' }}><b>Hipóteses:</b> {c.diagnostic_hypotheses}</p>}
                  {c.conduct && <p style={{ fontSize:13, color:T.dark, margin:'0 0 2px' }}><b>Conduta:</b> {c.conduct}</p>}
                  {c.follow_up_plan && <p style={{ fontSize:13, color:T.mid, margin:0, fontStyle:'italic' }}>{c.follow_up_plan}</p>}
                </div>
              ))}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <HeartPulse size={17} color={T.sage}/> Sinais vitais ({vitalSignsList.length})
            </h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowVitalForm(v=>!v)}>{showVitalForm ? 'Cancelar' : 'Novo registro'}</Btn>
          </div>
          <p style={{ fontSize:12, color:T.muted, margin:'0 0 14px' }}>Registre apenas valores efetivamente medidos — nunca preencha automaticamente.</p>
          {showVitalForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16 }}>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                <Input label="PA sistólica" type="number" value={newVital.blood_pressure_systolic} onChange={v=>setNewVital(f=>({...f,blood_pressure_systolic:v}))}/>
                <Input label="PA diastólica" type="number" value={newVital.blood_pressure_diastolic} onChange={v=>setNewVital(f=>({...f,blood_pressure_diastolic:v}))}/>
                <Input label="FC (bpm)" type="number" value={newVital.heart_rate} onChange={v=>setNewVital(f=>({...f,heart_rate:v}))}/>
                <Input label="FR (irpm)" type="number" value={newVital.respiratory_rate} onChange={v=>setNewVital(f=>({...f,respiratory_rate:v}))}/>
                <Input label="Temperatura (°C)" type="number" value={newVital.temperature_c} onChange={v=>setNewVital(f=>({...f,temperature_c:v}))}/>
                <Input label="SpO2 (%)" type="number" value={newVital.spo2} onChange={v=>setNewVital(f=>({...f,spo2:v}))}/>
                <Input label="Peso (kg)" type="number" value={newVital.weight_kg} onChange={v=>setNewVital(f=>({...f,weight_kg:v}))}/>
                <Input label="Altura (cm)" type="number" value={newVital.height_cm} onChange={v=>setNewVital(f=>({...f,height_cm:v}))}/>
              </div>
              <Input label="Observações" value={newVital.notes} onChange={v=>setNewVital(f=>({...f,notes:v}))} rows={2}/>
              <Btn size="sm" onClick={addVitalSigns} loading={savingVital}>Salvar</Btn>
            </div>
          )}
          {!vitalSignsList.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum registro de sinais vitais ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {vitalSignsList.map(v => (
                <div key={v.id} style={{ fontSize:13, color:T.dark, padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                  {format(new Date(v.recorded_at), 'dd/MM/yyyy HH:mm')} — {[
                    v.blood_pressure_systolic && v.blood_pressure_diastolic ? `PA ${v.blood_pressure_systolic}/${v.blood_pressure_diastolic}` : null,
                    v.heart_rate ? `FC ${v.heart_rate}bpm` : null, v.temperature_c ? `${v.temperature_c}°C` : null,
                    v.spo2 ? `SpO2 ${v.spo2}%` : null, v.weight_kg ? `${v.weight_kg}kg` : null, v.bmi ? `IMC ${v.bmi}` : null,
                  ].filter(Boolean).join(' · ') || '—'}
                </div>
              ))}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0 }}>Diagnósticos e problemas clínicos ({medConditions.length})</h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowConditionForm(v=>!v)}>{showConditionForm ? 'Cancelar' : 'Novo diagnóstico'}</Btn>
          </div>
          {showConditionForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16, display:'flex', flexDirection:'column', gap:10 }}>
              <Input label="Nome" value={newCondition.name} onChange={v=>setNewCondition(f=>({...f,name:v}))}/>
              <Input label="CID (quando aplicável)" value={newCondition.icd_code} onChange={v=>setNewCondition(f=>({...f,icd_code:v}))}/>
              <Input label="Classificação" value={newCondition.classification} onChange={v=>setNewCondition(f=>({...f,classification:v}))}/>
              <Select label="Status" value={newCondition.status} onChange={v=>setNewCondition(f=>({...f,status:v as MedicalCondition['status']}))}
                options={[{value:'hipotese',label:'Hipótese clínica'},{value:'confirmado',label:'Diagnóstico confirmado'},{value:'preexistente',label:'Condição preexistente'}]}/>
              <Input label="Observações" value={newCondition.notes} onChange={v=>setNewCondition(f=>({...f,notes:v}))} rows={2}/>
              <Btn size="sm" onClick={addCondition} loading={savingCondition}>Salvar</Btn>
            </div>
          )}
          {!medConditions.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum diagnóstico registrado ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {medConditions.map(c => (
                <div key={c.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                  <span style={{ fontSize:13, color:T.dark }}>{c.name}{c.icd_code ? ` (${c.icd_code})` : ''} — {format(new Date(c.record_date+'T12:00'),'dd/MM/yyyy')}</span>
                  <Badge color={c.status === 'confirmado' ? 'green' : c.status === 'preexistente' ? 'blue' : 'amber'}>{c.status === 'confirmado' ? 'Confirmado' : c.status === 'preexistente' ? 'Preexistente' : 'Hipótese'}</Badge>
                </div>
              ))}
            </div>
          )}
        </section>
        </>}

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <Pill size={17} color={T.sage}/> Medicamentos ({medications.length})
            </h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowMedicationForm(v=>!v)}>{showMedicationForm ? 'Cancelar' : 'Novo medicamento'}</Btn>
          </div>
          {showMedicationForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16, display:'flex', flexDirection:'column', gap:10 }}>
              <Input label="Nome" value={newMedication.name} onChange={v=>setNewMedication(f=>({...f,name:v}))}/>
              <Input label="Princípio ativo" value={newMedication.active_ingredient} onChange={v=>setNewMedication(f=>({...f,active_ingredient:v}))}/>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                <Input label="Apresentação" value={newMedication.presentation} onChange={v=>setNewMedication(f=>({...f,presentation:v}))}/>
                <Input label="Dosagem" value={newMedication.dosage} onChange={v=>setNewMedication(f=>({...f,dosage:v}))}/>
                <Input label="Via" value={newMedication.route} onChange={v=>setNewMedication(f=>({...f,route:v}))}/>
                <Input label="Frequência" value={newMedication.frequency} onChange={v=>setNewMedication(f=>({...f,frequency:v}))}/>
              </div>
              <Input label="Data de início" type="date" value={newMedication.start_date} onChange={v=>setNewMedication(f=>({...f,start_date:v}))}/>
              <Input label="Observações" value={newMedication.notes} onChange={v=>setNewMedication(f=>({...f,notes:v}))} rows={2}/>
              <Btn size="sm" onClick={addMedication} loading={savingMedication}>Salvar</Btn>
            </div>
          )}
          {!medications.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum medicamento registrado ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {medications.map(m => (
                <div key={m.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                  <span style={{ fontSize:13, color:T.dark }}>{m.name}{m.dosage ? ` · ${m.dosage}` : ''}{m.frequency ? ` · ${m.frequency}` : ''}</span>
                  <select value={m.status} onChange={e=>setMedicationStatus(m.id, e.target.value as Medication['status'])}
                    style={{ fontSize:11, padding:'4px 8px', borderRadius:T.r100, border:`1px solid ${T.nude}` }}>
                    <option value="ativo">Ativo</option><option value="suspenso">Suspenso</option><option value="encerrado">Encerrado</option>
                  </select>
                </div>
              ))}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <AlertTriangle size={17} color={T.amber}/> Alergias e reações adversas ({allergies.length})
            </h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowAllergyForm(v=>!v)}>{showAllergyForm ? 'Cancelar' : 'Nova alergia'}</Btn>
          </div>
          {showAllergyForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16, display:'flex', flexDirection:'column', gap:10 }}>
              <Input label="Substância" value={newAllergy.substance} onChange={v=>setNewAllergy(f=>({...f,substance:v}))}/>
              <Input label="Reação" value={newAllergy.reaction} onChange={v=>setNewAllergy(f=>({...f,reaction:v}))}/>
              <Input label="Gravidade informada" value={newAllergy.severity} onChange={v=>setNewAllergy(f=>({...f,severity:v}))}/>
              <Input label="Observações" value={newAllergy.notes} onChange={v=>setNewAllergy(f=>({...f,notes:v}))} rows={2}/>
              <Btn size="sm" onClick={addAllergy} loading={savingAllergy}>Salvar</Btn>
            </div>
          )}
          {!allergies.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhuma alergia registrada ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
              {allergies.map(a => (
                <p key={a.id} style={{ fontSize:13, color:T.dark, margin:0, padding:'6px 0', borderBottom:`1px solid ${T.nude}` }}>
                  <b>{a.substance}</b>{a.reaction ? ` — ${a.reaction}` : ''}{a.severity ? ` (${a.severity})` : ''}
                </p>
              ))}
            </div>
          )}
        </section>

        {!isNurse && (
        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0 }}>Prescrições ({prescriptions.length})</h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowPrescriptionForm(v=>!v)}>{showPrescriptionForm ? 'Cancelar' : 'Nova prescrição'}</Btn>
          </div>
          <p style={{ fontSize:12, color:T.muted, margin:'0 0 14px' }}>O documento gerado só tem validade legal após assinatura (física ou digital) do profissional, aplicada fora desta plataforma.</p>
          {showPrescriptionForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16, display:'flex', flexDirection:'column', gap:10 }}>
              {prescriptionItems.map((it, i) => (
                <div key={i} style={{ display:'grid', gridTemplateColumns:'2fr 1fr 1fr 1fr 1fr', gap:8 }}>
                  <input placeholder="Medicamento" value={it.medication_name} onChange={e=>setPrescriptionItems(p=>p.map((x,idx)=>idx===i?{...x,medication_name:e.target.value}:x))} style={{ padding:'8px 10px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r10 }}/>
                  <input placeholder="Dosagem" value={it.dosage} onChange={e=>setPrescriptionItems(p=>p.map((x,idx)=>idx===i?{...x,dosage:e.target.value}:x))} style={{ padding:'8px 10px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r10 }}/>
                  <input placeholder="Via" value={it.route} onChange={e=>setPrescriptionItems(p=>p.map((x,idx)=>idx===i?{...x,route:e.target.value}:x))} style={{ padding:'8px 10px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r10 }}/>
                  <input placeholder="Frequência" value={it.frequency} onChange={e=>setPrescriptionItems(p=>p.map((x,idx)=>idx===i?{...x,frequency:e.target.value}:x))} style={{ padding:'8px 10px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r10 }}/>
                  <input placeholder="Duração" value={it.duration} onChange={e=>setPrescriptionItems(p=>p.map((x,idx)=>idx===i?{...x,duration:e.target.value}:x))} style={{ padding:'8px 10px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r10 }}/>
                </div>
              ))}
              <Btn size="sm" variant="outline" onClick={()=>setPrescriptionItems(p=>[...p,{ medication_name:'', dosage:'', route:'', frequency:'', duration:'' }])} icon={<Plus size={14}/>}>Adicionar item</Btn>
              <Input label="Orientações gerais" value={prescriptionGuidance} onChange={setPrescriptionGuidance} rows={2}/>
              <Btn size="sm" onClick={addPrescription} loading={savingPrescription}>Salvar prescrição</Btn>
            </div>
          )}
          {!prescriptions.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhuma prescrição emitida ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {prescriptions.map(rx => (
                <div key={rx.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                  <span style={{ fontSize:13, color:T.dark }}>{format(new Date(rx.issued_at),'dd/MM/yyyy')} — {rx.prescription_items.length} item(ns)</span>
                  <Btn size="sm" variant="outline" onClick={()=>printPrescription(rx)} icon={<Printer size={14}/>}>Gerar documento</Btn>
                </div>
              ))}
            </div>
          )}
        </section>
        )}

        {(isMed || isVet) && <>
        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0 }}>Exames ({medExams.length})</h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowExamForm(v=>!v)}>{showExamForm ? 'Cancelar' : 'Solicitar exame'}</Btn>
          </div>
          {showExamForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16, display:'flex', flexDirection:'column', gap:10 }}>
              <Input label="Nome do exame" value={newExam.exam_name} onChange={v=>setNewExam(f=>({...f,exam_name:v}))}/>
              <Input label="Categoria" value={newExam.category} onChange={v=>setNewExam(f=>({...f,category:v}))} placeholder="laboratorial, imagem..."/>
              <Input label="Instituição" value={newExam.institution} onChange={v=>setNewExam(f=>({...f,institution:v}))}/>
              <Input label="Data da solicitação" type="date" value={newExam.requested_at} onChange={v=>setNewExam(f=>({...f,requested_at:v}))}/>
              <Input label="Observações" value={newExam.notes} onChange={v=>setNewExam(f=>({...f,notes:v}))} rows={2}/>
              <Btn size="sm" onClick={addExam} loading={savingExam}>Salvar solicitação</Btn>
            </div>
          )}
          {!medExams.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum exame solicitado ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
              {medExams.map(ex => (
                <div key={ex.id} style={{ padding:'10px 0', borderBottom:`1px solid ${T.nude}` }}>
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:6 }}>
                    <span style={{ fontSize:13, color:T.dark }}>{ex.exam_name}{ex.institution ? ` — ${ex.institution}` : ''}</span>
                    <Badge color={ex.status === 'revisado' ? 'green' : ex.status === 'resultado_disponivel' ? 'amber' : 'blue'}>
                      {ex.status === 'solicitado' ? 'Solicitado' : ex.status === 'aguardando_resultado' ? 'Aguardando resultado' : ex.status === 'resultado_disponivel' ? 'Aguardando revisão' : 'Revisado'}
                    </Badge>
                  </div>
                  <div style={{ display:'flex', gap:8, alignItems:'center', flexWrap:'wrap' }}>
                    <label style={{ fontSize:11, color:T.sage, cursor:'pointer' }}>
                      {uploadingExamFile === ex.id ? 'Enviando...' : 'Anexar resultado'}
                      <input type="file" hidden disabled={uploadingExamFile === ex.id} onChange={e=>e.target.files?.[0] && uploadExamResult(ex.id, e.target.files[0])}/>
                    </label>
                    {ex.status !== 'revisado' && ex.status !== 'solicitado' && <button onClick={()=>setExamStatus(ex.id,'revisado')} style={{ fontSize:11, color:T.sage, background:'none', border:'none', cursor:'pointer' }}>Marcar como revisado</button>}
                    <label style={{ fontSize:11, color:T.muted, display:'flex', alignItems:'center', gap:4, cursor:'pointer' }}>
                      <input type="checkbox" checked={ex.shared_with_patient} onChange={e=>toggleExamShared(ex.id, e.target.checked)}/> Compartilhar com o paciente
                    </label>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
        </>}

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px' }}>{isOdonto ? 'Documentos odontológicos' : isVet ? 'Documentos veterinários' : isNurse ? 'Documentos de enfermagem' : 'Documentos médicos'}</h2>
          <div style={{ display:'flex', flexWrap:'wrap', gap:8, marginBottom:16 }}>
            {(isOdonto
              ? ['atestado_medico','relatorio_medico','encaminhamento_medico','orientacao_medica','orientacao_pos_procedimento']
              : isNurse ? ['relatorio_medico','encaminhamento_medico','orientacao_medica']
              : ['atestado_medico','relatorio_medico','encaminhamento_medico','orientacao_medica']
            ).map(id => (
              <button key={id} onClick={()=>openMedDocTemplate(id as DocTemplateId)} style={{ display:'flex', alignItems:'center', gap:6, padding:'8px 14px', borderRadius:T.r100, border:`1px solid ${T.nude}`, background:T.off, fontSize:12, cursor:'pointer' }}>
                <FileText size={14} color={T.sage}/> {((isOdonto || isNurse) ? DOC_TEMPLATES_ODONTO[id as DocTemplateId] : null)?.label || DOC_TEMPLATES[id as DocTemplateId].label}
              </button>
            ))}
          </div>
          {medDocText && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16 }}>
              <textarea value={medDocText} onChange={e=>setMedDocText(e.target.value)} rows={12}
                style={{ width:'100%', padding:'10px', fontSize:12, fontFamily:'monospace', border:`1px solid ${T.nude}`, borderRadius:T.r10, boxSizing:'border-box' }}/>
              <div style={{ display:'flex', gap:8, marginTop:10, flexWrap:'wrap' }}>
                <Btn size="sm" variant="outline" onClick={printMedDocText} icon={<Printer size={14}/>}>Imprimir/assinar</Btn>
                <Btn size="sm" variant="outline" onClick={()=>saveMedDocument(false)} loading={savingMedDocument}>Salvar no histórico</Btn>
                <Btn size="sm" onClick={()=>saveMedDocument(true)} loading={savingMedDocument} icon={<Send size={14}/>}>Salvar e compartilhar</Btn>
              </div>
            </div>
          )}
          {!!medDocuments.length && (
            <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
              <p style={{ fontSize:12, fontWeight:700, color:T.muted }}>Histórico de documentos</p>
              {medDocuments.map(d => (
                <p key={d.id} style={{ fontSize:12, color:T.dark, margin:0 }}>{format(new Date(d.issued_at),'dd/MM/yyyy')} — {d.title || d.document_type}{d.shared_with_patient ? ' · compartilhado' : ''}</p>
              ))}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0 }}>Encaminhamentos ({referrals.length})</h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowReferralForm(v=>!v)}>{showReferralForm ? 'Cancelar' : 'Novo encaminhamento'}</Btn>
          </div>
          {showReferralForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16, display:'flex', flexDirection:'column', gap:10 }}>
              <Input label="Destino (profissional/especialidade)" value={newReferral.destination} onChange={v=>setNewReferral(f=>({...f,destination:v}))}/>
              <Input label="Motivo" value={newReferral.reason} onChange={v=>setNewReferral(f=>({...f,reason:v}))} rows={2}/>
              <Input label="Resumo clínico" value={newReferral.clinical_summary} onChange={v=>setNewReferral(f=>({...f,clinical_summary:v}))} rows={2}/>
              <Input label="Orientações" value={newReferral.guidance} onChange={v=>setNewReferral(f=>({...f,guidance:v}))} rows={2}/>
              <Btn size="sm" onClick={addReferral} loading={savingReferral}>Salvar</Btn>
            </div>
          )}
          {!referrals.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum encaminhamento registrado ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {referrals.map(r => (
                <div key={r.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                  <span style={{ fontSize:13, color:T.dark }}>{r.destination} — {format(new Date(r.referral_date+'T12:00'),'dd/MM/yyyy')}</span>
                  <select value={r.status} onChange={e=>setReferralStatus(r.id, e.target.value as Referral['status'])}
                    style={{ fontSize:11, padding:'4px 8px', borderRadius:T.r100, border:`1px solid ${T.nude}` }}>
                    <option value="pendente">Pendente</option><option value="realizado">Realizado</option><option value="cancelado">Cancelado</option>
                  </select>
                </div>
              ))}
            </div>
          )}
        </section>

        {isVet && <>
        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px' }}>Tutor</h2>
          {vetTutor ? (
            <div>
              <p style={{ fontSize:14, color:T.dark, margin:'0 0 4px', fontWeight:600 }}>{vetTutor.name}</p>
              <p style={{ fontSize:13, color:T.muted, margin:'0 0 10px' }}>
                {vetTutor.phone || '—'}{vetTutor.email ? ` · ${vetTutor.email}` : ''}{vetTutor.cpf ? ` · CPF ${vetTutor.cpf}` : ''}
              </p>
              {!!vetTutorAnimals.length && (
                <div style={{ marginBottom:10 }}>
                  <p style={{ fontSize:12, fontWeight:700, color:T.muted, margin:'0 0 6px' }}>Outros animais deste tutor</p>
                  <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
                    {vetTutorAnimals.map(a => (
                      <Link key={a.id} href={`/dashboard/pacientes/${a.id}`} style={{ fontSize:13, color:T.sage }}>{a.name}</Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
              <p style={{ fontSize:13, color:T.muted, margin:0 }}>Nenhum tutor vinculado a este animal ainda.</p>
              {!!vetOtherTutors.length && (
                <div style={{ display:'flex', gap:8, alignItems:'flex-end', flexWrap:'wrap' }}>
                  <div style={{ flex:'1 1 240px' }}>
                    <Select label="Vincular tutor já cadastrado" value={selectedExistingTutorId} onChange={setSelectedExistingTutorId}
                      options={[{value:'',label:'Selecione...'}, ...vetOtherTutors.map(t=>({value:t.id,label:t.name}))]}/>
                  </div>
                  <Btn size="sm" disabled={!selectedExistingTutorId} onClick={()=>linkVetTutor(selectedExistingTutorId)}>Vincular</Btn>
                </div>
              )}
              <Btn size="sm" variant="outline" onClick={()=>setShowVetTutorForm(v=>!v)}>{showVetTutorForm ? 'Cancelar' : 'Cadastrar novo tutor'}</Btn>
              {showVetTutorForm && (
                <div style={{ background:T.off, borderRadius:T.r14, padding:16, display:'flex', flexDirection:'column', gap:10 }}>
                  <Input label="Nome" value={newVetTutor.name} onChange={v=>setNewVetTutor(f=>({...f,name:v}))}/>
                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                    <Input label="Telefone" value={newVetTutor.phone} onChange={v=>setNewVetTutor(f=>({...f,phone:v}))}/>
                    <Input label="WhatsApp" value={newVetTutor.whatsapp} onChange={v=>setNewVetTutor(f=>({...f,whatsapp:v}))}/>
                    <Input label="E-mail" value={newVetTutor.email} onChange={v=>setNewVetTutor(f=>({...f,email:v}))}/>
                    <Input label="CPF (opcional)" value={newVetTutor.cpf} onChange={v=>setNewVetTutor(f=>({...f,cpf:v}))}/>
                  </div>
                  <Input label="Endereço" value={newVetTutor.address} onChange={v=>setNewVetTutor(f=>({...f,address:v}))}/>
                  <Input label="Contatos alternativos" value={newVetTutor.alternative_contacts} onChange={v=>setNewVetTutor(f=>({...f,alternative_contacts:v}))} rows={2}/>
                  <Input label="Observações" value={newVetTutor.notes} onChange={v=>setNewVetTutor(f=>({...f,notes:v}))} rows={2}/>
                  <Btn size="sm" onClick={createVetTutor} loading={savingVetTutor}>Salvar tutor</Btn>
                </div>
              )}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px' }}>Dados do animal</h2>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
            <Input label="Espécie" value={vetAnimalForm.species} onChange={v=>setVetAnimalForm(f=>({...f,species:v}))} placeholder="Canina, felina..."/>
            <Input label="Raça" value={vetAnimalForm.breed} onChange={v=>setVetAnimalForm(f=>({...f,breed:v}))}/>
            <Select label="Sexo" value={vetAnimalForm.sex} onChange={v=>setVetAnimalForm(f=>({...f,sex:v as VetAnimalSex}))}
              options={[{value:'indefinido',label:'Indefinido'},{value:'macho',label:'Macho'},{value:'femea',label:'Fêmea'}]}/>
            <Input label="Cor" value={vetAnimalForm.color} onChange={v=>setVetAnimalForm(f=>({...f,color:v}))}/>
            <Input label="Porte" value={vetAnimalForm.size} onChange={v=>setVetAnimalForm(f=>({...f,size:v}))} placeholder="Pequeno, médio, grande"/>
            <Input label="Microchip" value={vetAnimalForm.microchip_number} onChange={v=>setVetAnimalForm(f=>({...f,microchip_number:v}))}/>
          </div>
          <div style={{ display:'flex', alignItems:'center', gap:14, margin:'14px 0' }}>
            <label style={{ fontSize:13, color:T.dark, display:'flex', alignItems:'center', gap:6, cursor:'pointer' }}>
              <input type="checkbox" checked={vetAnimalForm.is_neutered} onChange={e=>setVetAnimalForm(f=>({...f,is_neutered:e.target.checked}))}/> Castrado(a)
            </label>
            {vetAnimalForm.is_neutered && <Input label="Data da castração" type="date" value={vetAnimalForm.neutered_at} onChange={v=>setVetAnimalForm(f=>({...f,neutered_at:v}))}/>}
          </div>
          <Input label="Condições preexistentes" value={vetAnimalForm.preexisting_conditions} onChange={v=>setVetAnimalForm(f=>({...f,preexisting_conditions:v}))} rows={2}/>
          <Btn size="sm" onClick={saveVetAnimal} loading={savingVetAnimal}>Salvar</Btn>
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0 }}>Avaliação clínica ({vetEvaluations.length})</h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowVetEvalForm(v=>!v)}>{showVetEvalForm ? 'Cancelar' : 'Nova avaliação'}</Btn>
          </div>
          {showVetEvalForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16, display:'flex', flexDirection:'column', gap:10 }}>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                <Input label="Peso (kg)" value={newVetEval.weight_kg} onChange={v=>setNewVetEval(f=>({...f,weight_kg:v}))}/>
                <Input label="Temperatura (°C)" value={newVetEval.temperature_c} onChange={v=>setNewVetEval(f=>({...f,temperature_c:v}))}/>
                <Input label="FC (bpm)" value={newVetEval.heart_rate} onChange={v=>setNewVetEval(f=>({...f,heart_rate:v}))}/>
                <Input label="FR (mpm)" value={newVetEval.respiratory_rate} onChange={v=>setNewVetEval(f=>({...f,respiratory_rate:v}))}/>
                <Input label="Hidratação" value={newVetEval.hydration_status} onChange={v=>setNewVetEval(f=>({...f,hydration_status:v}))}/>
                <Input label="Mucosas" value={newVetEval.mucous_membranes} onChange={v=>setNewVetEval(f=>({...f,mucous_membranes:v}))}/>
                <Input label="Condição corporal" value={newVetEval.body_condition_score} onChange={v=>setNewVetEval(f=>({...f,body_condition_score:v}))}/>
              </div>
              <Input label="Avaliação dermatológica" value={newVetEval.dermatological_assessment} onChange={v=>setNewVetEval(f=>({...f,dermatological_assessment:v}))} rows={2}/>
              <Input label="Avaliação odontológica" value={newVetEval.dental_assessment} onChange={v=>setNewVetEval(f=>({...f,dental_assessment:v}))} rows={2}/>
              <Input label="Avaliação nutricional" value={newVetEval.nutritional_assessment} onChange={v=>setNewVetEval(f=>({...f,nutritional_assessment:v}))} rows={2}/>
              <Input label="Outros parâmetros" value={newVetEval.other_parameters} onChange={v=>setNewVetEval(f=>({...f,other_parameters:v}))} rows={2}/>
              <Input label="Observações" value={newVetEval.notes} onChange={v=>setNewVetEval(f=>({...f,notes:v}))} rows={2}/>
              <Btn size="sm" onClick={addVetEvaluation} loading={savingVetEval}>Salvar avaliação</Btn>
            </div>
          )}
          {vetEvaluations.length >= 2 && (
            <div style={{ display:'flex', flexDirection:'column', gap:16, marginBottom:16 }}>
              <div>
                <p style={{ fontSize:12, fontWeight:700, color:T.muted, margin:'0 0 6px' }}>Evolução de peso</p>
                <VetEvolutionChart unit="kg" points={vetEvaluations.filter(e=>e.weight_kg!=null).map(e=>({date:e.evaluation_date, value:e.weight_kg as number}))}/>
              </div>
              <div>
                <p style={{ fontSize:12, fontWeight:700, color:T.muted, margin:'0 0 6px' }}>Evolução de temperatura</p>
                <VetEvolutionChart unit="°C" color={T.amber} points={vetEvaluations.filter(e=>e.temperature_c!=null).map(e=>({date:e.evaluation_date, value:e.temperature_c as number}))}/>
              </div>
            </div>
          )}
          {!vetEvaluations.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhuma avaliação registrada ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {[...vetEvaluations].reverse().map(ev => (
                <p key={ev.id} style={{ fontSize:13, color:T.dark, margin:0, padding:'6px 0', borderBottom:`1px solid ${T.nude}` }}>
                  {format(new Date(ev.evaluation_date+'T12:00'),'dd/MM/yyyy')} — {ev.weight_kg ? `${ev.weight_kg}kg` : ''}{ev.temperature_c ? ` · ${ev.temperature_c}°C` : ''}{ev.heart_rate ? ` · FC ${ev.heart_rate}` : ''}{ev.respiratory_rate ? ` · FR ${ev.respiratory_rate}` : ''}
                </p>
              ))}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0 }}>Vacinação e preventivos ({vetPreventiveCare.length})</h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowVetPreventiveForm(v=>!v)}>{showVetPreventiveForm ? 'Cancelar' : 'Novo registro'}</Btn>
          </div>
          {showVetPreventiveForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16, display:'flex', flexDirection:'column', gap:10 }}>
              <Select label="Categoria" value={newVetPreventive.category} onChange={v=>setNewVetPreventive(f=>({...f,category:v as VetPreventiveCategory}))}
                options={[{value:'vacina',label:'Vacina'},{value:'vermifugo',label:'Vermífugo'},{value:'antipulga_carrapato',label:'Antipulgas/carrapatos'},{value:'outro',label:'Outro'}]}/>
              <Input label="Produto" value={newVetPreventive.product_name} onChange={v=>setNewVetPreventive(f=>({...f,product_name:v}))}/>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                <Input label="Fabricante" value={newVetPreventive.manufacturer} onChange={v=>setNewVetPreventive(f=>({...f,manufacturer:v}))}/>
                <Input label="Lote" value={newVetPreventive.batch_number} onChange={v=>setNewVetPreventive(f=>({...f,batch_number:v}))}/>
                <Input label="Validade" type="date" value={newVetPreventive.expiry_date} onChange={v=>setNewVetPreventive(f=>({...f,expiry_date:v}))}/>
                <Input label="Data de aplicação" type="date" value={newVetPreventive.application_date} onChange={v=>setNewVetPreventive(f=>({...f,application_date:v}))}/>
                <Input label="Dose" value={newVetPreventive.dose} onChange={v=>setNewVetPreventive(f=>({...f,dose:v}))}/>
                <Input label="Via" value={newVetPreventive.route} onChange={v=>setNewVetPreventive(f=>({...f,route:v}))}/>
                <Input label="Próxima dose" type="date" value={newVetPreventive.next_due_date} onChange={v=>setNewVetPreventive(f=>({...f,next_due_date:v}))}/>
              </div>
              <Input label="Observações" value={newVetPreventive.notes} onChange={v=>setNewVetPreventive(f=>({...f,notes:v}))} rows={2}/>
              <Btn size="sm" onClick={addVetPreventive} loading={savingVetPreventive}>Salvar</Btn>
            </div>
          )}
          {!vetPreventiveCare.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum registro de vacinação/preventivo ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {vetPreventiveCare.map(pc => {
                const overdue = pc.next_due_date && pc.next_due_date < format(new Date(),'yyyy-MM-dd')
                return (
                  <div key={pc.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                    <span style={{ fontSize:13, color:T.dark }}>{pc.product_name} — {format(new Date(pc.application_date+'T12:00'),'dd/MM/yyyy')}{pc.next_due_date ? ` · próxima: ${format(new Date(pc.next_due_date+'T12:00'),'dd/MM/yyyy')}` : ''}</span>
                    {pc.next_due_date && <Badge color={overdue ? 'red' : 'green'}>{overdue ? 'Atrasada' : 'Em dia'}</Badge>}
                  </div>
                )
              })}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <Stethoscope size={17} color={T.sage}/> Prontuário veterinário ({vetConsultations.length})
            </h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowVetConsultationForm(v=>!v)}>{showVetConsultationForm ? 'Cancelar' : 'Nova evolução'}</Btn>
          </div>
          {showVetConsultationForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16, display:'flex', flexDirection:'column', gap:10 }}>
              {!!vetProcedures.length && (
                <Select label="Vincular a procedimento/cirurgia (opcional)" value={newVetConsultation.procedure_id} onChange={v=>setNewVetConsultation(f=>({...f,procedure_id:v}))}
                  options={[{value:'',label:'Nenhum'}, ...vetProcedures.map(pr=>({value:pr.id,label:`${pr.procedure_name} — ${format(new Date(pr.procedure_date+'T12:00'),'dd/MM/yyyy')}`}))]}/>
              )}
              <Input label="Motivo da consulta" value={newVetConsultation.visit_reason} onChange={v=>setNewVetConsultation(f=>({...f,visit_reason:v}))} rows={2}/>
              <Input label="Queixa principal" value={newVetConsultation.chief_complaint} onChange={v=>setNewVetConsultation(f=>({...f,chief_complaint:v}))} rows={2}/>
              <Input label="Anamnese" value={newVetConsultation.anamnesis} onChange={v=>setNewVetConsultation(f=>({...f,anamnesis:v}))} rows={2}/>
              <Input label="Exame físico" value={newVetConsultation.physical_exam} onChange={v=>setNewVetConsultation(f=>({...f,physical_exam:v}))} rows={2}/>
              <Input label="Sinais clínicos" value={newVetConsultation.clinical_signs} onChange={v=>setNewVetConsultation(f=>({...f,clinical_signs:v}))} rows={2}/>
              <Input label="Hipóteses diagnósticas" value={newVetConsultation.diagnostic_hypotheses} onChange={v=>setNewVetConsultation(f=>({...f,diagnostic_hypotheses:v}))} rows={2}/>
              <Input label="Diagnóstico" value={newVetConsultation.diagnosis} onChange={v=>setNewVetConsultation(f=>({...f,diagnosis:v}))} rows={2}/>
              <Input label="Conduta" value={newVetConsultation.conduct} onChange={v=>setNewVetConsultation(f=>({...f,conduct:v}))} rows={2}/>
              <Input label="Tratamento" value={newVetConsultation.treatment} onChange={v=>setNewVetConsultation(f=>({...f,treatment:v}))} rows={2}/>
              <Input label="Orientações ao tutor" value={newVetConsultation.guidance} onChange={v=>setNewVetConsultation(f=>({...f,guidance:v}))} rows={2}/>
              <Input label="Retorno recomendado" value={newVetConsultation.recommended_return} onChange={v=>setNewVetConsultation(f=>({...f,recommended_return:v}))}/>
              <Btn size="sm" onClick={addVetConsultation} loading={savingVetConsultation}>Salvar evolução</Btn>
            </div>
          )}
          {!vetConsultations.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhuma consulta registrada ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
              {vetConsultations.map(c => (
                <div key={c.id} style={{ borderBottom:`1px solid ${T.nude}`, paddingBottom:12 }}>
                  <p style={{ fontSize:12, color:T.muted, margin:'0 0 4px', fontWeight:700 }}>{format(new Date(c.consultation_date+'T12:00'),'dd/MM/yyyy')}</p>
                  {c.chief_complaint && <p style={{ fontSize:13, color:T.dark, margin:'0 0 2px' }}><b>Queixa:</b> {c.chief_complaint}</p>}
                  {c.diagnosis && <p style={{ fontSize:13, color:T.dark, margin:'0 0 2px' }}><b>Diagnóstico:</b> {c.diagnosis}</p>}
                  {c.conduct && <p style={{ fontSize:13, color:T.dark, margin:'0 0 2px' }}><b>Conduta:</b> {c.conduct}</p>}
                  {c.recommended_return && <p style={{ fontSize:13, color:T.mid, margin:0, fontStyle:'italic' }}>Retorno: {c.recommended_return}</p>}
                </div>
              ))}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0 }}>Procedimentos e cirurgias ({vetProcedures.length})</h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowVetProcedureForm(v=>!v)}>{showVetProcedureForm ? 'Cancelar' : 'Novo procedimento'}</Btn>
          </div>
          {showVetProcedureForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16, display:'flex', flexDirection:'column', gap:10 }}>
              <Input label="Procedimento" value={newVetProcedure.procedure_name} onChange={v=>setNewVetProcedure(f=>({...f,procedure_name:v}))}/>
              <Select label="Tipo" value={newVetProcedure.procedure_type} onChange={v=>setNewVetProcedure(f=>({...f,procedure_type:v as VetProcedureType}))}
                options={[{value:'procedimento',label:'Procedimento'},{value:'cirurgia',label:'Cirurgia'}]}/>
              <Input label="Indicação" value={newVetProcedure.indication} onChange={v=>setNewVetProcedure(f=>({...f,indication:v}))} rows={2}/>
              <Input label="Data" type="date" value={newVetProcedure.procedure_date} onChange={v=>setNewVetProcedure(f=>({...f,procedure_date:v}))}/>
              <Input label="Materiais utilizados" value={newVetProcedure.materials_used} onChange={v=>setNewVetProcedure(f=>({...f,materials_used:v}))} rows={2}/>
              <Input label="Medicamentos utilizados" value={newVetProcedure.medications_used} onChange={v=>setNewVetProcedure(f=>({...f,medications_used:v}))} rows={2}/>
              <Input label="Anestesia" value={newVetProcedure.anesthesia} onChange={v=>setNewVetProcedure(f=>({...f,anesthesia:v}))} rows={2}/>
              <Input label="Orientações pós-procedimento" value={newVetProcedure.post_op_guidance} onChange={v=>setNewVetProcedure(f=>({...f,post_op_guidance:v}))} rows={2}/>
              <Input label="Observações" value={newVetProcedure.notes} onChange={v=>setNewVetProcedure(f=>({...f,notes:v}))} rows={2}/>
              <Btn size="sm" onClick={addVetProcedure} loading={savingVetProcedure}>Salvar</Btn>
            </div>
          )}
          {!vetProcedures.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum procedimento registrado ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {vetProcedures.map(pr => (
                <div key={pr.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                  <span style={{ fontSize:13, color:T.dark }}>{pr.procedure_name} — {format(new Date(pr.procedure_date+'T12:00'),'dd/MM/yyyy')}</span>
                  <Badge color={pr.procedure_type === 'cirurgia' ? 'amber' : 'blue'}>{pr.procedure_type === 'cirurgia' ? 'Cirurgia' : 'Procedimento'}</Badge>
                </div>
              ))}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px' }}>Relatórios</h2>
          <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
            <Btn size="sm" variant="outline" icon={<Printer size={14}/>} onClick={()=>window.print()}>Imprimir esta página</Btn>
          </div>
          <p style={{ fontSize:12, color:T.muted, margin:'10px 0 0' }}>Ficha do animal, histórico de vacinação, prontuário e procedimentos já estão nesta página — use &quot;Imprimir esta página&quot; para um relatório completo.</p>
        </section>
        </>}

        {isOdonto && <>
        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px' }}>Anamnese odontológica</h2>
          <Input label="Queixa principal" value={dentalForm.dental_chief_complaint} onChange={v=>setDentalForm(f=>({...f,dental_chief_complaint:v}))} rows={2}/>
          <Input label="Histórico odontológico" value={dentalForm.dental_history} onChange={v=>setDentalForm(f=>({...f,dental_history:v}))} rows={2}/>
          <Input label="Hábitos relevantes" value={dentalForm.dental_relevant_habits} onChange={v=>setDentalForm(f=>({...f,dental_relevant_habits:v}))} rows={2} hint="Bruxismo, uso de chupeta, roer unhas, tabagismo, outros."/>
          <Input label="Observações gerais da anamnese" value={dentalForm.dental_anamnesis_notes} onChange={v=>setDentalForm(f=>({...f,dental_anamnesis_notes:v}))} rows={2}/>
          <Btn size="sm" onClick={saveDentalForm} loading={savingDentalForm}>Salvar</Btn>
          <p style={{ fontSize:12, color:T.muted, margin:'12px 0 0' }}>Alergias e medicamentos em uso ficam nas seções &quot;Alergias e reações adversas&quot; e &quot;Medicamentos&quot; acima — reaproveitadas da ficha clínica geral.</p>
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12, flexWrap:'wrap', gap:10 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0 }}>Odontograma</h2>
            <select value={denticao} onChange={e=>setDenticao(e.target.value as Denticao)}
              style={{ padding:'8px 12px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r10, background:T.off }}>
              <option value="permanente">Dentição permanente</option>
              <option value="deciduo">Dentição decídua</option>
            </select>
          </div>
          <DentalChart records={toothRecords} denticao={denticao} selectedTooth={selectedTooth} onSelectTooth={setSelectedTooth}/>
          {selectedTooth && (
            <div style={{ marginTop:18, background:T.off, borderRadius:T.r14, padding:16 }}>
              <p style={{ fontSize:13, fontWeight:700, color:T.dark, margin:'0 0 10px' }}>Dente {selectedTooth}</p>
              <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
                <Select label="Face" value={newToothRecord.face} onChange={v=>setNewToothRecord(f=>({...f,face:v}))}
                  options={FACE_OPTIONS.map(o=>({value:o.value,label:o.label}))}/>
                <Select label="Condição" value={newToothRecord.condition_type} onChange={v=>setNewToothRecord(f=>({...f,condition_type:v}))}
                  options={SUGGESTED_CONDITIONS.map(c=>({value:c,label:c}))}/>
                <Select label="Status" value={newToothRecord.status} onChange={v=>setNewToothRecord(f=>({...f,status:v as ToothRecordStatus}))}
                  options={(Object.keys(STATUS_LABELS) as ToothRecordStatus[]).map(s=>({value:s,label:STATUS_LABELS[s]}))}/>
                <Input label="Observações" value={newToothRecord.notes} onChange={v=>setNewToothRecord(f=>({...f,notes:v}))} rows={2}/>
                <Btn size="sm" onClick={addToothRecord} loading={savingToothRecord}>Registrar</Btn>
              </div>
              <div style={{ marginTop:14 }}>
                <p style={{ fontSize:12, fontWeight:700, color:T.muted, margin:'0 0 8px' }}>Histórico deste dente</p>
                {toothRecords.filter(r=>r.tooth_code===selectedTooth).length === 0
                  ? <p style={{ fontSize:12, color:T.muted }}>Nenhum registro ainda.</p>
                  : toothRecords.filter(r=>r.tooth_code===selectedTooth).map(r => (
                    <p key={r.id} style={{ fontSize:12, color:T.dark, margin:'0 0 4px' }}>
                      {format(new Date(r.record_date+'T12:00'),'dd/MM/yyyy')} — {r.condition_type}{r.face ? ` (${FACE_OPTIONS.find(f=>f.value===r.face)?.label})` : ''} — {STATUS_LABELS[r.status]}
                    </p>
                  ))}
              </div>
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0 }}>Catálogo de procedimentos ({dentalProcedures.length})</h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowProcedureForm(v=>!v)}>{showProcedureForm ? 'Cancelar' : 'Novo procedimento'}</Btn>
          </div>
          {showProcedureForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16, display:'flex', flexDirection:'column', gap:10 }}>
              <Input label="Nome" value={newProcedure.name} onChange={v=>setNewProcedure(f=>({...f,name:v}))}/>
              <Input label="Categoria" value={newProcedure.category} onChange={v=>setNewProcedure(f=>({...f,category:v}))}/>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                <Input label="Duração estimada (min)" type="number" value={newProcedure.estimated_duration_min} onChange={v=>setNewProcedure(f=>({...f,estimated_duration_min:v}))}/>
                <Input label="Valor padrão (R$)" type="number" value={newProcedure.default_value} onChange={v=>setNewProcedure(f=>({...f,default_value:v}))}/>
              </div>
              <Input label="Materiais" value={newProcedure.materials} onChange={v=>setNewProcedure(f=>({...f,materials:v}))}/>
              <Input label="Observações" value={newProcedure.notes} onChange={v=>setNewProcedure(f=>({...f,notes:v}))} rows={2}/>
              <Btn size="sm" onClick={addProcedure} loading={savingProcedure}>Salvar</Btn>
            </div>
          )}
          {!dentalProcedures.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum procedimento cadastrado ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
              {dentalProcedures.map(pr => (
                <p key={pr.id} style={{ fontSize:13, color:T.dark, margin:0, padding:'6px 0', borderBottom:`1px solid ${T.nude}` }}>
                  <b>{pr.name}</b>{pr.category ? ` — ${pr.category}` : ''}{pr.default_value ? ` · R$ ${pr.default_value.toFixed(2)}` : ''}
                </p>
              ))}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0 }}>Planos de tratamento ({dentalPlans.length})</h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowPlanForm(v=>!v)}>{showPlanForm ? 'Cancelar' : 'Novo plano'}</Btn>
          </div>
          <p style={{ fontSize:12, color:T.muted, margin:'0 0 14px' }}>Vários planos podem coexistir — nenhum é apagado ao ser substituído, só muda de status.</p>
          {showPlanForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16, display:'flex', flexDirection:'column', gap:10 }}>
              <Input label="Título" value={newPlan.title} onChange={v=>setNewPlan(f=>({...f,title:v}))}/>
              <Input label="Observações" value={newPlan.notes} onChange={v=>setNewPlan(f=>({...f,notes:v}))} rows={2}/>
              <Btn size="sm" onClick={addPlan} loading={savingPlan}>Salvar plano</Btn>
            </div>
          )}
          {!dentalPlans.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum plano criado ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
              {dentalPlans.map(pl => (
                <div key={pl.id} style={{ border:`1px solid ${T.nude}`, borderRadius:T.r14, padding:14 }}>
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8, flexWrap:'wrap', gap:8 }}>
                    <span style={{ fontSize:13, fontWeight:700, color:T.dark }}>{pl.title || 'Plano sem título'} — {format(new Date(pl.created_at),'dd/MM/yyyy')}</span>
                    <select value={pl.status} onChange={e=>setPlanStatus(pl.id, e.target.value as DentalTreatmentPlan['status'])}
                      style={{ fontSize:11, padding:'4px 8px', borderRadius:T.r100, border:`1px solid ${T.nude}` }}>
                      <option value="ativo">Ativo</option><option value="concluido">Concluído</option><option value="cancelado">Cancelado</option>
                    </select>
                  </div>
                  {pl.dental_treatment_items.map(it => (
                    <div key={it.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'6px 0', borderBottom:`1px solid ${T.nude}`, fontSize:12 }}>
                      <span>{it.tooth_code ? `Dente ${it.tooth_code} — ` : ''}{it.procedure_name}{it.estimated_value ? ` — R$ ${it.estimated_value.toFixed(2)}` : ''}</span>
                      <select value={it.status} onChange={e=>setPlanItemStatus(pl.id, it.id, e.target.value as DentalTreatmentItem['status'])}
                        style={{ fontSize:11, padding:'4px 8px', borderRadius:T.r100, border:`1px solid ${T.nude}` }}>
                        <option value="planejado">Planejado</option><option value="em_andamento">Em andamento</option><option value="concluido">Concluído</option><option value="cancelado">Cancelado</option>
                      </select>
                    </div>
                  ))}
                  {addingItemToPlan === pl.id ? (
                    <div style={{ marginTop:10, display:'flex', flexDirection:'column', gap:8 }}>
                      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
                        <input placeholder="Dente (ex: 16)" value={newPlanItem.tooth_code} onChange={e=>setNewPlanItem(f=>({...f,tooth_code:e.target.value}))} style={{ padding:'8px 10px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r10 }}/>
                        <select value={newPlanItem.procedure_id} onChange={e=>setNewPlanItem(f=>({...f,procedure_id:e.target.value}))} style={{ padding:'8px 10px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r10 }}>
                          <option value="">Procedimento do catálogo...</option>
                          {dentalProcedures.map(pr => <option key={pr.id} value={pr.id}>{pr.name}</option>)}
                        </select>
                      </div>
                      <input placeholder="Ou nome do procedimento (livre)" value={newPlanItem.procedure_name} onChange={e=>setNewPlanItem(f=>({...f,procedure_name:e.target.value}))} style={{ padding:'8px 10px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r10 }}/>
                      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
                        <input placeholder="Prioridade" value={newPlanItem.priority} onChange={e=>setNewPlanItem(f=>({...f,priority:e.target.value}))} style={{ padding:'8px 10px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r10 }}/>
                        <input placeholder="Valor estimado" type="number" value={newPlanItem.estimated_value} onChange={e=>setNewPlanItem(f=>({...f,estimated_value:e.target.value}))} style={{ padding:'8px 10px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r10 }}/>
                      </div>
                      <Btn size="sm" onClick={()=>addPlanItem(pl.id)}>Adicionar item</Btn>
                    </div>
                  ) : (
                    <Btn size="sm" variant="outline" onClick={()=>setAddingItemToPlan(pl.id)} icon={<Plus size={14}/>} style={{ marginTop:10 }}>Adicionar item</Btn>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0 }}>Orçamentos ({dentalBudgets.length})</h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowBudgetForm(v=>!v)}>{showBudgetForm ? 'Cancelar' : 'Novo orçamento'}</Btn>
          </div>
          <p style={{ fontSize:12, color:T.muted, margin:'0 0 14px' }}>Aprovar o orçamento não marca procedimentos como realizados — são campos independentes.</p>
          {showBudgetForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16, display:'flex', flexDirection:'column', gap:10 }}>
              <Input label="Título" value={newBudget.title} onChange={v=>setNewBudget(f=>({...f,title:v}))}/>
              <Select label="Plano de tratamento (opcional)" value={newBudget.treatment_plan_id} onChange={v=>setNewBudget(f=>({...f,treatment_plan_id:v}))}
                options={[{value:'',label:'Avulso (sem plano)'}, ...dentalPlans.map(pl=>({value:pl.id,label:pl.title||format(new Date(pl.created_at),'dd/MM/yyyy')}))]}/>
              <Input label="Condições de pagamento" value={newBudget.payment_terms} onChange={v=>setNewBudget(f=>({...f,payment_terms:v}))}/>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                <Input label="Desconto (R$)" type="number" value={newBudget.discount_value} onChange={v=>setNewBudget(f=>({...f,discount_value:v}))}/>
                <Input label="Desconto (%)" type="number" value={newBudget.discount_percent} onChange={v=>setNewBudget(f=>({...f,discount_percent:v}))}/>
              </div>
              <Input label="Válido até" type="date" value={newBudget.valid_until} onChange={v=>setNewBudget(f=>({...f,valid_until:v}))}/>
              <Btn size="sm" onClick={addBudget} loading={savingBudget}>Salvar orçamento</Btn>
            </div>
          )}
          {!dentalBudgets.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum orçamento criado ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
              {dentalBudgets.map(b => {
                const total = b.dental_budget_items.reduce((s,it)=>s+it.quantity*it.unit_value,0) - b.discount_value
                return (
                <div key={b.id} style={{ border:`1px solid ${T.nude}`, borderRadius:T.r14, padding:14 }}>
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8, flexWrap:'wrap', gap:8 }}>
                    <span style={{ fontSize:13, fontWeight:700, color:T.dark }}>{b.title || 'Orçamento'} — {format(new Date(b.created_at),'dd/MM/yyyy')}</span>
                    <Badge color={b.status==='aprovado'?'green':b.status==='recusado'?'red':b.status==='vencido'?'amber':'blue'}>
                      {b.status==='elaborado'?'Elaborado':b.status==='enviado'?'Enviado':b.status==='aprovado'?'Aprovado':b.status==='recusado'?'Recusado':'Vencido'}
                    </Badge>
                  </div>
                  {b.dental_budget_items.map(it => (
                    <p key={it.id} style={{ fontSize:12, color:T.dark, margin:'0 0 4px' }}>
                      {it.quantity}x {it.procedure_name}{it.tooth_code ? ` — dente ${it.tooth_code}` : ''} — R$ {(it.quantity*it.unit_value).toFixed(2)}
                    </p>
                  ))}
                  {addingItemToBudget === b.id ? (
                    <div style={{ marginTop:8, display:'flex', flexDirection:'column', gap:8 }}>
                      <input placeholder="Procedimento" value={newBudgetItem.procedure_name} onChange={e=>setNewBudgetItem(f=>({...f,procedure_name:e.target.value}))} style={{ padding:'8px 10px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r10 }}/>
                      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:8 }}>
                        <input placeholder="Dente" value={newBudgetItem.tooth_code} onChange={e=>setNewBudgetItem(f=>({...f,tooth_code:e.target.value}))} style={{ padding:'8px 10px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r10 }}/>
                        <input placeholder="Qtd" type="number" value={newBudgetItem.quantity} onChange={e=>setNewBudgetItem(f=>({...f,quantity:e.target.value}))} style={{ padding:'8px 10px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r10 }}/>
                        <input placeholder="Valor unit." type="number" value={newBudgetItem.unit_value} onChange={e=>setNewBudgetItem(f=>({...f,unit_value:e.target.value}))} style={{ padding:'8px 10px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r10 }}/>
                      </div>
                      <Btn size="sm" onClick={()=>addBudgetItem(b.id)}>Adicionar item</Btn>
                    </div>
                  ) : (
                    <Btn size="sm" variant="outline" onClick={()=>setAddingItemToBudget(b.id)} icon={<Plus size={14}/>} style={{ marginTop:6 }}>Adicionar item</Btn>
                  )}
                  <p style={{ fontSize:13, fontWeight:700, color:T.dark, margin:'10px 0' }}>Total: R$ {total.toFixed(2)}</p>
                  <div style={{ display:'flex', gap:8, flexWrap:'wrap', alignItems:'center' }}>
                    <Btn size="sm" variant="outline" onClick={()=>printBudget(b)} icon={<Printer size={14}/>}>Gerar documento</Btn>
                    <label style={{ fontSize:11, color:T.muted, display:'flex', alignItems:'center', gap:4, cursor:'pointer' }}>
                      <input type="checkbox" checked={b.shared_with_patient} onChange={e=>toggleBudgetShared(b.id, e.target.checked)}/> Compartilhar com o paciente
                    </label>
                    <select value={b.status} onChange={e=>setBudgetStatus(b.id, e.target.value as DentalBudget['status'])}
                      style={{ fontSize:11, padding:'4px 8px', borderRadius:T.r100, border:`1px solid ${T.nude}` }}>
                      <option value="elaborado">Elaborado</option><option value="enviado">Enviado</option><option value="aprovado">Aprovado</option><option value="recusado">Recusado</option><option value="vencido">Vencido</option>
                    </select>
                  </div>
                </div>
              )})}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px' }}>Fotografias e radiografias ({dentalImages.length})</h2>
          <div style={{ display:'flex', flexWrap:'wrap', gap:10, alignItems:'flex-end', marginBottom:16 }}>
            <Select label="Tipo" value={newImageMeta.image_type} onChange={v=>setNewImageMeta(f=>({...f,image_type:v as DentalImage['image_type']}))}
              options={[{value:'foto_intraoral',label:'Foto intraoral'},{value:'foto_extraoral',label:'Foto extraoral'},{value:'radiografia',label:'Radiografia'},{value:'panoramica',label:'Panorâmica'},{value:'outro',label:'Outro'}]}/>
            <input placeholder="Dente (opcional)" value={newImageMeta.tooth_code} onChange={e=>setNewImageMeta(f=>({...f,tooth_code:e.target.value}))} style={{ padding:'10px 12px', fontSize:13, border:`1px solid ${T.nude}`, borderRadius:T.r12 }}/>
            <label style={{ padding:'10px 16px', borderRadius:T.r10, background:T.sage, color:T.cream, fontSize:13, cursor:'pointer' }}>
              {uploadingDentalImage ? 'Enviando...' : 'Enviar imagem'}
              <input type="file" hidden accept="image/*,application/pdf" disabled={uploadingDentalImage} onChange={e=>e.target.files?.[0] && uploadDentalImage(e.target.files[0])}/>
            </label>
          </div>
          {!dentalImages.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhuma imagem enviada ainda.</p> : (
            <>
              <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
                {dentalImages.map(img => (
                  <div key={img.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'6px 0', borderBottom:`1px solid ${T.nude}` }}>
                    <span style={{ fontSize:12, color:T.dark }}>{format(new Date(img.taken_at+'T12:00'),'dd/MM/yyyy')} — {img.image_type}{img.tooth_code ? ` — dente ${img.tooth_code}` : ''}</span>
                    <div style={{ display:'flex', gap:10, alignItems:'center' }}>
                      <label style={{ fontSize:11, color:T.muted, display:'flex', alignItems:'center', gap:4, cursor:'pointer' }}>
                        <input type="checkbox" checked={compareImages.includes(img.id)} onChange={()=>toggleCompareImage(img.id)}/> Comparar
                      </label>
                      <button onClick={()=>viewDentalImage(img.id)} style={{ fontSize:11, color:T.sage, background:'none', border:'none', cursor:'pointer' }}>Ver</button>
                    </div>
                  </div>
                ))}
              </div>
              {compareImages.length === 2 && (
                <div style={{ display:'flex', gap:10, marginTop:14 }}>
                  {compareImages.map(id => {
                    const img = dentalImages.find(i=>i.id===id)
                    return <Btn key={id} size="sm" variant="outline" onClick={()=>viewDentalImage(id)}>Ver {img ? format(new Date(img.taken_at+'T12:00'),'dd/MM/yyyy') : ''}</Btn>
                  })}
                </div>
              )}
            </>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0 }}>Evolução por consulta ({dentalConsultations.length})</h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowDentalConsultationForm(v=>!v)}>{showDentalConsultationForm ? 'Cancelar' : 'Nova evolução'}</Btn>
          </div>
          <p style={{ fontSize:12, color:T.muted, margin:'0 0 14px' }}>Histórico cronológico, sem edição — uma correção ou complemento entra como novo registro.</p>
          {showDentalConsultationForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16, display:'flex', flexDirection:'column', gap:10 }}>
              <Input label="Queixa" value={newDentalConsultation.chief_complaint} onChange={v=>setNewDentalConsultation(f=>({...f,chief_complaint:v}))}/>
              <Input label="Dentes examinados" value={newDentalConsultation.teeth_examined} onChange={v=>setNewDentalConsultation(f=>({...f,teeth_examined:v}))}/>
              <Input label="Procedimentos realizados" value={newDentalConsultation.procedures_performed} onChange={v=>setNewDentalConsultation(f=>({...f,procedures_performed:v}))} rows={2}/>
              <Input label="Materiais utilizados" value={newDentalConsultation.materials_used} onChange={v=>setNewDentalConsultation(f=>({...f,materials_used:v}))}/>
              <Input label="Condutas" value={newDentalConsultation.conduct} onChange={v=>setNewDentalConsultation(f=>({...f,conduct:v}))} rows={2}/>
              <Input label="Orientações" value={newDentalConsultation.guidance} onChange={v=>setNewDentalConsultation(f=>({...f,guidance:v}))} rows={2}/>
              <Input label="Próximos passos" value={newDentalConsultation.next_steps} onChange={v=>setNewDentalConsultation(f=>({...f,next_steps:v}))} rows={2}/>
              <Btn size="sm" onClick={addDentalConsultation} loading={savingDentalConsultation}>Salvar</Btn>
            </div>
          )}
          {!dentalConsultations.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum registro ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
              {dentalConsultations.map(c => (
                <div key={c.id} style={{ borderLeft:`3px solid ${T.sageP}`, paddingLeft:14 }}>
                  <p style={{ fontSize:12, fontWeight:700, color:T.sage, margin:'0 0 4px' }}>{format(new Date(c.consultation_date+'T12:00'), "dd 'de' MMM yyyy", { locale: ptBR })}</p>
                  {c.chief_complaint && <p style={{ fontSize:13, color:T.dark, margin:'0 0 2px' }}><b>Queixa:</b> {c.chief_complaint}</p>}
                  {c.procedures_performed && <p style={{ fontSize:13, color:T.dark, margin:'0 0 2px' }}><b>Procedimentos:</b> {c.procedures_performed}</p>}
                  {c.conduct && <p style={{ fontSize:13, color:T.dark, margin:'0 0 2px' }}><b>Conduta:</b> {c.conduct}</p>}
                  {c.next_steps && <p style={{ fontSize:13, color:T.mid, margin:0, fontStyle:'italic' }}>{c.next_steps}</p>}
                </div>
              ))}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px' }}>Relatórios</h2>
          <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
            <Btn size="sm" variant="outline" icon={<Printer size={14}/>} onClick={()=>window.print()}>Imprimir esta página</Btn>
          </div>
          <p style={{ fontSize:12, color:T.muted, margin:'10px 0 0' }}>Odontograma atual, plano de tratamento, procedimentos, orçamentos e evolução já estão nesta página — use &quot;Imprimir esta página&quot; ou os botões &quot;Gerar documento&quot; de cada seção para um relatório específico.</p>
        </section>
        </>}

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12, flexWrap:'wrap', gap:10 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <Activity size={17} color={T.sage}/> Progressão via Jornada
            </h2>
            <select value={medEntryTypeFilter} onChange={e=>setMedEntryTypeFilter(e.target.value)}
              style={{ padding:'8px 12px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r10, background:T.off }}>
              <option value="">Todos os tipos</option>
              {(isVet ? ['file_log','photo_log','video_log','symptom_log','behavior_log','meal_log','question_log','health_checkin'] : ['file_log','photo_log','symptom_log','question_log','health_checkin']).map(k => (
                <option key={k} value={k}>{ACTIVITY_DEFS[k as JourneyActivityKey]?.label}</option>
              ))}
            </select>
          </div>
          {!medJourneyEntries.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum registro enviado pelo paciente pela Jornada ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {medJourneyEntries.filter(e => !medEntryTypeFilter || e.type_key === medEntryTypeFilter).map(e => {
                const def = ACTIVITY_DEFS[e.type_key as JourneyActivityKey]
                const data = (e.data || {}) as Record<string, unknown>
                return (
                  <div key={e.id} style={{ padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                    <p style={{ fontSize:12, fontWeight:700, color:T.sage, margin:'0 0 2px', display:'flex', alignItems:'center', gap:6, flexWrap:'wrap' }}>
                      {def?.icon} {def?.label || e.type_key} — {format(new Date(e.entry_date+'T12:00'), 'dd/MM/yyyy')}
                      {e.submitted_by === 'responsavel' && <Badge color="blue">Enviado pelo responsável</Badge>}
                      {!e.viewed_at && <Badge color="amber">Novo</Badge>}
                    </p>
                    <p style={{ fontSize:13, color:T.dark, margin:'0 0 6px' }}>
                      {def?.fields.filter(f => f.type !== 'photo' && f.type !== 'audio' && f.type !== 'video' && f.type !== 'file' && data[f.key]).map(f => `${f.label}: ${data[f.key]}`).join(' · ') || '—'}
                    </p>
                    <div style={{ display:'flex', gap:8, alignItems:'center', flexWrap:'wrap' }}>
                      {!e.viewed_at && <button onClick={()=>markEntryViewed(e.id)} style={{ fontSize:11, color:T.sage, background:'none', border:'none', cursor:'pointer' }}>Marcar como visualizado</button>}
                      <input placeholder="Observação profissional" defaultValue={e.professional_note || ''} onBlur={ev=>saveEntryNote(e.id, ev.target.value)}
                        style={{ flex:1, minWidth:180, padding:'4px 8px', fontSize:11, border:`1px solid ${T.nude}`, borderRadius:T.r10 }}/>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
        </>}

        {/* Jornada */}
        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px', display:'flex', alignItems:'center', gap:8 }}>
            <Sparkles size={17} color={T.sage}/> Organiza+ Jornada
          </h2>
          {!planPremium ? (
            <div>
              <p style={{ fontSize:13, color:T.muted, marginBottom:12 }}>Disponível no plano Jornada.</p>
              <Link href="/planos" style={{ fontSize:13, color:T.sage, fontWeight:700, textDecoration:'none' }}>Ver planos →</Link>
            </div>
          ) : journey ? (
            <div>
              <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:10 }}>
                <div>
                  <Badge color={journey.status === 'active' ? 'green' : 'amber'}>{journey.status === 'active' ? 'Ativa' : 'Arquivada'}</Badge>
                  <p style={{ fontSize:12, color:T.muted, margin:'8px 0 0' }}>Consentimento: {journey.consent_accepted_at ? 'aceito' : 'pendente'}</p>
                </div>
                <Link href={`/dashboard/jornada/${journey.id}`} style={{ textDecoration:'none' }}><Btn size="sm">Abrir Jornada →</Btn></Link>
              </div>
              {(isFono || isTO || isMed) && (
                <label style={{ display:'flex', alignItems:'center', gap:8, fontSize:12, color:T.dark, marginTop:14, paddingTop:14, borderTop:`1px solid ${T.nude}`, cursor:'pointer' }}>
                  <input type="checkbox" checked={journey.guardian_access_enabled} onChange={async e => {
                    const enabled = e.target.checked
                    setJourney(j => j ? { ...j, guardian_access_enabled: enabled } : j)
                    await supabase.from('journeys').update({ guardian_access_enabled: enabled }).eq('id', journey.id)
                  }}/>
                  Habilitar acesso do responsável pelo mesmo link da Jornada (ele poderá escolher &quot;Sou responsável&quot; ao enviar registros)
                </label>
              )}
            </div>
          ) : (
            <div>
              <p style={{ fontSize:13, color:T.muted, marginBottom:12 }}>
                Crie uma Jornada para que {patient.name.split(' ')[0]} registre atividades, fotos e metas entre as consultas.
              </p>
              {journeyErr && <Alert>{journeyErr}</Alert>}
              <Btn size="sm" onClick={createJourney} loading={creatingJourney}>Criar Jornada</Btn>
            </div>
          )}
        </section>

        {/* Histórico de agendamentos */}
        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px', display:'flex', alignItems:'center', gap:8 }}>
            <Calendar size={17} color={T.sage}/> Histórico de agendamentos ({appts.length})
          </h2>
          {!appts.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum agendamento ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {appts.slice(0, 10).map(a => (
                <div key={a.id} style={{ display:'flex', justifyContent:'space-between', fontSize:13, padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                  <span>{format(new Date(a.appt_date+'T12:00'), "dd 'de' MMM", { locale: ptBR })} às {a.appt_time.slice(0,5)}</span>
                  <Badge color={a.status==='confirmed'?'green':a.status==='cancelled'?'red':a.status==='completed'?'blue':'amber'}>{a.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Histórico financeiro */}
        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px', display:'flex', alignItems:'center', gap:8 }}>
            <Wallet size={17} color={T.sage}/> Histórico financeiro ({txs.length})
          </h2>
          {!txs.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum lançamento vinculado a este paciente ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {txs.slice(0, 10).map(t => (
                <div key={t.id} style={{ display:'flex', justifyContent:'space-between', fontSize:13, padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                  <span>{t.description || t.category || '—'}</span>
                  <span style={{ color: t.type==='receita' ? T.green : T.red, fontWeight:600 }}>
                    {t.type==='receita'?'+':'-'} R$ {t.amount.toLocaleString('pt-BR',{minimumFractionDigits:2})}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Documentos prontos — preenchidos com os dados da ficha, sem IA */}
        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px' }}>Documentos prontos</h2>
          <div style={{ display:'flex', gap:10, flexWrap:'wrap' }}>
            {(Object.keys(DOC_TEMPLATES) as DocTemplateId[])
              .filter(id => !['atestado_medico','relatorio_medico','encaminhamento_medico','orientacao_medica'].includes(id))
              .map(id => (
              <button key={id} onClick={() => openTemplate(id)} style={{ background:T.off, border:`1px solid ${T.nude}`, borderRadius:T.r10, padding:'9px 14px', fontSize:13, fontWeight:600, color:T.dark, cursor:'pointer', display:'flex', alignItems:'center', gap:6 }}>
                <FileText size={14} color={T.sage}/> {DOC_TEMPLATES[id].label}
              </button>
            ))}
          </div>
        </section>

        {/* Documentos */}
        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <FileText size={17} color={T.sage}/> Documentos ({docs.length})
            </h2>
            <div style={{ display:'flex', alignItems:'center', gap:10 }}>
              <select value={docType} onChange={e=>setDocType(e.target.value)}
                style={{ padding:'6px 10px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r10, background:T.off, color:T.dark, fontFamily:T.fontSans }}>
                {Object.entries(DOC_TYPE_LABELS).map(([k,v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <label style={{ display:'flex', alignItems:'center', gap:6, fontSize:12, fontWeight:600, color:T.sage, cursor:'pointer' }}>
                <Upload size={13}/> {uploading ? 'Enviando...' : 'Anexar'}
                <input type="file" hidden disabled={uploading} onChange={e => e.target.files?.[0] && uploadDoc(e.target.files[0])}/>
              </label>
            </div>
          </div>
          <p style={{ fontSize:11, color:T.muted, margin:'0 0 12px' }}>Armazenamento privado. Documentos nunca ficam acessíveis por link público — a visualização gera uma URL temporária.</p>
          {!docs.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum documento administrativo anexado.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {docs.map(d => (
                <button key={d.id} onClick={() => openDoc(d.id)} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', fontSize:13, padding:'8px 0', borderTop:'none', borderLeft:'none', borderRight:'none', borderBottom:`1px solid ${T.nude}`, color:T.dark, background:'none', cursor:'pointer', width:'100%', textAlign:'left' }}>
                  <span style={{ display:'flex', alignItems:'center', gap:8 }}>
                    {d.file_name}
                    <Badge color="sage">{DOC_TYPE_LABELS[d.document_type] || 'Documento'}</Badge>
                  </span>
                  <span style={{ color:T.muted }}>{format(new Date(d.created_at), 'dd/MM/yyyy')}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Observações */}
        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px' }}>Observações administrativas</h2>
          <Input label="" value={notes} onChange={setNotes} rows={4} hint="Não use para dado clínico sensível ou prontuário."/>
          <Btn size="sm" onClick={saveNotes} loading={savingNotes}>Salvar observações</Btn>
        </section>
      </div>

      {docTemplateId && (
        <div style={{ position:'fixed', inset:0, background:'rgba(44,53,48,0.5)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:50, padding:20 }} onClick={() => setDocTemplateId(null)}>
          <div style={{ background:T.white, borderRadius:T.r20, padding:28, width:'100%', maxWidth:560, boxShadow:T.shadowXl, maxHeight:'85vh', display:'flex', flexDirection:'column' }} onClick={e => e.stopPropagation()}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14 }}>
              <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0 }}>{DOC_TEMPLATES[docTemplateId].label}</h2>
              <button onClick={() => setDocTemplateId(null)} style={{ background:'none', border:'none', cursor:'pointer', color:T.muted }}><X size={18}/></button>
            </div>
            <p style={{ fontSize:11, color:T.muted, margin:'0 0 10px' }}>Revise e ajuste o texto antes de usar — preenchido com os dados da ficha.</p>
            <textarea value={docTemplateText} onChange={e => setDocTemplateText(e.target.value)} rows={14}
              style={{ flex:1, fontFamily:T.fontSans, fontSize:13, color:T.dark, padding:14, border:`1px solid ${T.nude}`, borderRadius:T.r14, background:T.off, resize:'vertical', outline:'none' }}/>
            <div style={{ display:'flex', gap:10, marginTop:14 }}>
              <Btn variant="outline" onClick={copyTemplate} style={{ flex:1 }}><Copy size={14}/> {docCopied ? 'Copiado!' : 'Copiar texto'}</Btn>
              <Btn onClick={printTemplate} style={{ flex:1 }}><Printer size={14}/> Imprimir / PDF</Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

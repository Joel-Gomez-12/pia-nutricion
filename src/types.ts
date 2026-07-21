export interface Clinic {
  id: string
  name: string
  owner_id: string
  logo_url: string | null
  primary_color: string
  created_at: string
}

export interface Profile {
  id: string
  role: 'nutritionist' | 'patient'
  full_name: string | null
  email: string | null
  lang: 'es' | 'en'
  clinic_id: string | null
  created_at: string
}

export interface PatientNote {
  id: string
  patient_id: string
  nutritionist_id: string
  content: string
  created_at: string
}

export interface Patient {
  id: string
  profile_id: string | null
  clinic_id: string
  nutritionist_id: string | null
  goal: string | null
  target_kcal: number | null
  weight_kg: number | null
  activity_level: string | null
  intolerances: string[]
  notes: string | null
  created_at: string
}

export interface Plan {
  id: string
  patient_id: string
  type: 'diet' | 'exercise' | 'treatment'
  active: boolean
  created_by: string | null
  created_at: string
}

export interface Meal {
  id: string
  plan_id: string
  day_of_week: number | null
  slot: string | null
  name: string
  kcal: number | null
  protein_g: number | null
  tags: string[]
  time: string | null
  sort: number
}

export interface Exercise {
  id: string
  plan_id: string
  name: string
  detail: string | null
  intensity: string
  sort: number
}

export interface Treatment {
  id: string
  plan_id: string
  name: string
  dose: string | null
  schedule_group: string | null
  time: string | null
  sort: number
}

export interface Reminder {
  id: string
  patient_id: string
  category: string
  label: string
  body: string | null
  time: string | null
  enabled: boolean
  goto: string | null
  sub: string | null
  sort: number
}

export interface ProgressLog {
  id: string
  patient_id: string
  date: string
  weight_kg: number | null
  adherence: number | null
  note: string | null
}

export interface DailyLog {
  id: string
  patient_id: string
  date: string
  adherence: number | null
  mood: number | null
  note: string | null
  details: Record<string, boolean> | null
  created_at: string
}

export interface Message {
  id: string
  patient_id: string
  sender_role: 'patient' | 'nutritionist'
  sender_id: string
  content: string
  created_at: string
  read_at: string | null
}

export interface ProfessionalRecipe {
  id: string
  clinic_id: string
  name: string
  description: string | null
  prep_time: number | null
  difficulty: string | null
  ingredients: string[]
  steps: string[]
  kcal: number | null
  protein_g: number | null
  tags: string[]
  advice: string | null
  created_by: string | null
  created_at: string
}

export interface PlanTemplate {
  id: string
  clinic_id: string
  name: string
  description: string | null
  target_kcal: number | null
  meals_per_day: number | null
  duration_weeks: number | null
  tags: string[]
  created_by: string | null
  created_at: string
}

export interface Tip {
  id: string
  clinic_id: string
  title: string
  body: string | null
  category: string | null
  tags: string[]
  created_by: string | null
  created_at: string
}

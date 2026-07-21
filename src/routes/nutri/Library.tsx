import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import type { ProfessionalRecipe, Tip, PlanTemplate } from '../../types'

type LibTab = 'recetas' | 'consejos' | 'plantillas'

// ─── Constants ────────────────────────────────────────────────────────────────

const INTOL_TAGS = [
  'Sin gluten', 'Sin lactosa', 'Sin huevo', 'Sin marisco',
  'Sin soja', 'Sin frutos secos', 'Vegetariano', 'Vegano',
]

const TIP_CATEGORIES = [
  'Nutrición', 'Hidratación', 'Hábitos', 'Sueño', 'Estrés',
  'Actividad física', 'Motivación', 'Digestión', 'Otro',
]

const DIFFICULTIES = ['Muy fácil', 'Fácil', 'Moderado', 'Difícil']

const CAT_ICON: Record<string, string> = {
  'Nutrición':        '🥗',
  'Hidratación':      '💧',
  'Hábitos':          '⏰',
  'Sueño':            '😴',
  'Estrés':           '🧘',
  'Actividad física': '🏃',
  'Motivación':       '🌟',
  'Digestión':        '🌿',
  'Otro':             '💡',
}

const CAT_BG: Record<string, string> = {
  'Nutrición':        '#DCEFD4',
  'Hidratación':      '#D4E8F5',
  'Hábitos':          '#FFF3CD',
  'Sueño':            '#EBE4F5',
  'Estrés':           '#F5E4EB',
  'Actividad física': '#E0EBF5',
  'Motivación':       '#FFF3CD',
  'Digestión':        '#DCEFD4',
  'Otro':             '#F3EDE8',
}

// ─── Form shapes ──────────────────────────────────────────────────────────────

interface RecipeForm {
  id?: string
  name: string
  description: string
  prep_time: string
  difficulty: string
  ingredientsText: string
  stepsText: string
  kcal: string
  protein_g: string
  tags: string[]
  advice: string
}
const EMPTY_RECIPE: RecipeForm = {
  name: '', description: '', prep_time: '', difficulty: '',
  ingredientsText: '', stepsText: '', kcal: '', protein_g: '', tags: [], advice: '',
}

interface TipForm {
  id?: string
  title: string
  body: string
  category: string
  tags: string[]
}
const EMPTY_TIP: TipForm = { title: '', body: '', category: '', tags: [] }

interface TemplateForm {
  id?: string
  name: string
  description: string
  target_kcal: string
  meals_per_day: string
  duration_weeks: string
  tags: string[]
}
const EMPTY_TEMPLATE: TemplateForm = {
  name: '', description: '', target_kcal: '', meals_per_day: '', duration_weeks: '', tags: [],
}

interface PatientItem {
  id: string
  profile: { full_name: string | null } | null
}

// ─── Component ────────────────────────────────────────────────────────────────

export function NutriLibrary() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const clinicId = profile?.clinic_id

  const [tab,      setTab]      = useState<LibTab>('recetas')
  const [loading,  setLoading]  = useState(true)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [deleting,  setDeleting]  = useState<string | null>(null)

  // Recipes
  const [recipes,         setRecipes]         = useState<ProfessionalRecipe[]>([])
  const [showRecipeModal, setShowRecipeModal] = useState(false)
  const [recipeForm,      setRecipeForm]      = useState<RecipeForm>(EMPTY_RECIPE)
  const [recipeSaving,    setRecipeSaving]    = useState(false)

  // Tips
  const [tips,         setTips]         = useState<Tip[]>([])
  const [showTipModal, setShowTipModal] = useState(false)
  const [tipForm,      setTipForm]      = useState<TipForm>(EMPTY_TIP)
  const [tipSaving,    setTipSaving]    = useState(false)

  // Templates
  const [templates,    setTemplates]    = useState<PlanTemplate[]>([])
  const [showTplModal, setShowTplModal] = useState(false)
  const [tplForm,      setTplForm]      = useState<TemplateForm>(EMPTY_TEMPLATE)
  const [tplSaving,    setTplSaving]    = useState(false)

  // Assign modal
  const [assignItem,      setAssignItem]      = useState<{ type: LibTab; name: string } | null>(null)
  const [patients,        setPatients]        = useState<PatientItem[]>([])
  const [patientsLoading, setPatientsLoading] = useState(false)

  // ── Load ─────────────────────────────────────────────────────────────────

  async function loadRecipes() {
    if (!clinicId) return
    const { data } = await supabase
      .from('professional_recipes')
      .select('*')
      .eq('clinic_id', clinicId)
      .order('name')
    setRecipes(data ?? [])
  }

  async function loadTips() {
    if (!clinicId) return
    const { data } = await supabase
      .from('tips')
      .select('*')
      .eq('clinic_id', clinicId)
      .order('title')
    setTips(data ?? [])
  }

  async function loadTemplates() {
    if (!clinicId) return
    const { data } = await supabase
      .from('plan_templates')
      .select('*')
      .eq('clinic_id', clinicId)
      .order('name')
    setTemplates(data ?? [])
  }

  useEffect(() => {
    async function load() {
      setLoading(true)
      await Promise.all([loadRecipes(), loadTips(), loadTemplates()])
      setLoading(false)
    }
    load()
  }, [clinicId])

  // ── Assign modal ──────────────────────────────────────────────────────────

  async function openAssign(type: LibTab, name: string) {
    setAssignItem({ type, name })
    setPatientsLoading(true)
    const { data } = await supabase
      .from('patients')
      .select('id, profile:profiles!patients_profile_id_fkey(full_name)')
      .order('created_at', { ascending: false })
    setPatients((data ?? []) as unknown as PatientItem[])
    setPatientsLoading(false)
  }

  function selectPatient(patientId: string) {
    setAssignItem(null)
    navigate(`/nutri/paciente/${patientId}`)
  }

  // ── Recipe CRUD ───────────────────────────────────────────────────────────

  function openNewRecipe() {
    setRecipeForm(EMPTY_RECIPE); setSaveError(null); setShowRecipeModal(true)
  }
  function openEditRecipe(r: ProfessionalRecipe) {
    setRecipeForm({
      id: r.id, name: r.name,
      description: r.description ?? '',
      prep_time: r.prep_time?.toString() ?? '',
      difficulty: r.difficulty ?? '',
      ingredientsText: r.ingredients.join('\n'),
      stepsText: r.steps.join('\n'),
      kcal: r.kcal?.toString() ?? '',
      protein_g: r.protein_g?.toString() ?? '',
      tags: [...r.tags],
      advice: r.advice ?? '',
    })
    setSaveError(null); setShowRecipeModal(true)
  }
  async function saveRecipe() {
    if (!clinicId || !recipeForm.name.trim()) return
    setRecipeSaving(true); setSaveError(null)
    const payload = {
      clinic_id: clinicId,
      name: recipeForm.name.trim(),
      description: recipeForm.description.trim() || null,
      prep_time: recipeForm.prep_time ? Number(recipeForm.prep_time) : null,
      difficulty: recipeForm.difficulty || null,
      ingredients: recipeForm.ingredientsText.split('\n').map(s => s.trim()).filter(Boolean),
      steps: recipeForm.stepsText.split('\n').map(s => s.trim()).filter(Boolean),
      kcal: recipeForm.kcal ? Number(recipeForm.kcal) : null,
      protein_g: recipeForm.protein_g ? Number(recipeForm.protein_g) : null,
      tags: recipeForm.tags,
      advice: recipeForm.advice.trim() || null,
    }
    const { error } = recipeForm.id
      ? await supabase.from('professional_recipes').update(payload).eq('id', recipeForm.id)
      : await supabase.from('professional_recipes').insert(payload)
    if (error) { setSaveError(error.message); setRecipeSaving(false); return }
    setShowRecipeModal(false); await loadRecipes(); setRecipeSaving(false)
  }
  async function deleteRecipe(id: string) {
    if (!confirm('¿Eliminar esta receta?')) return
    setDeleting(id)
    await supabase.from('professional_recipes').delete().eq('id', id)
    setDeleting(null); setRecipes(prev => prev.filter(r => r.id !== id))
  }

  // ── Tip CRUD ──────────────────────────────────────────────────────────────

  function openNewTip() {
    setTipForm(EMPTY_TIP); setSaveError(null); setShowTipModal(true)
  }
  function openEditTip(t: Tip) {
    setTipForm({ id: t.id, title: t.title, body: t.body ?? '', category: t.category ?? '', tags: [...t.tags] })
    setSaveError(null); setShowTipModal(true)
  }
  async function saveTip() {
    if (!clinicId || !tipForm.title.trim()) return
    setTipSaving(true); setSaveError(null)
    const payload = {
      clinic_id: clinicId,
      title: tipForm.title.trim(),
      body: tipForm.body.trim() || null,
      category: tipForm.category || null,
      tags: tipForm.tags,
    }
    const { error } = tipForm.id
      ? await supabase.from('tips').update(payload).eq('id', tipForm.id)
      : await supabase.from('tips').insert(payload)
    if (error) { setSaveError(error.message); setTipSaving(false); return }
    setShowTipModal(false); await loadTips(); setTipSaving(false)
  }
  async function deleteTip(id: string) {
    if (!confirm('¿Eliminar este consejo?')) return
    setDeleting(id)
    await supabase.from('tips').delete().eq('id', id)
    setDeleting(null); setTips(prev => prev.filter(t => t.id !== id))
  }

  // ── Template CRUD ─────────────────────────────────────────────────────────

  function openNewTemplate() {
    setTplForm(EMPTY_TEMPLATE); setSaveError(null); setShowTplModal(true)
  }
  function openEditTemplate(t: PlanTemplate) {
    setTplForm({
      id: t.id, name: t.name,
      description: t.description ?? '',
      target_kcal: t.target_kcal?.toString() ?? '',
      meals_per_day: t.meals_per_day?.toString() ?? '',
      duration_weeks: t.duration_weeks?.toString() ?? '',
      tags: [...t.tags],
    })
    setSaveError(null); setShowTplModal(true)
  }
  async function saveTemplate() {
    if (!clinicId || !tplForm.name.trim()) return
    setTplSaving(true); setSaveError(null)
    const payload = {
      clinic_id: clinicId,
      name: tplForm.name.trim(),
      description: tplForm.description.trim() || null,
      target_kcal: tplForm.target_kcal ? Number(tplForm.target_kcal) : null,
      meals_per_day: tplForm.meals_per_day ? Number(tplForm.meals_per_day) : null,
      duration_weeks: tplForm.duration_weeks ? Number(tplForm.duration_weeks) : null,
      tags: tplForm.tags,
    }
    const { error } = tplForm.id
      ? await supabase.from('plan_templates').update(payload).eq('id', tplForm.id)
      : await supabase.from('plan_templates').insert(payload)
    if (error) { setSaveError(error.message); setTplSaving(false); return }
    setShowTplModal(false); await loadTemplates(); setTplSaving(false)
  }
  async function deleteTemplate(id: string) {
    if (!confirm('¿Eliminar esta plantilla?')) return
    setDeleting(id)
    await supabase.from('plan_templates').delete().eq('id', id)
    setDeleting(null); setTemplates(prev => prev.filter(t => t.id !== id))
  }

  // ── Tag toggles ───────────────────────────────────────────────────────────

  function toggleRecipeTag(tag: string) {
    setRecipeForm(f => ({ ...f, tags: f.tags.includes(tag) ? f.tags.filter(t => t !== tag) : [...f.tags, tag] }))
  }
  function toggleTipTag(tag: string) {
    setTipForm(f => ({ ...f, tags: f.tags.includes(tag) ? f.tags.filter(t => t !== tag) : [...f.tags, tag] }))
  }
  function toggleTplTag(tag: string) {
    setTplForm(f => ({ ...f, tags: f.tags.includes(tag) ? f.tags.filter(t => t !== tag) : [...f.tags, tag] }))
  }

  // ── Guard ─────────────────────────────────────────────────────────────────

  if (!clinicId) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--mut)' }}>
        <p>Configura tu clínica primero para acceder a la biblioteca.</p>
      </div>
    )
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="bl-page">

      {/* Hero */}
      <div className="bl-hero">
        <div>
          <div className="bl-hero-eyebrow">FUENTE DE ALMA</div>
          <h1 className="bl-hero-title">Biblioteca</h1>
          <p className="bl-hero-sub">Recetario, consejos y plantillas</p>
        </div>
        <button
          className="bl-fab"
          onClick={() => {
            if (tab === 'recetas')    openNewRecipe()
            if (tab === 'consejos')   openNewTip()
            if (tab === 'plantillas') openNewTemplate()
          }}
        >
          +
        </button>
      </div>

      {/* Tab strip */}
      <div className="bl-tabs">
        {(['recetas', 'consejos', 'plantillas'] as LibTab[]).map(t => (
          <button
            key={t}
            className={`bl-tab${tab === t ? ' on' : ''}`}
            onClick={() => setTab(t)}
          >
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="bl-content">
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
            <div className="loading-spinner" />
          </div>
        ) : (
          <>

            {/* ── RECETAS ── */}
            {tab === 'recetas' && (
              recipes.length === 0 ? (
                <div className="nutri-empty">
                  <div style={{ fontSize: 40, marginBottom: 12 }}>🍽</div>
                  <p style={{ fontFamily: 'Playfair Display, serif', color: 'var(--sft)', marginBottom: 6 }}>
                    Sin recetas todavía
                  </p>
                  <p style={{ fontSize: 13 }}>Toca + para añadir tu primera receta.</p>
                </div>
              ) : (
                <div className="bl-list">
                  {recipes.map(r => (
                    <div key={r.id} className="bl-recipe-card">
                      <div className="bl-recipe-name">{r.name}</div>
                      {r.description && (
                        <div className="bl-recipe-desc">{r.description}</div>
                      )}
                      <div className="bl-recipe-meta">
                        {r.prep_time  && <span className="bl-meta-pill">⏱ {r.prep_time} min</span>}
                        {r.difficulty && <span className="bl-meta-pill">📊 {r.difficulty}</span>}
                        {r.kcal       && <span className="bl-meta-pill">🔥 {r.kcal} kcal</span>}
                      </div>
                      <div className="bl-recipe-bar" />
                      {r.tags.length > 0 && (
                        <div className="bl-recipe-tags">
                          {r.tags.map(tag => (
                            <span key={tag} className="bl-recipe-tag">
                              {tag.toUpperCase()}
                            </span>
                          ))}
                        </div>
                      )}
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <button
                          className="bl-assign-btn"
                          style={{ flex: 1 }}
                          onClick={() => openAssign('recetas', r.name)}
                        >
                          Asignar a paciente
                        </button>
                        <button
                          className="bl-icon-btn"
                          title="Editar"
                          onClick={() => openEditRecipe(r)}
                        >✎</button>
                        <button
                          className="bl-icon-btn danger"
                          title="Eliminar"
                          disabled={deleting === r.id}
                          onClick={() => deleteRecipe(r.id)}
                        >
                          {deleting === r.id ? '…' : '×'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )
            )}

            {/* ── CONSEJOS ── */}
            {tab === 'consejos' && (
              tips.length === 0 ? (
                <div className="nutri-empty">
                  <div style={{ fontSize: 40, marginBottom: 12 }}>💡</div>
                  <p style={{ fontFamily: 'Playfair Display, serif', color: 'var(--sft)', marginBottom: 6 }}>
                    Sin consejos todavía
                  </p>
                  <p style={{ fontSize: 13 }}>Toca + para crear tu primer consejo.</p>
                </div>
              ) : (
                <div className="bl-list">
                  {tips.map(t => {
                    const icon = CAT_ICON[t.category ?? ''] ?? '💡'
                    const bg   = CAT_BG[t.category ?? '']   ?? '#F3EDE8'
                    return (
                      <div key={t.id} className="bl-tip-card">
                        <div className="bl-tip-icon" style={{ background: bg }}>
                          {icon}
                        </div>
                        <div className="bl-tip-body">
                          <div className="bl-tip-hdr">
                            <span className="bl-tip-title">{t.title}</span>
                            <button
                              className="bl-tip-assign"
                              onClick={() => openAssign('consejos', t.title)}
                            >
                              Asignar
                            </button>
                          </div>
                          {t.body && (
                            <div className="bl-tip-desc">
                              {t.body.length > 120 ? t.body.slice(0, 120) + '…' : t.body}
                            </div>
                          )}
                          <div className="bl-tip-footer">
                            <div className="bl-tip-tags">
                              {t.tags.map(tag => (
                                <span key={tag} className="bl-tip-tag">{tag}</span>
                              ))}
                              {t.category && t.tags.length === 0 && (
                                <span className="bl-tip-tag">{t.category.toLowerCase()}</span>
                              )}
                            </div>
                            <div style={{ display: 'flex', gap: 5 }}>
                              <button className="bl-icon-btn" onClick={() => openEditTip(t)}>✎</button>
                              <button
                                className="bl-icon-btn danger"
                                disabled={deleting === t.id}
                                onClick={() => deleteTip(t.id)}
                              >{deleting === t.id ? '…' : '×'}</button>
                            </div>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )
            )}

            {/* ── PLANTILLAS ── */}
            {tab === 'plantillas' && (
              templates.length === 0 ? (
                <div className="nutri-empty">
                  <div style={{ fontSize: 40, marginBottom: 12 }}>📋</div>
                  <p style={{ fontFamily: 'Playfair Display, serif', color: 'var(--sft)', marginBottom: 6 }}>
                    Sin plantillas todavía
                  </p>
                  <p style={{ fontSize: 13 }}>Crea plantillas de plan para reutilizarlas rápidamente.</p>
                </div>
              ) : (
                <div className="bl-list">
                  {templates.map(t => (
                    <div key={t.id} className="bl-tpl-card">
                      <div className="bl-tpl-name">{t.name}</div>
                      {t.description && (
                        <div className="bl-tpl-desc">{t.description}</div>
                      )}
                      <div className="bl-tpl-meta">
                        {t.target_kcal    && <span className="bl-meta-pill">🔥 {t.target_kcal.toLocaleString('es-ES')} kcal</span>}
                        {t.meals_per_day  && <span className="bl-meta-pill">🍽 {t.meals_per_day} comidas</span>}
                        {t.duration_weeks && <span className="bl-meta-pill">📅 {t.duration_weeks}w</span>}
                      </div>
                      <button
                        className="bl-apply-btn"
                        onClick={() => openAssign('plantillas', t.name)}
                      >
                        Aplicar a paciente
                      </button>
                      <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                        <button className="bl-icon-btn" onClick={() => openEditTemplate(t)}>✎</button>
                        <button
                          className="bl-icon-btn danger"
                          disabled={deleting === t.id}
                          onClick={() => deleteTemplate(t.id)}
                        >{deleting === t.id ? '…' : '×'}</button>
                      </div>
                    </div>
                  ))}
                </div>
              )
            )}

          </>
        )}
      </div>

      {/* ── ASSIGN MODAL ── */}
      {assignItem && (
        <div
          className="modal-overlay"
          onClick={e => { if (e.target === e.currentTarget) setAssignItem(null) }}
        >
          <div className="modal-card">
            <div className="modal-header">
              <span className="modal-title">Ir a ficha de paciente</span>
              <button className="modal-close" onClick={() => setAssignItem(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p style={{ fontSize: 13, color: 'var(--sft)', marginBottom: 14, lineHeight: 1.5 }}>
                Selecciona el paciente para abrir su ficha y asignarle <strong>«{assignItem.name}»</strong>.
              </p>
              {patientsLoading ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '1.5rem' }}>
                  <div className="loading-spinner" />
                </div>
              ) : patients.length === 0 ? (
                <p style={{ textAlign: 'center', color: 'var(--mut)', fontSize: 13, padding: '1rem 0' }}>
                  No tienes pacientes activos todavía.
                </p>
              ) : (
                <div className="bl-patient-list">
                  {patients.map(p => (
                    <button
                      key={p.id}
                      className="bl-patient-item"
                      onClick={() => selectPatient(p.id)}
                    >
                      <div className="bl-patient-avatar">
                        {(p.profile?.full_name ?? '?').charAt(0).toUpperCase()}
                      </div>
                      <span>{p.profile?.full_name ?? 'Sin nombre'}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── RECIPE MODAL ── */}
      {showRecipeModal && (
        <div
          className="modal-overlay"
          onClick={e => { if (e.target === e.currentTarget) setShowRecipeModal(false) }}
        >
          <div className="modal-card">
            <div className="modal-header">
              <span className="modal-title">{recipeForm.id ? 'Editar receta' : 'Nueva receta'}</span>
              <button className="modal-close" onClick={() => setShowRecipeModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              {saveError && <div className="alert-error">{saveError}</div>}

              <div className="form-field">
                <label className="form-label">Nombre *</label>
                <input className="form-input" type="text" autoFocus
                  placeholder="Ej. Tortilla de espinacas con pavo"
                  value={recipeForm.name}
                  onChange={e => setRecipeForm(f => ({ ...f, name: e.target.value }))}
                />
              </div>

              <div className="form-field">
                <label className="form-label">Descripción breve</label>
                <input className="form-input" type="text"
                  placeholder="Ej. Cena ligera y proteica, lista en 10 minutos."
                  value={recipeForm.description}
                  onChange={e => setRecipeForm(f => ({ ...f, description: e.target.value }))}
                />
              </div>

              <div className="modal-row-2">
                <div className="form-field">
                  <label className="form-label">Tiempo (min)</label>
                  <input className="form-input" type="number" min={0} placeholder="30"
                    value={recipeForm.prep_time}
                    onChange={e => setRecipeForm(f => ({ ...f, prep_time: e.target.value }))}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Dificultad</label>
                  <select className="form-input"
                    value={recipeForm.difficulty}
                    onChange={e => setRecipeForm(f => ({ ...f, difficulty: e.target.value }))}
                  >
                    <option value="">—</option>
                    {DIFFICULTIES.map(d => <option key={d}>{d}</option>)}
                  </select>
                </div>
              </div>

              <div className="form-field">
                <label className="form-label">Ingredientes <span className="form-label-hint">(uno por línea)</span></label>
                <textarea className="form-input" rows={4} style={{ resize: 'vertical' }}
                  placeholder={'3 huevos\n100g espinacas\n1 cebolla'}
                  value={recipeForm.ingredientsText}
                  onChange={e => setRecipeForm(f => ({ ...f, ingredientsText: e.target.value }))}
                />
              </div>

              <div className="form-field">
                <label className="form-label">Pasos <span className="form-label-hint">(uno por línea)</span></label>
                <textarea className="form-input" rows={4} style={{ resize: 'vertical' }}
                  placeholder={'Batir los huevos con sal\nSofreír la cebolla 5 min'}
                  value={recipeForm.stepsText}
                  onChange={e => setRecipeForm(f => ({ ...f, stepsText: e.target.value }))}
                />
              </div>

              <div className="modal-row-2">
                <div className="form-field">
                  <label className="form-label">Calorías (kcal)</label>
                  <input className="form-input" type="number" min={0} placeholder="320"
                    value={recipeForm.kcal}
                    onChange={e => setRecipeForm(f => ({ ...f, kcal: e.target.value }))}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Proteína (g)</label>
                  <input className="form-input" type="number" min={0} placeholder="18"
                    value={recipeForm.protein_g}
                    onChange={e => setRecipeForm(f => ({ ...f, protein_g: e.target.value }))}
                  />
                </div>
              </div>

              <div className="form-field">
                <label className="form-label">
                  Consejo para el paciente
                  <span className="form-label-hint"> (opcional)</span>
                </label>
                <textarea className="form-input" rows={3} style={{ resize: 'vertical' }}
                  placeholder="Ej. Acompaña esta receta con un vaso de agua templada 10 minutos antes de comer."
                  value={recipeForm.advice}
                  onChange={e => setRecipeForm(f => ({ ...f, advice: e.target.value }))}
                />
              </div>

              <div className="form-field">
                <label className="form-label">Etiquetas</label>
                <div className="intol-picker" style={{ marginTop: 6 }}>
                  {INTOL_TAGS.map(tag => (
                    <button key={tag} type="button"
                      className={`intol-opt${recipeForm.tags.includes(tag) ? ' on' : ''}`}
                      style={{ fontSize: 11.5, padding: '5px 11px' }}
                      onClick={() => toggleRecipeTag(tag)}
                    >{tag}</button>
                  ))}
                </div>
              </div>

              <div className="modal-footer">
                <button className="btn-ghost" style={{ flex: 1 }} onClick={() => setShowRecipeModal(false)}>
                  Cancelar
                </button>
                <button className="btn-primary" style={{ flex: 2 }}
                  disabled={recipeSaving || !recipeForm.name.trim()} onClick={saveRecipe}
                >
                  {recipeSaving ? '⏳ Guardando...' : recipeForm.id ? '💾 Actualizar' : '✚ Crear receta'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── TIP MODAL ── */}
      {showTipModal && (
        <div
          className="modal-overlay"
          onClick={e => { if (e.target === e.currentTarget) setShowTipModal(false) }}
        >
          <div className="modal-card">
            <div className="modal-header">
              <span className="modal-title">{tipForm.id ? 'Editar consejo' : 'Nuevo consejo'}</span>
              <button className="modal-close" onClick={() => setShowTipModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              {saveError && <div className="alert-error">{saveError}</div>}

              <div className="form-field">
                <label className="form-label">Título *</label>
                <input className="form-input" type="text" autoFocus
                  placeholder="Ej. Hidratación antes de comer"
                  value={tipForm.title}
                  onChange={e => setTipForm(f => ({ ...f, title: e.target.value }))}
                />
              </div>

              <div className="form-field">
                <label className="form-label">Categoría</label>
                <select className="form-input"
                  value={tipForm.category}
                  onChange={e => setTipForm(f => ({ ...f, category: e.target.value }))}
                >
                  <option value="">Sin categoría</option>
                  {TIP_CATEGORIES.map(c => <option key={c}>{c}</option>)}
                </select>
              </div>

              <div className="form-field">
                <label className="form-label">Contenido</label>
                <textarea className="form-input" rows={5} style={{ resize: 'vertical' }}
                  placeholder="Escribe aquí el consejo para tus pacientes..."
                  value={tipForm.body}
                  onChange={e => setTipForm(f => ({ ...f, body: e.target.value }))}
                />
              </div>

              <div className="form-field">
                <label className="form-label">Etiquetas</label>
                <div className="intol-picker" style={{ marginTop: 6 }}>
                  {INTOL_TAGS.map(tag => (
                    <button key={tag} type="button"
                      className={`intol-opt${tipForm.tags.includes(tag) ? ' on' : ''}`}
                      style={{ fontSize: 11.5, padding: '5px 11px' }}
                      onClick={() => toggleTipTag(tag)}
                    >{tag}</button>
                  ))}
                </div>
              </div>

              <div className="modal-footer">
                <button className="btn-ghost" style={{ flex: 1 }} onClick={() => setShowTipModal(false)}>
                  Cancelar
                </button>
                <button className="btn-primary" style={{ flex: 2 }}
                  disabled={tipSaving || !tipForm.title.trim()} onClick={saveTip}
                >
                  {tipSaving ? '⏳ Guardando...' : tipForm.id ? '💾 Actualizar' : '✚ Crear consejo'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── TEMPLATE MODAL ── */}
      {showTplModal && (
        <div
          className="modal-overlay"
          onClick={e => { if (e.target === e.currentTarget) setShowTplModal(false) }}
        >
          <div className="modal-card">
            <div className="modal-header">
              <span className="modal-title">{tplForm.id ? 'Editar plantilla' : 'Nueva plantilla'}</span>
              <button className="modal-close" onClick={() => setShowTplModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              {saveError && <div className="alert-error">{saveError}</div>}

              <div className="form-field">
                <label className="form-label">Nombre *</label>
                <input className="form-input" type="text" autoFocus
                  placeholder="Ej. Déficit moderado · Sin lactosa/gluten"
                  value={tplForm.name}
                  onChange={e => setTplForm(f => ({ ...f, name: e.target.value }))}
                />
              </div>

              <div className="form-field">
                <label className="form-label">Descripción</label>
                <textarea className="form-input" rows={3} style={{ resize: 'vertical' }}
                  placeholder="Plan 1.400–1.600 kcal para pérdida de peso. 5 comidas diarias."
                  value={tplForm.description}
                  onChange={e => setTplForm(f => ({ ...f, description: e.target.value }))}
                />
              </div>

              <div className="modal-row-2">
                <div className="form-field">
                  <label className="form-label">Calorías (kcal)</label>
                  <input className="form-input" type="number" min={0} placeholder="1500"
                    value={tplForm.target_kcal}
                    onChange={e => setTplForm(f => ({ ...f, target_kcal: e.target.value }))}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Comidas/día</label>
                  <input className="form-input" type="number" min={1} max={8} placeholder="5"
                    value={tplForm.meals_per_day}
                    onChange={e => setTplForm(f => ({ ...f, meals_per_day: e.target.value }))}
                  />
                </div>
              </div>

              <div className="form-field">
                <label className="form-label">Duración (semanas)</label>
                <input className="form-input" type="number" min={1} placeholder="8"
                  value={tplForm.duration_weeks}
                  onChange={e => setTplForm(f => ({ ...f, duration_weeks: e.target.value }))}
                />
              </div>

              <div className="form-field">
                <label className="form-label">Etiquetas</label>
                <div className="intol-picker" style={{ marginTop: 6 }}>
                  {INTOL_TAGS.map(tag => (
                    <button key={tag} type="button"
                      className={`intol-opt${tplForm.tags.includes(tag) ? ' on' : ''}`}
                      style={{ fontSize: 11.5, padding: '5px 11px' }}
                      onClick={() => toggleTplTag(tag)}
                    >{tag}</button>
                  ))}
                </div>
              </div>

              <div className="modal-footer">
                <button className="btn-ghost" style={{ flex: 1 }} onClick={() => setShowTplModal(false)}>
                  Cancelar
                </button>
                <button className="btn-primary" style={{ flex: 2 }}
                  disabled={tplSaving || !tplForm.name.trim()} onClick={saveTemplate}
                >
                  {tplSaving ? '⏳ Guardando...' : tplForm.id ? '💾 Actualizar' : '✚ Crear plantilla'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}

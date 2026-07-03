import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import type { Message } from '../../types'

// ─── Types ────────────────────────────────────────────────────────────────────

type View = 'nutri' | 'alma'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function initials(name: string | null | undefined): string {
  if (!name) return '?'
  const parts = name.trim().split(' ')
  return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase()
}

// ─── Component ────────────────────────────────────────────────────────────────

export function AppChat() {
  const { user } = useAuth()

  const [view,      setView]      = useState<View>('nutri')
  const [patientId, setPatientId] = useState<string | null>(null)
  const [nutriName, setNutriName] = useState<string | null>(null)
  const [messages,  setMessages]  = useState<Message[]>([])
  const [loading,   setLoading]   = useState(true)
  const [newMsg,    setNewMsg]    = useState('')
  const [sending,   setSending]   = useState(false)

  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef  = useRef<HTMLInputElement>(null)

  // ── Load ──────────────────────────────────────────────────────────────────

  useEffect(() => {
    async function load() {
      if (!user) return

      // 1. Get patient row
      const { data: pat } = await supabase
        .from('patients')
        .select('id, nutritionist_id')
        .eq('profile_id', user.id)
        .maybeSingle()

      if (!pat) { setLoading(false); return }
      setPatientId(pat.id)

      // 2. Get nutritionist name from profiles
      if (pat.nutritionist_id) {
        const { data: np } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('id', pat.nutritionist_id)
          .maybeSingle()
        setNutriName((np as any)?.full_name ?? null)
      }

      // 3. Load message history
      const { data: msgs } = await supabase
        .from('messages')
        .select('*')
        .eq('patient_id', pat.id)
        .order('created_at', { ascending: true })

      setMessages((msgs ?? []) as Message[])
      setLoading(false)

      // 4. Mark nutritionist messages as read
      await supabase
        .from('messages')
        .update({ read_at: new Date().toISOString() })
        .eq('patient_id', pat.id)
        .eq('sender_role', 'nutritionist')
        .is('read_at', null)
    }

    load()
  }, [user])

  // ── Realtime ──────────────────────────────────────────────────────────────

  useEffect(() => {
    if (!patientId) return

    const ch = supabase
      .channel('patient-chat')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `patient_id=eq.${patientId}` },
        async (payload) => {
          const msg = payload.new as Message
          setMessages(prev => {
            if (prev.find(m => m.id === msg.id)) return prev
            return [...prev, msg]
          })
          // Mark nutritionist messages as read immediately (thread always open for patient)
          if (msg.sender_role === 'nutritionist') {
            await supabase
              .from('messages')
              .update({ read_at: new Date().toISOString() })
              .eq('id', msg.id)
          }
        }
      )
      .subscribe()

    return () => { supabase.removeChannel(ch) }
  }, [patientId])

  // ── Scroll ────────────────────────────────────────────────────────────────

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // ── Send ──────────────────────────────────────────────────────────────────

  async function sendMessage() {
    const content = newMsg.trim()
    if (!patientId || !content || !user || sending) return
    setSending(true)
    setNewMsg('')

    const { data, error } = await supabase
      .from('messages')
      .insert({ patient_id: patientId, sender_role: 'patient', sender_id: user.id, content })
      .select()
      .single()

    if (!error && data) {
      setMessages(prev => [...prev, data as Message])
    }
    setSending(false)
    inputRef.current?.focus()
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="pchat-page">

      {/* ── Tab bar ── */}
      <div className="pchat-tabs">
        <button
          className={`pchat-tab${view === 'nutri' ? ' on' : ''}`}
          onClick={() => setView('nutri')}
        >
          💬 Mi nutricionista
        </button>
        <button
          className={`pchat-tab${view === 'alma' ? ' on' : ''}`}
          onClick={() => setView('alma')}
        >
          ✦ ALMA <span className="pchat-tab-fase2">Pronto</span>
        </button>
      </div>

      {/* ══════════ ALMA — FASE 2 ══════════ */}
      {/* FASE 2: asistente IA ALMA con biblioteca del profesional + ficha del cliente */}
      {view === 'alma' && (
        <div className="pchat-alma-screen">
          <div style={{ fontSize: 52, marginBottom: 14, color: 'var(--gd)' }}>✦</div>
          <p style={{ fontFamily: 'Playfair Display, serif', fontSize: '1.25rem', fontWeight: 900, color: 'var(--sft)', marginBottom: 10 }}>
            ALMA llegará pronto
          </p>
          <p style={{ fontSize: 13, color: 'var(--mut)', maxWidth: 260, lineHeight: 1.65 }}>
            Tu asistente de nutrición inteligente que conoce tu plan, respeta tus intolerancias y nunca inventa pautas.
          </p>
          <div className="pchat-alma-pills">
            <span>🛒 Lista de la compra</span>
            <span>🍳 ¿Qué cocino hoy?</span>
            <span>💡 Consejo del día</span>
          </div>
        </div>
      )}

      {/* ══════════ NUTRICIONISTA ══════════ */}
      {view === 'nutri' && (
        <div className="pchat-thread">
          {/* Header */}
          <div className="pchat-thread-hdr">
            <div className="chat-thread-avatar">
              {initials(nutriName)}
            </div>
            <div>
              <div className="pchat-nutri-name">{nutriName ?? 'Tu nutricionista'}</div>
              <div className="pchat-nutri-sub">Nutricionista · responde en breve</div>
            </div>
          </div>

          {/* Messages */}
          <div className="chat-messages">
            {loading ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
                <div className="loading-spinner" />
              </div>
            ) : !patientId ? (
              <div style={{ textAlign: 'center', color: 'var(--mut)', fontSize: 13, padding: '4rem 1rem' }}>
                No se encontró tu perfil de paciente. Contacta con tu nutricionista.
              </div>
            ) : messages.length === 0 ? (
              <div style={{ textAlign: 'center', color: 'var(--mut)', fontSize: 13, padding: '4rem 1rem' }}>
                Aún no hay mensajes.<br />¡Escribe el primero a tu nutricionista!
              </div>
            ) : (
              <>
                {messages.map((m, i) => {
                  const isOut  = m.sender_role === 'patient'
                  const prev   = messages[i - 1]
                  const newDay = !prev
                    || new Date(prev.created_at).toDateString() !== new Date(m.created_at).toDateString()

                  return (
                    <div key={m.id}>
                      {newDay && (
                        <div className="chat-date-sep">
                          {new Date(m.created_at).toLocaleDateString('es-ES', {
                            weekday: 'long', day: 'numeric', month: 'long',
                          })}
                        </div>
                      )}
                      <div className={`chat-bubble-row${isOut ? ' out' : ' in'}`}>
                        <div className={`chat-bubble${isOut ? ' out' : ' in'}`}>
                          <div className="chat-bubble-text">{m.content}</div>
                          <div className="chat-bubble-time">
                            {new Date(m.created_at).toLocaleTimeString('es-ES', {
                              hour: '2-digit', minute: '2-digit',
                            })}
                            {isOut && m.read_at && (
                              <span className="chat-read-tick" title="Leído">✓✓</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })}
                <div ref={bottomRef} />
              </>
            )}
          </div>

          {/* Input bar */}
          <form
            className="chat-input-bar"
            onSubmit={e => { e.preventDefault(); sendMessage() }}
          >
            <input
              ref={inputRef}
              className="chat-input"
              type="text"
              placeholder="Escribe a tu nutricionista…"
              value={newMsg}
              onChange={e => setNewMsg(e.target.value)}
              disabled={sending || !patientId}
              maxLength={2000}
              autoComplete="off"
            />
            <button
              type="submit"
              className="chat-send-btn"
              disabled={sending || !newMsg.trim() || !patientId}
              title="Enviar (Enter)"
            >
              ➤
            </button>
          </form>
        </div>
      )}
    </div>
  )
}

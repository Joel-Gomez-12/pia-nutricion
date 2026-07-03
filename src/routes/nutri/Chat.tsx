import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import type { Message } from '../../types'

// ─── Types ────────────────────────────────────────────────────────────────────

interface PatientRow {
  id: string
  profile: { id: string; full_name: string | null } | null
}

interface ConvoMeta {
  patient: PatientRow
  lastMsg: Message | null
  unread: number
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function initials(name: string | null | undefined): string {
  if (!name) return '?'
  const parts = name.trim().split(' ')
  return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase()
}

function msgTime(iso: string): string {
  const d = new Date(iso)
  const now = new Date()
  if (d.toDateString() === now.toDateString())
    return d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
  if (d.toDateString() === new Date(now.getTime() - 864e5).toDateString())
    return 'Ayer'
  return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
}

// ─── Component ────────────────────────────────────────────────────────────────

export function NutriChat() {
  const { user, profile } = useAuth()
  const clinicId = profile?.clinic_id

  const [convos, setConvos]               = useState<ConvoMeta[]>([])
  const [selectedId, setSelectedId]       = useState<string | null>(null)
  const [messages, setMessages]           = useState<Message[]>([])
  const [listLoading, setListLoading]     = useState(true)
  const [threadLoading, setThreadLoading] = useState(false)
  const [newMsg, setNewMsg]               = useState('')
  const [sending, setSending]             = useState(false)

  const bottomRef     = useRef<HTMLDivElement>(null)
  const selectedIdRef = useRef<string | null>(null)
  const inputRef      = useRef<HTMLInputElement>(null)

  // ── Load conversation list ──────────────────────────────────────────────

  async function loadConvos() {
    if (!clinicId) return
    setListLoading(true)

    const { data: pats } = await supabase
      .from('patients')
      .select('id, profile:profiles!patients_profile_id_fkey(id, full_name)')
      .eq('clinic_id', clinicId)

    if (!pats?.length) { setConvos([]); setListLoading(false); return }

    const patIds = pats.map((p: any) => p.id)

    const { data: msgs } = await supabase
      .from('messages')
      .select('*')
      .in('patient_id', patIds)
      .order('created_at', { ascending: false })
      .limit(1000)

    const allMsgs = (msgs ?? []) as Message[]

    const list: ConvoMeta[] = (pats as any[]).map(pat => {
      const rawProfile = Array.isArray(pat.profile) ? (pat.profile[0] ?? null) : (pat.profile ?? null)
      const patMsgs = allMsgs.filter(m => m.patient_id === pat.id)
      return {
        patient: { id: pat.id, profile: rawProfile },
        lastMsg: patMsgs[0] ?? null,
        unread: patMsgs.filter(m => m.sender_role === 'patient' && !m.read_at).length,
      }
    })

    // Sort: most recent message first, patients without messages last
    list.sort((a, b) => {
      if (!a.lastMsg && !b.lastMsg) return 0
      if (!a.lastMsg) return 1
      if (!b.lastMsg) return -1
      return b.lastMsg.created_at.localeCompare(a.lastMsg.created_at)
    })

    setConvos(list)
    setListLoading(false)
  }

  // ── Open a thread ───────────────────────────────────────────────────────

  async function openThread(patientId: string) {
    if (patientId === selectedId) return
    setSelectedId(patientId)
    selectedIdRef.current = patientId
    setMessages([])
    setThreadLoading(true)

    const { data } = await supabase
      .from('messages')
      .select('*')
      .eq('patient_id', patientId)
      .order('created_at', { ascending: true })

    setMessages((data ?? []) as Message[])
    setThreadLoading(false)

    // Mark incoming messages as read
    await supabase
      .from('messages')
      .update({ read_at: new Date().toISOString() })
      .eq('patient_id', patientId)
      .eq('sender_role', 'patient')
      .is('read_at', null)

    setConvos(prev =>
      prev.map(c => c.patient.id === patientId ? { ...c, unread: 0 } : c)
    )

    setTimeout(() => inputRef.current?.focus(), 80)
  }

  function closeThread() {
    setSelectedId(null)
    selectedIdRef.current = null
  }

  // ── Send a message ──────────────────────────────────────────────────────

  async function sendMessage() {
    const content = newMsg.trim()
    if (!selectedId || !content || !user || sending) return
    setSending(true)
    setNewMsg('')

    const { data, error } = await supabase
      .from('messages')
      .insert({ patient_id: selectedId, sender_role: 'nutritionist', sender_id: user.id, content })
      .select()
      .single()

    if (!error && data) {
      const msg = data as Message
      setMessages(prev => [...prev, msg])
      setConvos(prev =>
        prev.map(c => c.patient.id === selectedId ? { ...c, lastMsg: msg } : c)
      )
    }
    setSending(false)
    inputRef.current?.focus()
  }

  // ── Realtime ────────────────────────────────────────────────────────────

  useEffect(() => {
    if (!clinicId) return

    const channel = supabase
      .channel('nutri-messages')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        async (payload) => {
          const msg = payload.new as Message
          const cur = selectedIdRef.current

          // Append to open thread
          if (msg.patient_id === cur) {
            setMessages(prev => {
              if (prev.find(m => m.id === msg.id)) return prev
              return [...prev, msg]
            })
            // Mark as read instantly (thread is open)
            if (msg.sender_role === 'patient') {
              await supabase
                .from('messages')
                .update({ read_at: new Date().toISOString() })
                .eq('id', msg.id)
            }
          }

          // Update convo list
          setConvos(prev => prev.map(c => {
            if (c.patient.id !== msg.patient_id) return c
            const addUnread = msg.sender_role === 'patient' && msg.patient_id !== cur ? 1 : 0
            return { ...c, lastMsg: msg, unread: c.unread + addUnread }
          }))
        }
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [clinicId])

  // ── Scroll to bottom ────────────────────────────────────────────────────

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // ── Initial load ────────────────────────────────────────────────────────

  useEffect(() => { loadConvos() }, [clinicId])

  // ── Render ──────────────────────────────────────────────────────────────

  const selectedPatient = convos.find(c => c.patient.id === selectedId)?.patient ?? null
  const totalUnread = convos.reduce((s, c) => s + c.unread, 0)

  return (
    <div className="chat-shell">

      {/* ── Sidebar ── */}
      <aside className={`chat-sidebar${selectedId ? ' mobile-hidden' : ''}`}>

        {/* Hero header */}
        <div className="chat-list-hero">
          <div>
            <div className="chat-list-eyebrow">MENSAJES DIRECTOS</div>
            <h1 className="chat-list-title">
              Chat
              {totalUnread > 0 && (
                <span className="chat-unread-badge" style={{ marginLeft: 10, fontSize: 13 }}>
                  {totalUnread}
                </span>
              )}
            </h1>
            <p className="chat-list-sub">Tú — no ALMA — hablas aquí</p>
          </div>
        </div>

        {listLoading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
            <div className="loading-spinner" />
          </div>
        ) : convos.length === 0 ? (
          <div style={{ padding: '2rem 1.5rem', textAlign: 'center', color: 'var(--mut)', fontSize: 13 }}>
            Sin pacientes todavía.
          </div>
        ) : (
          <div className="chat-convo-list">
            {convos.map(({ patient, lastMsg, unread }) => (
              <button
                key={patient.id}
                className={`chat-convo-item${selectedId === patient.id ? ' on' : ''}`}
                onClick={() => openThread(patient.id)}
              >
                <div className="chat-avatar-wrap">
                  <div className="chat-convo-avatar">
                    {initials(patient.profile?.full_name)}
                  </div>
                  <span className={`chat-status-dot${unread > 0 ? ' red' : ' green'}`} />
                </div>
                <div className="chat-convo-info">
                  <div className="chat-convo-name">
                    {patient.profile?.full_name ?? 'Pendiente de acceso'}
                  </div>
                  <div className={`chat-convo-preview${unread > 0 ? ' bold' : ''}`}>
                    {lastMsg
                      ? (lastMsg.sender_role === 'nutritionist' ? 'Tú: ' : '')
                        + lastMsg.content.slice(0, 48)
                        + (lastMsg.content.length > 48 ? '…' : '')
                      : 'Sin mensajes aún'}
                  </div>
                </div>
                <div className="chat-convo-right">
                  {lastMsg && (
                    <div className="chat-convo-time">
                      {new Date(lastMsg.created_at).toDateString() === new Date().toDateString()
                        ? 'hoy'
                        : msgTime(lastMsg.created_at)}
                    </div>
                  )}
                  {unread > 0 && (
                    <span className="chat-unread-badge">{unread > 99 ? '99+' : unread}</span>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </aside>

      {/* ── Thread ── */}
      <div className={`chat-thread${!selectedId ? ' mobile-hidden' : ''}`}>

        {!selectedId ? (
          <div className="chat-thread-empty">
            <div style={{ fontSize: 44, marginBottom: 12 }}>💬</div>
            <p style={{ fontFamily: 'Playfair Display, serif', color: 'var(--sft)', fontSize: '1.1rem', marginBottom: 6 }}>
              Selecciona una conversación
            </p>
            <p style={{ fontSize: 13, color: 'var(--mut)' }}>
              Elige un paciente de la lista para ver sus mensajes.
            </p>
          </div>
        ) : (
          <>
            {/* Thread header */}
            <div className="chat-thread-hdr">
              <button className="chat-back-btn" onClick={closeThread} title="Volver">
                ←
              </button>
              <div className="chat-thread-avatar">
                {initials(selectedPatient?.profile?.full_name)}
              </div>
              <div className="chat-thread-name">
                {selectedPatient?.profile?.full_name ?? 'Paciente'}
              </div>
            </div>

            {/* Messages */}
            <div className="chat-messages">
              {threadLoading ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
                  <div className="loading-spinner" />
                </div>
              ) : messages.length === 0 ? (
                <div style={{ textAlign: 'center', color: 'var(--mut)', fontSize: 13, padding: '4rem 1rem' }}>
                  Aún no hay mensajes. Escribe el primero.
                </div>
              ) : (
                <>
                  {messages.map((m, i) => {
                    const isOut   = m.sender_role === 'nutritionist'
                    const prev    = messages[i - 1]
                    const newDay  = !prev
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
                placeholder="Escribe un mensaje…"
                value={newMsg}
                onChange={e => setNewMsg(e.target.value)}
                disabled={sending}
                maxLength={2000}
                autoComplete="off"
              />
              <button
                type="submit"
                className="chat-send-btn"
                disabled={sending || !newMsg.trim()}
                title="Enviar (Enter)"
              >
                ➤
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}

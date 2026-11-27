import { useCallback, useEffect, useRef, useState } from 'react'
import { formatDateTime } from './utils.js'
import ComboSelect from './ComboSelect.jsx'
import './chat.css'

function ChatInterface({ user, reports, request }) {
  const isStudent = user.role === 'siswa'
  const [conversations, setConversations] = useState([])
  const [studentId, setStudentId] = useState('')
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [reportId, setReportId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const messagesRef = useRef(null)

  const loadConversations = useCallback(async () => {
    if (isStudent) return
    const data = await request('/api/guru-bk/chat/conversations')
    setConversations(data.conversations || [])
    setStudentId((current) => current || String(data.conversations?.[0]?.student_id || ''))
  }, [isStudent, request])

  const loadMessages = useCallback(async () => {
    if (!isStudent && !studentId) { setMessages([]); return }
    const path = isStudent ? '/api/chat/messages' : `/api/guru-bk/chat/${studentId}`
    const data = await request(path)
    setMessages(data.messages || [])
  }, [isStudent, request, studentId])

  useEffect(() => {
    setError('')
    if (isStudent) {
      loadMessages().catch((err) => setError(err.message))
      const timer = window.setInterval(() => loadMessages().catch((err) => setError(err.message)), 3000)
      return () => window.clearInterval(timer)
    }
    loadConversations().catch((err) => setError(err.message))
    const timer = window.setInterval(() => loadConversations().catch((err) => setError(err.message)), 3000)
    return () => window.clearInterval(timer)
  }, [isStudent, loadConversations, loadMessages])

  useEffect(() => {
    if (isStudent || !studentId) return
    loadMessages().catch((err) => setError(err.message))
    const timer = window.setInterval(() => loadMessages().catch((err) => setError(err.message)), 3000)
    return () => window.clearInterval(timer)
  }, [isStudent, loadMessages, studentId])

  useEffect(() => { const panel = messagesRef.current; if (panel) panel.scrollTo({ top: panel.scrollHeight, behavior: 'smooth' }) }, [messages])

  const send = async (event) => {
    event.preventDefault()
    const content = draft.trim()
    if (!content || busy || (!isStudent && !studentId)) return
    setBusy(true); setError('')
    try {
      const path = isStudent ? '/api/chat/messages' : `/api/guru-bk/chat/${studentId}`
      const payload = { message: content, reportId: reportId || null }
      const data = await request(path, { method: 'POST', body: JSON.stringify(payload) })
      setMessages(data.messages || [])
      setDraft('')
      if (!isStudent) await loadConversations()
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }

  const selectedConversation = conversations.find((item) => String(item.student_id) === String(studentId))

  return <section className={`chat-page ${isStudent ? 'student-chat-page' : 'counselor-chat-page'}`}>
    <header className="chat-hero">
      <div><span className="eyebrow">RUANG BANTUAN</span><h1>{isStudent ? 'Chat Guru BK' : 'Chat Siswa'}</h1><p>{isStudent ? 'Tanyakan sesuatu tentang laporan atau minta bantuan langsung kepada Guru BK.' : 'Balas pesan siswa dan bantu mereka menindaklanjuti laporan.'}</p></div>
      <span className="chat-online-badge"><i/> Pesan tersimpan aman</span>
    </header>

    <div className="chat-workspace">
      {!isStudent && <aside className="chat-conversation-list"><div className="chat-list-heading"><b>Percakapan</b><span>{conversations.length}</span></div>
        {conversations.length ? conversations.map((conversation) => <button type="button" key={conversation.student_id} className={`chat-conversation-item ${String(studentId) === String(conversation.student_id) ? 'active' : ''}`} onClick={() => setStudentId(String(conversation.student_id))}>
          <span className="chat-avatar">{conversation.student_name?.slice(0,1).toUpperCase() || 'S'}</span><span className="chat-conversation-copy"><b>{conversation.student_name}</b><small>{conversation.class_name || 'Siswa'} Â· {conversation.last_message}</small></span>{Number(conversation.unread_count) > 0 && <i className="chat-unread-count">{conversation.unread_count}</i>}
        </button>) : <div className="chat-list-empty">Belum ada pesan masuk.</div>}
      </aside>}

      <div className="chat-thread">
        <div className="chat-thread-head"><span className="chat-avatar">{isStudent ? 'BK' : selectedConversation?.student_name?.slice(0,1).toUpperCase() || 'S'}</span><span><b>{isStudent ? 'Guru BK' : selectedConversation?.student_name || 'Pilih percakapan'}</b><small>{isStudent ? 'Biasanya membalas saat jam layanan sekolah.' : selectedConversation?.class_name || 'Percakapan siswa'}</small></span></div>
        <div ref={messagesRef} className="chat-messages" aria-live="polite">
          {messages.length ? messages.map((item) => <div className={`chat-message-row ${String(item.sender_id) === String(user.id) ? 'mine' : 'theirs'}`} key={item.id}>
            <div className="chat-message-bubble">{item.report_code && <small className="chat-related-report">Terkait {item.report_code}</small>}<p>{item.message}</p><time>{formatDateTime(item.created_at)}</time></div>
          </div>) : <div className="chat-empty"><span aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-5.2A7.5 7.5 0 1 1 20 11.5Z"/><path d="M8 11h.01M12 11h.01M16 11h.01"/></svg></span><b>{isStudent ? 'Mulai percakapan dengan Guru BK' : selectedConversation ? 'Belum ada pesan' : 'Pilih percakapan siswa'}</b><p>{isStudent ? 'Kamu bisa bertanya tentang laporan atau meminta bantuan.' : selectedConversation ? 'Pesan dari siswa akan tampil di sini.' : 'Pilih nama siswa di sebelah kiri untuk melihat pesan.'}</p></div>}
        </div>
        {error && <div className="chat-error" role="alert">{error}</div>}
        {(isStudent || studentId) ? <form className="chat-composer" onSubmit={send}>
          <label className="chat-report-context">Pengaduan terkait <ComboSelect value={reportId} onChange={(event) => setReportId(event.target.value)}><option value="">Tidak terkait pengaduan</option>{reports.map((report) => <option key={report.id} value={report.id}>{report.category}</option>)}</ComboSelect></label>
          <div className="chat-compose-row"><textarea aria-label="Tulis pesan" rows="2" maxLength="4000" placeholder="Tulis pesan untuk Guru BK..." value={draft} onChange={(event) => setDraft(event.target.value)} disabled={!isStudent && !studentId}/><button type="submit" disabled={busy || !draft.trim() || (!isStudent && !studentId)}>{busy ? 'Mengirim...' : 'Kirim'} <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></div>
          <small>Jangan sertakan informasi darurat melalui chat. Jika kamu dalam bahaya, segera hubungi orang dewasa tepercaya.</small>
        </form> : null}
      </div>
    </div>
  </section>
}

export default ChatInterface


import { type FormEvent, useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ExternalLink, Inbox as InboxIcon, MessageSquarePlus, Pin, PinOff, Search, Send } from 'lucide-react'
import { useApp } from '../AppContext'
import { api, type InboxConversationItem, type InboxThreadMessage } from '../services/api'
import { socket } from '../services/socket'

type InboxFilter = 'all' | 'unread' | 'pinned' | 'projects' | 'account'

export function InboxPage() {
  const { notify, projects } = useApp()
  const navigate = useNavigate()
  const { threadId } = useParams()
  const [items, setItems] = useState<InboxConversationItem[]>([])
  const [totalUnread, setTotalUnread] = useState(0)
  const [filter, setFilter] = useState<InboxFilter>('all')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState<string>(threadId ? `thread:${threadId}` : '')
  const [messages, setMessages] = useState<InboxThreadMessage[]>([])
  const [projectMessages, setProjectMessages] = useState<Array<{ id: number; person: string; role: string; text: string; time: string; mine?: boolean }>>([])
  const [messageDraft, setMessageDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [showNewModal, setShowNewModal] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newInitialMessage, setNewInitialMessage] = useState('')

  const loadInbox = useCallback(async () => {
    try {
      const res = await api.getInbox({ search, filter })
      setItems(res.items)
      setTotalUnread(res.totalUnread)
      setSelectedId((curr) => curr || res.items[0]?.id || '')
    } catch {
      // Fallback com projetos do AppContext em modo offline/mock
      const fallback: InboxConversationItem[] = projects.map((p) => ({
        id: `project:${p.id}`,
        sourceType: 'project',
        projectId: p.id,
        threadId: null,
        title: p.name,
        subtitle: p.service,
        status: p.status,
        pinned: Boolean(p.favorite),
        unreadCount: p.unread || 0,
        messageCount: 0,
        lastMessageText: p.description || 'Canal de mensagens do projeto.',
        lastMessageAuthor: 'Equipe Allyo',
        lastMessageAt: new Date().toISOString(),
        projectRoute: `/projetos/${p.id}/mensagens`,
      }))
      setItems(fallback)
      setSelectedId((curr) => curr || fallback[0]?.id || '')
    } finally {
      setLoading(false)
    }
  }, [filter, projects, search])

  useEffect(() => {
    let active = true
    api.getInbox({ search, filter }).then((res) => {
      if (!active) return
      setItems(res.items)
      setTotalUnread(res.totalUnread)
      setSelectedId((curr) => curr || res.items[0]?.id || '')
      setLoading(false)
    }).catch(() => {
      if (!active) return
      const fallback: InboxConversationItem[] = projects.map((p) => ({
        id: `project:${p.id}`,
        sourceType: 'project',
        projectId: p.id,
        threadId: null,
        title: p.name,
        subtitle: p.service,
        status: p.status,
        pinned: Boolean(p.favorite),
        unreadCount: p.unread || 0,
        messageCount: 0,
        lastMessageText: p.description || 'Canal de mensagens do projeto.',
        lastMessageAuthor: 'Equipe Allyo',
        lastMessageAt: new Date().toISOString(),
        projectRoute: `/projetos/${p.id}/mensagens`,
      }))
      setItems(fallback)
      setSelectedId((curr) => curr || fallback[0]?.id || '')
      setLoading(false)
    })
    return () => { active = false }
  }, [filter, projects, search])

  const selectedItem = items.find((item) => item.id === selectedId) || items[0] || null

  useEffect(() => {
    if (!selectedItem) return
    let active = true
    if (selectedItem.sourceType === 'thread' && selectedItem.threadId) {
      api.getInboxThreadMessages(selectedItem.threadId).then((res) => {
        if (!active) return
        setMessages(res.messages)
        setProjectMessages([])
      }).catch(() => {
        if (active) setMessages([])
      })
    } else if (selectedItem.sourceType === 'project' && selectedItem.projectId) {
      api.getMessages(selectedItem.projectId).then((list) => {
        if (!active) return
        setProjectMessages(list)
        setMessages([])
      }).catch(() => {
        if (active) setProjectMessages([])
      })
      if (selectedItem.unreadCount > 0) {
        void api.markInboxProjectRead(selectedItem.projectId).then(() => {
          setItems((curr) => curr.map((item) => item.id === selectedItem.id ? { ...item, unreadCount: 0 } : item))
        }).catch(() => {})
      }
    }
    return () => { active = false }
  }, [selectedItem])

  useEffect(() => {
    const handler = (event: { data?: unknown }) => {
      const payload = event.data as InboxThreadMessage | undefined
      if (!payload || !selectedItem || selectedItem.threadId !== payload.threadId) return
      setMessages((curr) => curr.some((m) => m.id === payload.id) ? curr : [...curr, payload])
    }
    socket.on('INBOX_MESSAGE_SENT', handler)
    return () => {
      socket.off('INBOX_MESSAGE_SENT', handler)
    }
  }, [selectedItem])

  const handleSendMessage = async (event: FormEvent) => {
    event.preventDefault()
    if (!selectedItem || !messageDraft.trim() || sending) return
    const text = messageDraft.trim()
    setSending(true)
    try {
      if (selectedItem.sourceType === 'thread' && selectedItem.threadId) {
        const clientMessageId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
        const created = await api.sendInboxThreadMessage(selectedItem.threadId, { text, clientMessageId })
        setMessages((curr) => curr.some((m) => m.id === created.id) ? curr : [...curr, created])
      } else if (selectedItem.sourceType === 'project' && selectedItem.projectId) {
        const sent = await api.sendMessage(selectedItem.projectId, text)
        setProjectMessages((curr) => curr.some((m) => m.id === sent.id) ? curr : [...curr, { ...sent, mine: true }])
      }
      setMessageDraft('')
      void loadInbox()
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Não foi possível enviar a mensagem.')
    } finally {
      setSending(false)
    }
  }

  const handleCreateThread = async (event: FormEvent) => {
    event.preventDefault()
    if (!newTitle.trim()) return
    try {
      const created = await api.createInboxThread({
        title: newTitle.trim(),
        kind: 'account',
        initialMessage: newInitialMessage.trim() || undefined,
      })
      setShowNewModal(false)
      setNewTitle('')
      setNewInitialMessage('')
      await loadInbox()
      setSelectedId(`thread:${created.id}`)
      notify('Conversa criada na Inbox.')
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Não foi possível criar a conversa.')
    }
  }

  const handleTogglePin = async (item: InboxConversationItem) => {
    if (item.sourceType !== 'thread' || !item.threadId) return
    try {
      const updated = await api.updateInboxThread(item.threadId, { pinned: !item.pinned })
      setItems((curr) => curr.map((c) => c.id === item.id ? { ...c, pinned: updated.pinned } : c))
    } catch {
      notify('Não foi possível atualizar a fixação.')
    }
  }

  return (
    <div className="allyo-module-page">
      <header className="allyo-module-header">
        <div>
          <h1>Inbox</h1>
          <p>
            Todas as conversas de projetos e atendimentos da conta em um só lugar
            {totalUnread > 0 ? ` · ${totalUnread} não lida(s)` : ''}.
          </p>
        </div>
        <button type="button" className="primary-button" onClick={() => setShowNewModal(true)}>
          <MessageSquarePlus size={16} /> Nova conversa
        </button>
      </header>

      <div className="allyo-toolbar">
        <div className="allyo-pills" role="group" aria-label="Filtros da Inbox">
          {([
            ['all', 'Todas'],
            ['unread', 'Não lidas'],
            ['pinned', 'Fixadas'],
            ['projects', 'Projetos'],
            ['account', 'Conta'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`allyo-pill-btn${filter === key ? ' active' : ''}`}
              onClick={() => setFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <label className="allyo-search-input">
          <Search size={15} color="#6b7670" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar conversas..."
            aria-label="Buscar conversas"
          />
        </label>
      </div>

      {loading ? (
        <div className="allyo-card">Carregando conversas...</div>
      ) : items.length === 0 ? (
        <div className="allyo-card" style={{ textAlign: 'center', padding: 48 }}>
          <InboxIcon size={28} color="#6b7670" style={{ margin: '0 auto 10px' }} />
          <h2 style={{ margin: '0 0 6px', fontSize: 18 }}>Nenhuma conversa encontrada</h2>
          <p style={{ margin: 0, color: '#6b7670' }}>Ajuste os filtros ou inicie uma nova conversa com a equipe Allyo.</p>
        </div>
      ) : (
        <div className="inbox-layout">
          <div className="inbox-thread-list" role="listbox" aria-label="Lista de conversas">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`inbox-thread-item${selectedItem?.id === item.id ? ' is-selected' : ''}`}
                onClick={() => setSelectedId(item.id)}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <strong style={{ fontSize: 14 }}>{item.title}</strong>
                  {item.unreadCount > 0 && <span className="allyo-status-tag allyo-status-tag--ativo">{item.unreadCount}</span>}
                </div>
                <small style={{ color: '#647069', fontSize: 12 }}>
                  {item.pinned ? '📌 ' : ''}{item.subtitle} · {item.status}
                </small>
                <span style={{ fontSize: 12, color: '#39463f', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {item.lastMessageAuthor}: {item.lastMessageText}
                </span>
              </button>
            ))}
          </div>

          {selectedItem && (
            <section className="inbox-chat-pane" aria-label={`Conversa ${selectedItem.title}`}>
              <header className="inbox-chat-pane__header">
                <div>
                  <h2 style={{ margin: 0, fontSize: 16 }}>{selectedItem.title}</h2>
                  <small style={{ color: '#647069' }}>{selectedItem.subtitle}</small>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {selectedItem.sourceType === 'thread' && (
                    <button type="button" className="secondary-button" onClick={() => handleTogglePin(selectedItem)}>
                      {selectedItem.pinned ? <PinOff size={15} /> : <Pin size={15} />}
                      {selectedItem.pinned ? 'Desafixar' : 'Fixar'}
                    </button>
                  )}
                  {selectedItem.projectRoute && (
                    <button type="button" className="secondary-button" onClick={() => navigate(selectedItem.projectRoute!)}>
                      <ExternalLink size={15} /> Abrir projeto
                    </button>
                  )}
                </div>
              </header>

              <div className="inbox-chat-pane__messages">
                {selectedItem.sourceType === 'thread' ? (
                  messages.length === 0 ? (
                    <p style={{ color: '#647069', margin: 0 }}>Sem mensagens ainda. Envie a primeira mensagem abaixo.</p>
                  ) : (
                    messages.map((msg) => (
                      <article key={msg.id} className={`inbox-bubble${msg.mine ? ' is-mine' : ''}`}>
                        <small style={{ opacity: 0.78, fontSize: 11 }}>{msg.authorName} · {msg.authorRole}</small>
                        <span>{msg.text}</span>
                      </article>
                    ))
                  )
                ) : projectMessages.length === 0 ? (
                  <p style={{ color: '#647069', margin: 0 }}>Nenhuma mensagem neste projeto ainda.</p>
                ) : (
                  projectMessages.map((msg) => (
                    <article key={msg.id} className={`inbox-bubble${msg.mine ? ' is-mine' : ''}`}>
                      <small style={{ opacity: 0.78, fontSize: 11 }}>{msg.person} · {msg.role}</small>
                      <span>{msg.text}</span>
                    </article>
                  ))
                )}
              </div>

              <form className="inbox-chat-pane__composer" onSubmit={handleSendMessage}>
                <input
                  value={messageDraft}
                  onChange={(e) => setMessageDraft(e.target.value)}
                  placeholder="Escreva uma mensagem..."
                  aria-label="Escreva uma mensagem"
                />
                <button type="submit" className="primary-button" disabled={!messageDraft.trim() || sending}>
                  <Send size={15} /> Enviar
                </button>
              </form>
            </section>
          )}
        </div>
      )}

      {showNewModal && (
        <div className="account-modal" role="dialog" aria-modal="true" aria-labelledby="new-inbox-title" onMouseDown={(e) => { if (e.target === e.currentTarget) setShowNewModal(false) }}>
          <form onSubmit={handleCreateThread}>
            <header>
              <div>
                <h2 id="new-inbox-title">Nova conversa</h2>
                <p>Inicie um atendimento ou alinhamento geral no workspace.</p>
              </div>
              <button type="button" onClick={() => setShowNewModal(false)} aria-label="Fechar">×</button>
            </header>
            <label>
              Assunto
              <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Ex.: Alinhamento de mídia Q4" required />
            </label>
            <label>
              Mensagem inicial
              <input value={newInitialMessage} onChange={(e) => setNewInitialMessage(e.target.value)} placeholder="Descreva sua dúvida ou contexto..." />
            </label>
            <footer>
              <button type="button" className="secondary-button" onClick={() => setShowNewModal(false)}>Cancelar</button>
              <button type="submit" className="primary-button">Criar conversa</button>
            </footer>
          </form>
        </div>
      )}
    </div>
  )
}

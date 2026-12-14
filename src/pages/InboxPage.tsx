import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Circle, ExternalLink, Folder, PanelLeft } from 'lucide-react'
import { useApp } from '../AppContext'
import { LoopReportFullscreen, LoopReportMessage, extractLoopReport } from '../components/LoopReportViewer'
import { SsIcon } from '../components/SupersideIcons'
import { BRIEF_FAMILY_TEMPLATES, detectBriefFamily } from '../config/briefTemplates'
import { BriefAssistantView } from './BriefAssistantPage'
import { api, type InboxConversationItem, type InboxThreadMessage, type LoopReportAttachment } from '../services/api'
import { socket } from '../services/socket'

type InboxTab = 'all' | 'account' | 'projects'
type InboxDropdownFilter = 'all' | 'unread' | 'pinned'

export function InboxPage() {
  const { notify, projects, currentUser } = useApp()
  const navigate = useNavigate()
  const { threadId } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [activeBrief, setActiveBrief] = useState<{ threadKey: string; prompt: string; family?: string | null } | null>(null)
  const briefInitRef = useRef<string>('')
  const [showSearch, setShowSearch] = useState(false)
  const [items, setItems] = useState<InboxConversationItem[]>([])
  const [totalUnread, setTotalUnread] = useState(0)
  const [tab, setTab] = useState<InboxTab>('all')
  const [dropdownFilter, setDropdownFilter] = useState<InboxDropdownFilter>('all')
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
  const [openReport, setOpenReport] = useState<LoopReportAttachment | null>(null)

  const activeApiFilter = dropdownFilter !== 'all' ? dropdownFilter : tab

  useEffect(() => {
    const briefPrompt = searchParams.get('briefPrompt')?.trim()
    if (!briefPrompt || briefInitRef.current === briefPrompt) return
    briefInitRef.current = briefPrompt
    const familia = searchParams.get('familia')
    const fam = BRIEF_FAMILY_TEMPLATES[detectBriefFamily(briefPrompt, familia)]
    const title = `Briefing · ${fam.label}`

    api.createInboxThread({ title, kind: 'briefing', initialMessage: briefPrompt })
      .then((created) => {
        const key = `thread:${created.id}`
        setSelectedId(key)
        setActiveBrief({ threadKey: key, prompt: briefPrompt, family: familia })
        setSearchParams({}, { replace: true })
        void api.getInbox({ search: '', filter: 'all' }).then((res) => {
          setItems(res.items)
          setTotalUnread(res.totalUnread)
        })
      })
      .catch(() => {
        setActiveBrief({ threadKey: 'local-brief', prompt: briefPrompt, family: familia })
        setSearchParams({}, { replace: true })
      })
  }, [searchParams, setSearchParams])

  const loadInbox = useCallback(async () => {
    try {
      const res = await api.getInbox({ search, filter: activeApiFilter })
      setItems(res.items)
      setTotalUnread(res.totalUnread)
      setSelectedId((curr) => curr || res.items[0]?.id || '')
    } catch {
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
  }, [activeApiFilter, projects, search])

  useEffect(() => {
    let active = true
    api.getInbox({ search, filter: activeApiFilter }).then((res) => {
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
  }, [activeApiFilter, projects, search])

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

  const initials = currentUser?.avatarInitials || (currentUser?.name ? currentUser.name.slice(0, 2).toUpperCase() : 'VC')

  return (
    <div className="page-split conversation-page">
      <aside className={`section-sidebar${sidebarCollapsed ? ' collapsed' : ''}`} aria-label="Inbox">
        <header>
          <button
            type="button"
            className="ui-icon"
            aria-label={sidebarCollapsed ? 'Mostrar barra lateral' : 'Ocultar barra lateral'}
            onClick={() => setSidebarCollapsed((c) => !c)}
          >
            <PanelLeft size={16} strokeWidth={1.7} />
          </button>
          <h2>Inbox</h2>
          <div className="ui-tools">
            <details className="ui-dropdown">
              <summary className="ui-button" style={{ minHeight: 29, padding: '2px 8px' }} aria-label="Filtrar conversas">
                <SsIcon id="more" />
                <SsIcon id="chevron" />
              </summary>
              <div className="ui-menu">
                {([
                  ['all', 'Todas as conversas'],
                  ['unread', `Não lidas (${totalUnread})`],
                  ['pinned', 'Fixadas'],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={dropdownFilter === key}
                    onClick={(e) => {
                      setDropdownFilter(key)
                      e.currentTarget.closest('details')?.removeAttribute('open')
                    }}
                  >
                    <span>{label}</span>
                    <span aria-hidden="true">{dropdownFilter === key ? '✓' : ''}</span>
                  </button>
                ))}
              </div>
            </details>

            <button
              type="button"
              className="ui-icon"
              aria-label="Buscar conversas"
              onClick={() => setShowSearch((s) => !s)}
            >
              <SsIcon id="search" />
            </button>

            <button
              type="button"
              className="ui-icon primary"
              aria-label="Nova conversa"
              onClick={() => setShowNewModal(true)}
            >
              <SsIcon id="add" />
            </button>
          </div>
        </header>

        <div className="sidebar-body">
          {showSearch && (
            <label className="ui-search">
              <SsIcon id="search" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar na Inbox"
                aria-label="Buscar conversas"
              />
            </label>
          )}

          <div className="ui-bar">
            <div className="ui-tabs" role="group" aria-label="Tipo de conversa">
              {([
                ['all', 'Todas'],
                ['account', 'Conversas'],
                ['projects', 'Projetos'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className="ui-tab"
                  aria-pressed={tab === key}
                  onClick={() => {
                    setDropdownFilter('all')
                    setTab(key)
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <small className="nav-caption">Atendimento</small>
          <button
            type="button"
            className={`side-link${!selectedItem ? ' is-active' : ''}`}
            onClick={() => setShowNewModal(true)}
          >
            <SsIcon id="invite" />
            <span>Equipe da conta</span>
          </button>

          <small className="nav-caption">Hoje</small>
          {loading ? (
            <div style={{ padding: '10px 9px', fontSize: 12, color: '#585a58' }}>Carregando...</div>
          ) : items.length === 0 ? (
            <div style={{ padding: '10px 9px', fontSize: 12, color: '#585a58' }}>Nenhuma conversa encontrada.</div>
          ) : (
            items.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`side-link${selectedItem?.id === item.id ? ' is-active' : ''}`}
                aria-current={selectedItem?.id === item.id ? 'page' : undefined}
                onClick={() => {
                  setSelectedId(item.id)
                  if (activeBrief && activeBrief.threadKey !== item.id) {
                    setActiveBrief(null)
                  }
                }}
              >
                {item.sourceType === 'project' ? (
                  <Folder size={15} strokeWidth={1.7} />
                ) : (
                  <Circle size={13} strokeWidth={1.7} />
                )}
                <span>{item.pinned ? '📌 ' : ''}{item.title}</span>
                {item.unreadCount > 0 && <small>{item.unreadCount}</small>}
              </button>
            ))
          )}
        </div>
      </aside>

      <section className="page-body">
        {(() => {
          const isBriefThread = Boolean(
            (activeBrief && (!selectedItem || activeBrief.threadKey === selectedItem.id || activeBrief.threadKey === 'local-brief'))
            || (selectedItem?.sourceType === 'thread' && selectedItem.title.startsWith('Briefing ·'))
          )
          if (!isBriefThread) return null
          const resolvedKey = selectedItem?.id || activeBrief?.threadKey || 'local-brief'
          const resolvedPrompt =
            (activeBrief && activeBrief.threadKey === resolvedKey ? activeBrief.prompt : null)
            || messages[0]?.text
            || selectedItem?.lastMessageText
            || selectedItem?.title
            || 'Crie um briefing para um pacote de posts sociais.'
          return (
            <BriefAssistantView
              key={resolvedKey}
              threadKey={resolvedKey}
              initialPrompt={resolvedPrompt}
              initialFamily={activeBrief?.threadKey === resolvedKey ? activeBrief.family : null}
              embedded
              onDraftOpenChange={(open) => setSidebarCollapsed(open)}
              onProjectCreated={(projectId) => {
                setActiveBrief(null)
                setSidebarCollapsed(false)
                navigate(`/projetos/${projectId}`)
              }}
            />
          )
        })() || (selectedItem ? (
          <>
            <header className="page-breadcrumb">
              <div>
                {selectedItem.sourceType === 'project' && selectedItem.projectId ? (
                  <button
                    type="button"
                    className="breadcrumb-link"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 500 }}
                    onClick={() => navigate(`/projetos/${selectedItem.projectId}`)}
                    title="Abrir página completa do projeto"
                  >
                    <Folder size={15} strokeWidth={1.8} />
                    <strong>{selectedItem.title}</strong>
                  </button>
                ) : (
                  <>
                    <button type="button" className="breadcrumb-link" onClick={() => setSelectedId('')}>
                      Inbox
                    </button>
                    <span aria-hidden="true">›</span>
                    <strong>{selectedItem.title}</strong>
                  </>
                )}
                {selectedItem.subtitle && <span className="ui-badge">{selectedItem.subtitle}</span>}
              </div>
              <div className="ui-tools">
                {selectedItem.projectRoute && (
                  <button
                    type="button"
                    className="ui-button"
                    onClick={() => navigate(selectedItem.projectRoute!)}
                  >
                    <ExternalLink size={14} /> Abrir projeto
                  </button>
                )}
                {selectedItem.sourceType === 'thread' && (
                  <details className="ui-dropdown">
                    <summary className="ui-icon" aria-label="Ações da conversa">
                      <SsIcon id="more" />
                    </summary>
                    <div className="ui-menu">
                      <button
                        type="button"
                        onClick={(e) => {
                          void handleTogglePin(selectedItem)
                          e.currentTarget.closest('details')?.removeAttribute('open')
                        }}
                      >
                        {selectedItem.pinned ? 'Desafixar conversa' : 'Fixar conversa'}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          void navigator.clipboard?.writeText(window.location.href)
                          notify('Link da conversa copiado.')
                          e.currentTarget.closest('details')?.removeAttribute('open')
                        }}
                      >
                        Copiar link
                      </button>
                    </div>
                  </details>
                )}
              </div>
            </header>

            <div className="conversation">
              <div className="message-list">
                {selectedItem.sourceType === 'thread' && messages.length === 0 && (
                  <article className="message">
                    <div className="initial-badge">AL</div>
                    <div>
                      <strong>Equipe Allyo</strong>
                      <p>{selectedItem.lastMessageText || 'Canal de conversa com sua equipe criativa.'}</p>
                    </div>
                  </article>
                )}

                {selectedItem.sourceType === 'thread'
                  ? messages.map((msg) => {
                      const loopReport = extractLoopReport(msg.attachments)
                      if (loopReport) {
                        return (
                          <LoopReportMessage
                            key={msg.id}
                            report={loopReport}
                            onOpen={() => setOpenReport(loopReport)}
                            onCopySummary={() => {
                              void navigator.clipboard?.writeText(`${loopReport.card.headline}\n\n${loopReport.summaryParagraphs.join('\n')}`)
                              notify('Resumo do relatório copiado.')
                            }}
                          />
                        )
                      }
                      return (
                        <article key={msg.id} className="message">
                          <div className="initial-badge">{msg.mine ? initials : (msg.authorName || 'AL').slice(0, 2).toUpperCase()}</div>
                          <div>
                            <strong>{msg.mine ? 'Você' : `${msg.authorName} · ${msg.authorRole}`}</strong>
                            <p>{msg.text}</p>
                          </div>
                        </article>
                      )
                    })
                  : (
                    <>
                      <article className="message">
                        <div className="initial-badge">AL</div>
                        <div>
                          <strong>Equipe Allyo</strong>
                          <p>{selectedItem.lastMessageText || 'Canal de conversa com sua equipe criativa.'}</p>
                        </div>
                      </article>
                      {projectMessages.map((msg) => (
                        <article key={msg.id} className="message">
                          <div className="initial-badge">{msg.mine ? initials : (msg.person || 'AL').slice(0, 2).toUpperCase()}</div>
                          <div>
                            <strong>{msg.mine ? 'Você' : `${msg.person} · ${msg.role}`}</strong>
                            <p>{msg.text}</p>
                          </div>
                        </article>
                      ))}
                    </>
                  )}
              </div>

              <form className="local-compose" onSubmit={handleSendMessage}>
                <input
                  value={messageDraft}
                  onChange={(e) => setMessageDraft(e.target.value)}
                  placeholder="Escreva uma mensagem..."
                  aria-label="Escreva uma mensagem"
                />
                <button
                  type="submit"
                  className="ui-icon primary"
                  disabled={!messageDraft.trim() || sending}
                  aria-label="Enviar mensagem"
                >
                  <SsIcon id="send" />
                </button>
              </form>
            </div>
          </>
        ) : (
          <div className="ui-empty" style={{ minHeight: '70svh' }}>
            <div className="empty-icon"><SsIcon id="inbox" /></div>
            <h2>Selecione ou inicie uma conversa</h2>
            <p>Todas as conversas de projetos e atendimentos da conta em um só lugar.</p>
            <button type="button" className="ui-button primary" onClick={() => setShowNewModal(true)}>
              <SsIcon id="add" /> Nova conversa
            </button>
          </div>
        ))}
      </section>

      {showNewModal && (
        <div
          className="account-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-inbox-title"
          onMouseDown={(e) => { if (e.target === e.currentTarget) setShowNewModal(false) }}
        >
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
              <button type="button" className="ui-button" onClick={() => setShowNewModal(false)}>Cancelar</button>
              <button type="submit" className="ui-button primary">Criar conversa</button>
            </footer>
          </form>
        </div>
      )}
      {openReport && selectedItem && (
        <LoopReportFullscreen
          report={openReport}
          threadTitle={selectedItem.title}
          onClose={() => setOpenReport(null)}
          onShare={() => {
            void navigator.clipboard?.writeText(window.location.href)
            notify('Link do relatório copiado para compartilhar.')
          }}
          onCreateProject={(conceptTitle, promptText) => {
            setOpenReport(null)
            navigate(`/briefing-ia?prompt=${encodeURIComponent(`${conceptTitle}: ${promptText}`)}`)
          }}
        />
      )}
    </div>
  )
}

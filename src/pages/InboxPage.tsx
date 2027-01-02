import { type FormEvent, Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  Archive,
  ArrowUp,
  BarChart3,
  CheckCircle2,
  Download,
  FileText,
  FileVideo,
  Folder,
  Hand,
  Layers,
  Lightbulb,
  Link2,
  ListFilter,
  Lock,
  Mail,
  MessageCircle,
  Mic,
  MoreHorizontal,
  PanelLeft,
  Pencil,
  Pin,
  Plus,
  RotateCcw,
  Sparkles,
  ThumbsUp,
  Trash2,
  Users,
} from 'lucide-react'
import { useApp } from '../AppContext'
import { LoopReportFullscreen, LoopReportMessage, extractLoopReport } from '../components/LoopReportViewer'
import { ProjectInvite } from '../components/ProjectControls'
import { ProjectClosureCard } from '../components/ProjectClosureFlow'
import { ChannelAvatarStack, type ChannelParticipant } from '../components/ChannelAvatarStack'
import { CreateAssetView } from '../components/CreateAssetView'
import { formatRoleLabel } from '../utils/roleLabels'
import { useSpeechToText } from '../components/briefStudio/useSpeechToText'
import { projectPath } from '../utils/projectSlug'
import { SsIcon } from '../components/SupersideIcons'
import { BRIEF_FAMILY_TEMPLATES, detectBriefFamily } from '../config/briefTemplates'
import { BriefAssistantView } from './BriefAssistantPage'
import { BRIEF_CAROUSEL_SERVICES } from './HomePage'
import { api, type InboxConversationItem, type InboxThreadMessage, type LoopReportAttachment, type ProjectFileSummary } from '../services/api'
import { socket } from '../services/socket'

type InboxTab = 'all' | 'account' | 'projects'
type InboxDropdownFilter = 'all' | 'unread' | 'pinned'

export function InboxPage() {
  const { notify, projects, currentUser, members, allyoTeam } = useApp()
  const navigate = useNavigate()
  const { threadId } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try { return window.localStorage.getItem('allyo-sidebar-collapsed:inbox') === '1' } catch { return false }
  })
  useEffect(() => {
    try { window.localStorage.setItem('allyo-sidebar-collapsed:inbox', sidebarCollapsed ? '1' : '0') } catch {}
  }, [sidebarCollapsed])
  const [activeBrief, setActiveBrief] = useState<{ threadKey: string; prompt: string; family?: string | null; serviceName?: string | null } | null>(null)
  const briefInitRef = useRef<string>('')
  const [inboxMode, setInboxMode] = useState<'conversation' | 'new' | 'account_team' | 'create_asset'>('conversation')
  const [createAssetPrompt, setCreateAssetPrompt] = useState('')
  const [newConvPrompt, setNewConvPrompt] = useState('')
  const [newConvPanel, setNewConvPanel] = useState<'add' | 'sources' | 'create' | 'brief' | 'analyze' | null>(null)
  const [briefPage, setBriefPage] = useState(0)
  const [showFinishedProjects, setShowFinishedProjects] = useState(true)
  const [needsInputOnly, setNeedsInputOnly] = useState(false)
  const [hoveredMemberId, setHoveredMemberId] = useState<string | null>(null)
  const [accountTeamDraft, setAccountTeamDraft] = useState('')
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
  const [projectDesigns, setProjectDesigns] = useState<Array<{ id: number; title: string; format: string; version: string; approved: boolean; fileUrl?: string | null; updatedAt?: string }>>([])
  const [projectResources, setProjectResources] = useState<ProjectFileSummary[]>([])
  const [outputsOpen, setOutputsOpen] = useState(false)
  const [inviteProjectOpen, setInviteProjectOpen] = useState(false)
  const [approvingDesignId, setApprovingDesignId] = useState<number | null>(null)
  const [messageDraft, setMessageDraft] = useState('')
  const speechBaseNewConvRef = useRef('')
  const speechBaseChatRef = useRef('')
  const { isListening: isNewConvListening, toggleListening: toggleNewConvMic } = useSpeechToText({
    onTranscript: (text) => {
      const base = speechBaseNewConvRef.current
      setNewConvPrompt(base ? `${base} ${text}` : text)
    },
    onError: (msg) => notify(msg),
  })
  const { isListening: isChatListening, toggleListening: toggleChatMic } = useSpeechToText({
    onTranscript: (text) => {
      const base = speechBaseChatRef.current
      setMessageDraft(base ? `${base} ${text}` : text)
    },
    onError: (msg) => notify(msg),
  })
  const [sending, setSending] = useState(false)
  const [showNewModal, setShowNewModal] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newInitialMessage, setNewInitialMessage] = useState('')
  const [openReport, setOpenReport] = useState<LoopReportAttachment | null>(null)

  const activeApiFilter = dropdownFilter !== 'all' ? dropdownFilter : tab

  useEffect(() => {
    if (searchParams.get('mode') === 'create-asset') {
      const assetPrompt = searchParams.get('assetPrompt')?.trim() || ''
      setActiveBrief(null)
      setCreateAssetPrompt(assetPrompt)
      setInboxMode('create_asset')
      setSearchParams({}, { replace: true })
      return
    }
    if (searchParams.get('new') === '1') {
      setActiveBrief(null)
      setInboxMode('new')
      setNewConvPanel(null)
      setSearchParams({}, { replace: true })
      return
    }
    const threadParam = searchParams.get('thread')?.trim()
    if (threadParam) {
      const normalizedKey = threadParam.startsWith('thread:') || threadParam.startsWith('project:')
        ? threadParam
        : `thread:${threadParam}`
      setActiveBrief(null)
      setInboxMode('conversation')
      setSelectedId(normalizedKey)
      setSearchParams({}, { replace: true })
      return
    }
    const briefPrompt = searchParams.get('briefPrompt')?.trim()
    if (!briefPrompt || briefInitRef.current === briefPrompt) return
    if (/^\[Criar ativo\]/i.test(briefPrompt)) {
      briefInitRef.current = briefPrompt
      setActiveBrief(null)
      setCreateAssetPrompt(briefPrompt.replace(/^\[Criar ativo\]\s*/i, '').trim())
      setInboxMode('create_asset')
      setSearchParams({}, { replace: true })
      return
    }
    briefInitRef.current = briefPrompt
    const familia = searchParams.get('familia')
    const servicoNome = searchParams.get('servicoNome')?.trim()
    const fam = BRIEF_FAMILY_TEMPLATES[detectBriefFamily(briefPrompt, familia)]
    const title = servicoNome ? `Briefing · ${servicoNome}` : `Briefing · ${fam.label}`

    setInboxMode('conversation')
    api.createInboxThread({ title, kind: 'briefing', initialMessage: briefPrompt })
      .then((created) => {
        const key = `thread:${created.id}`
        setSelectedId(key)
        setActiveBrief({ threadKey: key, prompt: briefPrompt, family: familia, serviceName: servicoNome || null })
        setSearchParams({}, { replace: true })
        void api.getInbox({ search: '', filter: 'all' }).then((res) => {
          setItems(res.items)
          setTotalUnread(res.totalUnread)
        })
      })
      .catch(() => {
        setActiveBrief({ threadKey: 'local-brief', prompt: briefPrompt, family: familia, serviceName: servicoNome || null })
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
        projectRoute: projectPath(p.id, 'mensagens'),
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
        projectRoute: projectPath(p.id, 'mensagens'),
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
        setProjectDesigns([])
        setProjectResources([])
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
      api.getProject(selectedItem.projectId).then((proj) => {
        if (!active) return
        const rawDesigns = (proj as unknown as { designs?: Array<{ id: number; title: string; format: string; version?: string; approved?: boolean; fileUrl?: string | null; updatedAt?: string }> })?.designs || []
        setProjectDesigns(rawDesigns.map((d) => ({
          id: d.id,
          title: d.title,
          format: d.format || 'PNG',
          version: d.version || 'Versão 1',
          approved: Boolean(d.approved),
          fileUrl: d.fileUrl || null,
          updatedAt: d.updatedAt,
        })))
      }).catch(() => {
        if (active) setProjectDesigns([])
      })
      api.getProjectFiles(selectedItem.projectId).then((files) => {
        if (!active) return
        setProjectResources(files.filter((f) => f.category !== 'design'))
      }).catch(() => {
        if (active) setProjectResources([])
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

  const [hoveredRowTooltip, setHoveredRowTooltip] = useState<{ title: string; top: number; left: number } | null>(null)
  const [rowMenu, setRowMenu] = useState<{ item: InboxConversationItem; top: number; left: number } | null>(null)
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameDraft, setRenameDraft] = useState('')
  const rowMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!rowMenu) return
    const handleOutside = (event: MouseEvent) => {
      if (rowMenuRef.current && !rowMenuRef.current.contains(event.target as Node)) {
        setRowMenu(null)
      }
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setRowMenu(null)
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleKey)
    }
  }, [rowMenu])

  const handleTogglePin = async (item: InboxConversationItem) => {
    if (item.sourceType !== 'thread' || !item.threadId) return
    setRowMenu(null)
    try {
      const updated = await api.updateInboxThread(item.threadId, { pinned: !item.pinned })
      setItems((curr) => curr.map((c) => c.id === item.id ? { ...c, pinned: updated.pinned } : c))
      notify(updated.pinned ? 'Conversa fixada.' : 'Conversa desafixada.')
    } catch {
      notify('Não foi possível atualizar a fixação.')
    }
  }

  const handleStartRename = (item: InboxConversationItem) => {
    setRowMenu(null)
    setHoveredRowTooltip(null)
    setRenamingId(item.id)
    setRenameDraft(item.title)
  }

  const handleConfirmRename = async (item: InboxConversationItem) => {
    const nextTitle = renameDraft.trim()
    setRenamingId(null)
    if (!nextTitle || nextTitle === item.title || item.sourceType !== 'thread' || !item.threadId) return
    try {
      const updated = await api.updateInboxThread(item.threadId, { title: nextTitle })
      setItems((curr) => curr.map((c) => c.id === item.id ? { ...c, title: updated.title } : c))
      notify('Conversa renomeada.')
    } catch {
      notify('Não foi possível renomear a conversa.')
    }
  }

  const handleDeleteThread = async (item: InboxConversationItem) => {
    if (item.sourceType !== 'thread' || !item.threadId) return
    setRowMenu(null)
    setHoveredRowTooltip(null)
    if (!window.confirm(`Excluir a conversa "${item.title}"?`)) return
    try {
      await api.deleteInboxThread(item.threadId)
      setItems((curr) => curr.filter((c) => c.id !== item.id))
      if (selectedId === item.id) {
        setSelectedId('')
        setInboxMode('new')
      }
      notify('Conversa excluída.')
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Não foi possível excluir a conversa.')
    }
  }

  const initials = currentUser?.avatarInitials || (currentUser?.name ? currentUser.name.slice(0, 2).toUpperCase() : 'VC')

  const accountTeamParticipants = useMemo(() => {
    const list: Array<{ id: string; name: string; role: string; initials: string; avatarUrl?: string | null; color: string; isYou?: boolean }> = []
    const seen = new Set<string>()
    if (currentUser) {
      seen.add(currentUser.id)
      list.push({
        id: currentUser.id,
        name: currentUser.name,
        role: currentUser.jobTitle || 'Cliente',
        initials: currentUser.avatarInitials || initials,
        avatarUrl: currentUser.avatarUrl,
        color: currentUser.avatarColor || '#fce8e6',
        isYou: true,
      })
    }
    for (const m of members) {
      if (seen.has(m.id)) continue
      seen.add(m.id)
      list.push({
        id: m.id,
        name: m.name,
        role: m.jobTitle || 'Equipe do cliente',
        initials: m.avatarInitials || m.name.slice(0, 2).toUpperCase(),
        avatarUrl: m.avatarUrl,
        color: m.avatarColor || '#e4e0ec',
      })
    }
    for (const a of allyoTeam) {
      if (seen.has(a.id)) continue
      seen.add(a.id)
      list.push({
        id: a.id,
        name: a.name,
        role: a.jobTitle || 'Equipe Allyo',
        initials: a.avatarInitials || a.name.slice(0, 2).toUpperCase(),
        avatarUrl: a.avatarUrl,
        color: a.avatarColor || '#d7ff70',
      })
    }
    if (list.length === 1) {
      list.push(
        { id: 'allyo-pm', name: 'Gestor de Conta Allyo', role: 'Gerente de projetos', initials: 'GA', color: '#cfe8df' },
        { id: 'allyo-cl', name: 'Líder Criativo Allyo', role: 'Líder criativo', initials: 'LC', color: '#d7ff70' }
      )
    }
    return list.slice(0, 6)
  }, [currentUser, members, allyoTeam, initials])

  const localTimeLabel = useMemo(
    () => new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(new Date()),
    []
  )

  const isAccountTeamThread = useCallback(
    (item: InboxConversationItem) =>
      item.sourceType === 'thread' &&
      ['equipe allyo', 'equipe da conta'].includes(item.title.trim().toLowerCase()),
    []
  )

  const accountTeamThread = useMemo(() => {
    const matches = items.filter(isAccountTeamThread)
    if (matches.length === 0) return null
    return (
      matches.find((i) => i.title.trim().toLowerCase() === 'equipe allyo') ||
      matches[0]
    )
  }, [items, isAccountTeamThread])

  const isItemNeedsInput = useCallback(
    (item: InboxConversationItem) => item.sourceType === 'project' && item.status === 'Em revisão',
    []
  )

  const needsInputItems = useMemo(
    () => items.filter((item) => isItemNeedsInput(item)),
    [items, isItemNeedsInput]
  )

  const visibleSidebarItems = useMemo(() => {
    return items.filter((item) => {
      if (isAccountTeamThread(item)) return false
      if (!showFinishedProjects && item.sourceType === 'project' && item.status === 'Concluído') return false
      if (needsInputOnly && !isItemNeedsInput(item)) return false
      return true
    })
  }, [items, showFinishedProjects, needsInputOnly, isItemNeedsInput, isAccountTeamThread])

  const needsInputSidebarItems = useMemo(
    () => visibleSidebarItems.filter((item) => isItemNeedsInput(item)),
    [visibleSidebarItems, isItemNeedsInput]
  )

  const regularSidebarItems = useMemo(
    () => visibleSidebarItems.filter((item) => !isItemNeedsInput(item)),
    [visibleSidebarItems, isItemNeedsInput]
  )

  const todaySidebarItems = useMemo(() => {
    const startOfToday = new Date()
    startOfToday.setHours(0, 0, 0, 0)
    return regularSidebarItems.filter((item) => {
      if (!item.lastMessageAt) return true
      return new Date(item.lastMessageAt).getTime() >= startOfToday.getTime()
    })
  }, [regularSidebarItems])

  const earlierSidebarItems = useMemo(() => {
    const startOfToday = new Date()
    startOfToday.setHours(0, 0, 0, 0)
    return regularSidebarItems.filter((item) => {
      if (!item.lastMessageAt) return false
      return new Date(item.lastMessageAt).getTime() < startOfToday.getTime()
    })
  }, [regularSidebarItems])

  const renderCollapsedInboxControls = () =>
    sidebarCollapsed ? (
      <span className="ss-sidebar-reopen">
        <button
          type="button"
          className="ui-icon"
          aria-label="Mostrar barra lateral"
          title="Mostrar barra lateral"
          onClick={() => setSidebarCollapsed(false)}
        >
          <PanelLeft size={16} strokeWidth={1.7} />
        </button>
        <button
          type="button"
          className="ss-inbox-fab-plus"
          aria-label="Nova conversa"
          title="Nova conversa"
          onClick={() => {
            setActiveBrief(null)
            setInboxMode('new')
          }}
        >
          <Plus size={15} strokeWidth={2} />
        </button>
      </span>
    ) : null

  const handleApproveInlineDesign = async (designId: number) => {
    setApprovingDesignId(designId)
    try {
      await api.setDesignApproval(designId, true)
      setProjectDesigns((curr) => curr.map((d) => (d.id === designId ? { ...d, approved: true } : d)))
      notify('Entrega marcada como aprovada!')
      void loadInbox()
    } catch {
      notify('Não foi possível aprovar agora.')
    } finally {
      setApprovingDesignId(null)
    }
  }

  const handleRequestInlineChanges = (designTitle: string) => {
    setMessageDraft(`Ajustes solicitados em "${designTitle}": `)
    notify(`Escreva os ajustes desejados para "${designTitle}" no campo abaixo.`)
  }

  const startBriefFromNewConversation = (promptText: string, family?: string, serviceName?: string) => {
    const clean = promptText.trim()
    if (!clean) return
    setNewConvPrompt('')
    setNewConvPanel(null)
    setInboxMode('conversation')
    const qs = new URLSearchParams({ briefPrompt: clean })
    if (family) qs.set('familia', family)
    if (serviceName) qs.set('servicoNome', serviceName)
    setSearchParams(qs, { replace: true })
  }

  const handleSendAccountTeamMessage = async (event: FormEvent) => {
    event.preventDefault()
    if (!accountTeamDraft.trim() || sending) return
    const text = accountTeamDraft.trim()
    setSending(true)
    try {
      if (accountTeamThread?.threadId) {
        const created = await api.sendInboxThreadMessage(accountTeamThread.threadId, { text })
        setMessages((curr) => curr.some((m) => m.id === created.id) ? curr : [...curr, created])
        setSelectedId(accountTeamThread.id)
        setInboxMode('conversation')
      } else {
        const thread = await api.createInboxThread({ title: 'Equipe da conta', kind: 'account', initialMessage: text })
        setSelectedId(`thread:${thread.id}`)
        setInboxMode('conversation')
        await loadInbox()
      }
      setAccountTeamDraft('')
    } catch {
      notify('Não foi possível enviar a mensagem para a equipe da conta.')
    } finally {
      setSending(false)
    }
  }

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
              <summary className="ui-icon" aria-label="Filtrar conversas" title="Filtrar conversas">
                <ListFilter size={15} strokeWidth={1.8} />
              </summary>
              <div className="ui-menu inbox-filter-menu">
                <button
                  type="button"
                  aria-pressed={dropdownFilter === 'unread'}
                  onClick={() => setDropdownFilter((curr) => (curr === 'unread' ? 'all' : 'unread'))}
                >
                  <span className="inbox-filter-item">
                    <span className={`inbox-check${dropdownFilter === 'unread' ? ' is-checked' : ''}`} />
                    <Mail size={14} strokeWidth={1.7} />
                    Não lidas
                  </span>
                  <small>{totalUnread}</small>
                </button>
                <button
                  type="button"
                  aria-pressed={needsInputOnly}
                  onClick={() => setNeedsInputOnly((v) => !v)}
                >
                  <span className="inbox-filter-item">
                    <span className={`inbox-check${needsInputOnly ? ' is-checked' : ''}`} />
                    <Hand size={14} strokeWidth={1.7} />
                    Precisa de retorno
                  </span>
                  <small>{needsInputItems.length}</small>
                </button>
                <div className="inbox-filter-divider" />
                <button
                  type="button"
                  aria-pressed={showFinishedProjects}
                  onClick={() => setShowFinishedProjects((v) => !v)}
                >
                  <span className="inbox-filter-item">
                    <Archive size={14} strokeWidth={1.7} />
                    Mostrar projetos concluídos
                  </span>
                  <small>{showFinishedProjects ? '✓' : ''}</small>
                </button>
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
              title="Nova conversa"
              onClick={() => {
                setActiveBrief(null)
                setInboxMode('new')
                setSidebarCollapsed(false)
              }}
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
                  {(key === 'all' || key === 'projects') && needsInputItems.length > 0 && (
                    <span className="inbox-needs-dot" aria-label="Aguardando aprovação" />
                  )}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            className={`side-link${(inboxMode === 'account_team' || (inboxMode === 'conversation' && selectedItem && isAccountTeamThread(selectedItem))) ? ' is-active' : ''}`}
            onClick={() => {
              setActiveBrief(null)
              if (accountTeamThread) {
                setSelectedId(accountTeamThread.id)
                setInboxMode('conversation')
              } else {
                setInboxMode('account_team')
              }
            }}
          >
            <Users size={15} strokeWidth={1.7} />
            <span>Equipe da conta</span>
            {accountTeamThread && accountTeamThread.unreadCount > 0 && (
              <small>{accountTeamThread.unreadCount}</small>
            )}
          </button>

          {needsInputSidebarItems.length > 0 && (
            <>
              <small className="nav-caption">Precisa de retorno</small>
              {needsInputSidebarItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`side-link${inboxMode === 'conversation' && selectedItem?.id === item.id ? ' is-active' : ''}`}
                  aria-current={inboxMode === 'conversation' && selectedItem?.id === item.id ? 'page' : undefined}
                  onClick={() => {
                    setInboxMode('conversation')
                    setSelectedId(item.id)
                    if (activeBrief && activeBrief.threadKey !== item.id) {
                      setActiveBrief(null)
                    }
                  }}
                >
                  <Folder size={15} strokeWidth={1.7} />
                  <span>{item.pinned ? '📌 ' : ''}{item.title}</span>
                  <span className="inbox-needs-dot" style={{ marginLeft: 'auto' }} title="Aguardando aprovação" />
                </button>
              ))}
            </>
          )}

          {loading ? (
            <div style={{ padding: '10px 9px', fontSize: 12, color: '#585a58' }}>Carregando...</div>
          ) : regularSidebarItems.length === 0 && needsInputSidebarItems.length === 0 ? (
            <div style={{ padding: '10px 9px', fontSize: 12, color: '#585a58' }}>Nenhuma conversa encontrada.</div>
          ) : (
            <>
              {todaySidebarItems.length > 0 && (
                <>
                  <small className="nav-caption">Hoje</small>
                  {todaySidebarItems.map((item) => {
                    const isActive = inboxMode === 'conversation' && selectedItem?.id === item.id
                    const isMenuOpen = rowMenu?.item.id === item.id
                    const isRenaming = renamingId === item.id
                    return (
                      <div
                        key={item.id}
                        role="button"
                        tabIndex={0}
                        className={`side-link ss-inbox-row${isActive ? ' is-active' : ''}${isMenuOpen ? ' is-menu-open' : ''}`}
                        aria-current={isActive ? 'page' : undefined}
                        onMouseEnter={(e) => {
                          if (isRenaming) return
                          const rect = e.currentTarget.getBoundingClientRect()
                          setHoveredRowTooltip({ title: item.title, top: rect.top + rect.height / 2, left: rect.right + 10 })
                        }}
                        onMouseLeave={() => setHoveredRowTooltip(null)}
                        onClick={() => {
                          if (isRenaming) return
                          setInboxMode('conversation')
                          setSelectedId(item.id)
                          if (activeBrief && activeBrief.threadKey !== item.id) setActiveBrief(null)
                        }}
                        onKeyDown={(e) => {
                          if (isRenaming) return
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            setInboxMode('conversation')
                            setSelectedId(item.id)
                          }
                        }}
                      >
                        {item.sourceType === 'project' ? (
                          <Folder size={15} strokeWidth={1.7} />
                        ) : (
                          <MessageCircle size={14} strokeWidth={1.7} />
                        )}
                        {isRenaming ? (
                          <input
                            className="ss-inbox-rename-input"
                            value={renameDraft}
                            autoFocus
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            onBlur={() => void handleConfirmRename(item)}
                            onKeyDown={(e) => {
                              e.stopPropagation()
                              if (e.key === 'Enter') void handleConfirmRename(item)
                              if (e.key === 'Escape') setRenamingId(null)
                            }}
                          />
                        ) : (
                          <span>{item.title}</span>
                        )}
                        {!isRenaming && item.pinned && !isMenuOpen && (
                          <Pin size={11} strokeWidth={1.8} className="ss-inbox-pinned-dot" aria-label="Fixada" />
                        )}
                        {!isRenaming && item.unreadCount > 0 && <small>{item.unreadCount}</small>}
                        {!isRenaming && item.sourceType === 'thread' && (
                          <button
                            type="button"
                            className={`ss-inbox-more${isMenuOpen ? ' is-open' : ''}`}
                            aria-label="Opções da conversa"
                            aria-expanded={isMenuOpen}
                            onClick={(e) => {
                              e.stopPropagation()
                              if (isMenuOpen) {
                                setRowMenu(null)
                                return
                              }
                              const rect = e.currentTarget.getBoundingClientRect()
                              setRowMenu({ item, top: rect.bottom + 6, left: Math.max(12, rect.right - 148) })
                            }}
                          >
                            <MoreHorizontal size={14} strokeWidth={1.9} />
                          </button>
                        )}
                      </div>
                    )
                  })}
                </>
              )}
              {earlierSidebarItems.length > 0 && (
                <>
                  <small className="nav-caption">Anteriores</small>
                  {earlierSidebarItems.map((item) => {
                    const isActive = inboxMode === 'conversation' && selectedItem?.id === item.id
                    const isMenuOpen = rowMenu?.item.id === item.id
                    const isRenaming = renamingId === item.id
                    return (
                      <div
                        key={item.id}
                        role="button"
                        tabIndex={0}
                        className={`side-link ss-inbox-row${isActive ? ' is-active' : ''}${isMenuOpen ? ' is-menu-open' : ''}`}
                        aria-current={isActive ? 'page' : undefined}
                        onMouseEnter={(e) => {
                          if (isRenaming) return
                          const rect = e.currentTarget.getBoundingClientRect()
                          setHoveredRowTooltip({ title: item.title, top: rect.top + rect.height / 2, left: rect.right + 10 })
                        }}
                        onMouseLeave={() => setHoveredRowTooltip(null)}
                        onClick={() => {
                          if (isRenaming) return
                          setInboxMode('conversation')
                          setSelectedId(item.id)
                          if (activeBrief && activeBrief.threadKey !== item.id) setActiveBrief(null)
                        }}
                        onKeyDown={(e) => {
                          if (isRenaming) return
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            setInboxMode('conversation')
                            setSelectedId(item.id)
                          }
                        }}
                      >
                        {item.sourceType === 'project' ? (
                          <Folder size={15} strokeWidth={1.7} />
                        ) : (
                          <MessageCircle size={14} strokeWidth={1.7} />
                        )}
                        {isRenaming ? (
                          <input
                            className="ss-inbox-rename-input"
                            value={renameDraft}
                            autoFocus
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            onBlur={() => void handleConfirmRename(item)}
                            onKeyDown={(e) => {
                              e.stopPropagation()
                              if (e.key === 'Enter') void handleConfirmRename(item)
                              if (e.key === 'Escape') setRenamingId(null)
                            }}
                          />
                        ) : (
                          <span>{item.title}</span>
                        )}
                        {!isRenaming && item.pinned && !isMenuOpen && (
                          <Pin size={11} strokeWidth={1.8} className="ss-inbox-pinned-dot" aria-label="Fixada" />
                        )}
                        {!isRenaming && item.unreadCount > 0 && <small>{item.unreadCount}</small>}
                        {!isRenaming && item.sourceType === 'thread' && (
                          <button
                            type="button"
                            className={`ss-inbox-more${isMenuOpen ? ' is-open' : ''}`}
                            aria-label="Opções da conversa"
                            aria-expanded={isMenuOpen}
                            onClick={(e) => {
                              e.stopPropagation()
                              if (isMenuOpen) {
                                setRowMenu(null)
                                return
                              }
                              const rect = e.currentTarget.getBoundingClientRect()
                              setRowMenu({ item, top: rect.bottom + 6, left: Math.max(12, rect.right - 148) })
                            }}
                          >
                            <MoreHorizontal size={14} strokeWidth={1.9} />
                          </button>
                        )}
                      </div>
                    )
                  })}
                </>
              )}
            </>
          )}
        </div>
      </aside>

      {hoveredRowTooltip && !rowMenu && typeof document !== 'undefined' && createPortal(
        <div
          className="ss-inbox-tooltip"
          role="tooltip"
          style={{ top: hoveredRowTooltip.top, left: hoveredRowTooltip.left }}
        >
          {hoveredRowTooltip.title}
        </div>,
        document.body
      )}

      {rowMenu && typeof document !== 'undefined' && createPortal(
        <div
          ref={rowMenuRef}
          className="ss-inbox-row-menu"
          role="menu"
          style={{ top: rowMenu.top, left: rowMenu.left }}
        >
          <button type="button" role="menuitem" onClick={() => void handleTogglePin(rowMenu.item)}>
            <Pin size={14} strokeWidth={1.7} />
            <span>{rowMenu.item.pinned ? 'Desafixar' : 'Fixar'}</span>
          </button>
          <button type="button" role="menuitem" onClick={() => handleStartRename(rowMenu.item)}>
            <Pencil size={14} strokeWidth={1.7} />
            <span>Renomear</span>
          </button>
          <span className="ss-inbox-row-menu__divider" />
          <button type="button" role="menuitem" className="is-danger" onClick={() => void handleDeleteThread(rowMenu.item)}>
            <Trash2 size={14} strokeWidth={1.7} />
            <span>Excluir</span>
          </button>
        </div>,
        document.body
      )}

      <section className="page-body">
        {inboxMode === 'create_asset' ? (
          <CreateAssetView
            key={createAssetPrompt || 'create-asset'}
            initialPrompt={createAssetPrompt}
            renderLeadingControls={renderCollapsedInboxControls}
            onStartBriefFromAsset={(promptText) => startBriefFromNewConversation(promptText)}
          />
        ) : inboxMode === 'new' ? (
          <div className="inbox-new-shell">
            <header className="page-breadcrumb" style={{ margin: 0 }}>
              <div style={{ display: 'inline-flex', alignItems: 'center' }}>
                {renderCollapsedInboxControls()}
                <strong>Nova conversa</strong>
              </div>
            </header>
            <div className="inbox-new-center">
              <h1>Como podemos ajudar?</h1>
              <div className="composer-group" style={{ width: 'min(100%, 580px)' }}>
                <form
                  className="inbox-new-pill"
                  style={{ width: '100%' }}
                  onSubmit={(e) => {
                    e.preventDefault()
                    startBriefFromNewConversation(newConvPrompt)
                  }}
                >
                  <button
                    type="button"
                    className="composer-icon"
                    aria-expanded={newConvPanel === 'add'}
                    aria-label="Adicionar opções"
                    onClick={() => setNewConvPanel((curr) => (curr === 'add' ? null : 'add'))}
                  >
                    <Plus size={15} />
                  </button>
                  <input
                    value={newConvPrompt}
                    onChange={(e) => setNewConvPrompt(e.target.value)}
                    placeholder="Como podemos ajudar?"
                    autoFocus
                  />
                  <button
                    type="button"
                    className="sources"
                    aria-expanded={newConvPanel === 'sources'}
                    onClick={() => setNewConvPanel((curr) => (curr === 'sources' ? null : 'sources'))}
                  >
                    Adicionar fontes <SsIcon id="chevron" />
                  </button>
                  <button
                    type="button"
                    className={`composer-icon voice${isNewConvListening ? ' is-listening' : ''}`}
                    aria-label={isNewConvListening ? 'Parar gravação' : 'Falar por voz'}
                    title={isNewConvListening ? 'Parar gravação' : 'Falar por voz'}
                    onClick={() => {
                      if (!isNewConvListening) speechBaseNewConvRef.current = newConvPrompt.trim()
                      toggleNewConvMic()
                    }}
                  >
                    <Mic size={15} />
                  </button>
                  <button type="submit" className="brief-ai-send" disabled={!newConvPrompt.trim()} aria-label="Enviar">
                    <ArrowUp size={15} />
                  </button>
                </form>

                {newConvPanel === 'add' && (
                  <section className="floating-panel composer-panel add-panel" role="dialog" aria-label="Adicionar">
                    <div className="panel-list">
                      <button type="button" onClick={() => { setNewConvPrompt((c) => `${c} [Referência do Brand Kit] `.trimStart()); setNewConvPanel(null) }}>
                        <SsIcon id="brain" /><span>Usar Brand Kit da marca</span>
                      </button>
                      <button type="button" onClick={() => { setNewConvPanel('brief') }}>
                        <SsIcon id="brief" /><span>Iniciar briefing guiado</span>
                      </button>
                      <button type="button" onClick={() => navigate('/library')}>
                        <SsIcon id="library" /><span>Selecionar arquivo da Biblioteca</span>
                      </button>
                    </div>
                  </section>
                )}

                {newConvPanel === 'sources' && (
                  <section className="floating-panel composer-panel sources-panel" role="dialog" aria-label="Fontes">
                    <header>
                      <strong>Fontes conectadas</strong>
                      <button type="button" className="outline-pill" onClick={() => navigate('/conta?tab=fontes')}>Gerenciar</button>
                    </header>
                    <div className="sources-body">
                      <p>Conecte Meta Ads, Google Ads ou Google Analytics para enriquecer briefings e análises com dados reais.</p>
                      <button type="button" className="outline-pill" onClick={() => navigate('/conta?tab=fontes')}>
                        Conectar fonte de dados
                      </button>
                    </div>
                  </section>
                )}
              </div>

              <div className="quick-start-area" style={{ width: 'min(100%, 580px)', marginTop: 6 }}>
                <div className="quick-starts inbox-new-chips" style={{ justifyContent: 'center' }}>
                  <button type="button" aria-expanded={newConvPanel === 'create'} onClick={() => setNewConvPanel((c) => (c === 'create' ? null : 'create'))}>
                    <Sparkles size={14} /> Criar
                  </button>
                  <button type="button" aria-expanded={newConvPanel === 'brief'} onClick={() => setNewConvPanel((c) => (c === 'brief' ? null : 'brief'))}>
                    <FileText size={14} /> Briefing
                  </button>
                  <button type="button" aria-expanded={newConvPanel === 'analyze'} onClick={() => setNewConvPanel((c) => (c === 'analyze' ? null : 'analyze'))}>
                    <BarChart3 size={14} /> Analisar
                  </button>
                </div>

                {newConvPanel === 'create' && (
                  <section className="floating-panel quick-panel" role="dialog" aria-label="Criar">
                    <div className="panel-header">
                      <h2>Criar</h2>
                      <button type="button" className="ui-icon" aria-label="Fechar" onClick={() => setNewConvPanel(null)}>×</button>
                    </div>
                    <div className="panel-list create-list">
                      <button type="button" onClick={() => startBriefFromNewConversation('Criar um pacote de 6 posts sociais para Instagram', 'social')}>
                        <span className="suggestion-icon image-tint"><Sparkles size={15} /></span>
                        <span><strong>Pacote de posts sociais</strong><small>6 peças estáticas ou carrosséis alinhados ao Brand Kit</small></span>
                      </button>
                      <button type="button" onClick={() => startBriefFromNewConversation('Criar um vídeo curto ou motion de 30s para campanha', 'video')}>
                        <span className="suggestion-icon image-tint"><Sparkles size={15} /></span>
                        <span><strong>Vídeo ou Motion para anúncio</strong><small>Reels/TikTok 9:16 com gancho nos 3 primeiros segundos</small></span>
                      </button>
                      <button type="button" onClick={() => startBriefFromNewConversation('Criar uma landing page de alta conversão', 'web')}>
                        <span className="suggestion-icon report-tint"><FileText size={15} /></span>
                        <span><strong>Landing page de campanha</strong><small>Layout responsivo completo desktop + mobile</small></span>
                      </button>
                    </div>
                  </section>
                )}

                {newConvPanel === 'brief' && (() => {
                  const perPage = 4
                  const totalPages = Math.max(1, Math.ceil(BRIEF_CAROUSEL_SERVICES.length / perPage))
                  const safePage = Math.min(briefPage, totalPages - 1)
                  const visibleServices = BRIEF_CAROUSEL_SERVICES.slice(safePage * perPage, safePage * perPage + perPage)
                  return (
                    <section id="brief-panel" className="floating-panel quick-panel" role="dialog" aria-label="Briefing">
                      <header className="panel-header">
                        <h2><SsIcon id="brief" /> Briefing</h2>
                        <div className="brief-controls">
                          <span className="brief-pages" aria-live="polite">
                            {Array.from({ length: totalPages }, (_, idx) => (
                              <span key={idx} className={idx === safePage ? 'page-current' : undefined} aria-hidden="true" />
                            ))}
                          </span>
                          <button type="button" className="panel-icon" disabled={safePage === 0} aria-label="Serviços anteriores" onClick={() => setBriefPage((p) => Math.max(0, p - 1))}>‹</button>
                          <button type="button" className="panel-icon" disabled={safePage >= totalPages - 1} aria-label="Próximos serviços" onClick={() => setBriefPage((p) => Math.min(totalPages - 1, p + 1))}>›</button>
                          <button type="button" className="panel-icon" aria-label="Fechar Briefing" onClick={() => setNewConvPanel(null)}>×</button>
                        </div>
                      </header>
                      <div className="brief-services">
                        {visibleServices.map((srv) => (
                          <button
                            key={srv.slug}
                            type="button"
                            className="brief-service"
                            onClick={() => startBriefFromNewConversation(`Crie um briefing para ${srv.title}.`, undefined, srv.title)}
                          >
                            <span className="brief-thumb" style={{ backgroundColor: srv.color }}>
                              <img src={`/superside-assets/${srv.slug}.webp`} alt="" />
                            </span>
                            <span className="brief-label">{srv.title}</span>
                          </button>
                        ))}
                      </div>
                    </section>
                  )
                })()}

                {newConvPanel === 'analyze' && (
                  <section className="floating-panel quick-panel" role="dialog" aria-label="Analisar">
                    <div className="panel-header">
                      <h2>Analisar</h2>
                      <button type="button" className="ui-icon" aria-label="Fechar" onClick={() => setNewConvPanel(null)}>×</button>
                    </div>
                    <div className="panel-list analyze-list">
                      <button type="button" onClick={() => navigate('/loops')}>
                        <span className="suggestion-icon report-tint"><BarChart3 size={15} /></span>
                        <span><strong>Relatório de mercado e concorrentes</strong><small>Analise anúncios e tendências pelo site da marca em Loops</small></span>
                      </button>
                      <button type="button" onClick={() => navigate('/performance')}>
                        <span className="suggestion-icon report-tint"><BarChart3 size={15} /></span>
                        <span><strong>Performance criativa</strong><small>Veja métricas de entregas e campanhas conectadas</small></span>
                      </button>
                    </div>
                  </section>
                )}
              </div>
            </div>
          </div>
        ) : inboxMode === 'account_team' ? (
          <div className="inbox-team-shell">
            <header className="page-breadcrumb" style={{ margin: 0 }}>
              <div style={{ display: 'inline-flex', alignItems: 'center' }}>
                {renderCollapsedInboxControls()}
                <strong>Equipe da conta</strong>
              </div>
              <div className="inbox-avatar-stack" onMouseLeave={() => setHoveredMemberId(null)}>
                {accountTeamParticipants.map((person) => (
                  <div key={person.id} className="inbox-avatar-wrap">
                    <button
                      type="button"
                      className="inbox-avatar-dot"
                      style={{ background: person.color }}
                      onMouseEnter={() => setHoveredMemberId(person.id)}
                      onClick={() => setHoveredMemberId((curr) => (curr === person.id ? null : person.id))}
                      aria-label={person.name}
                    >
                      {person.avatarUrl ? <img src={person.avatarUrl} alt={person.name} /> : person.initials}
                    </button>
                    {hoveredMemberId === person.id && (
                      <div className="inbox-member-popover" role="tooltip">
                        <span className="inbox-member-popover__pic" style={{ background: person.color }}>
                          {person.avatarUrl ? <img src={person.avatarUrl} alt={person.name} /> : person.initials}
                        </span>
                        <div>
                          <strong>
                            {person.name} {person.isYou && <span style={{ fontWeight: 400, color: 'var(--muted)' }}>(você)</span>}
                          </strong>
                          <span>{person.role}</span>
                          <small>{localTimeLabel} horário local</small>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </header>

            <div className="inbox-team-body">
              {accountTeamThread && messages.length > 0 ? (
                <div className="message-list">
                  {messages.map((msg) => (
                    <article key={msg.id} className="message">
                      <div className="initial-badge">{msg.mine ? initials : (msg.authorName || 'AL').slice(0, 2).toUpperCase()}</div>
                      <div>
                        <strong>{msg.mine ? 'Você' : `${msg.authorName} · ${msg.authorRole}`}</strong>
                        <p>{msg.text}</p>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="inbox-team-empty">
                  <span className="empty-icon"><MessageCircle size={17} strokeWidth={1.6} /></span>
                  <h2>Nenhuma mensagem ainda</h2>
                  <p>Pergunte aos gestores da sua conta sobre seu plano, saldo ou próximos passos da Allyo.</p>
                </div>
              )}

              <form className="inbox-team-compose" onSubmit={handleSendAccountTeamMessage}>
                <input
                  value={accountTeamDraft}
                  onChange={(e) => setAccountTeamDraft(e.target.value)}
                  placeholder="Converse com a equipe da sua conta aqui..."
                />
                <div className="inbox-team-compose__foot">
                  <button type="button" className="ui-icon" aria-label="Anexar arquivo" onClick={() => notify('Envie sua mensagem ou link diretamente no campo acima.')}>
                    <Plus size={15} />
                  </button>
                  <button type="submit" className="brief-ai-send" disabled={!accountTeamDraft.trim() || sending} aria-label="Enviar mensagem">
                    <ArrowUp size={15} />
                  </button>
                </div>
              </form>
            </div>
          </div>
        ) : (() => {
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
          const resolvedServiceName =
            (activeBrief && activeBrief.threadKey === resolvedKey ? activeBrief.serviceName : null)
            || (selectedItem?.title.startsWith('Briefing · ') ? selectedItem.title.replace(/^Briefing ·\s*/, '') : null)
          return (
            <BriefAssistantView
              key={resolvedKey}
              threadKey={resolvedKey}
              initialPrompt={resolvedPrompt}
              initialFamily={activeBrief?.threadKey === resolvedKey ? activeBrief.family : null}
              initialServiceName={resolvedServiceName}
              embedded
              defaultDraftOpen={Boolean(activeBrief && activeBrief.threadKey === resolvedKey)}
              leadingControls={renderCollapsedInboxControls()}
              onDraftOpenChange={(open) => {
                if (open && window.innerWidth < 1380) setSidebarCollapsed(true)
              }}
              onProjectCreated={(projectId) => {
                setActiveBrief(null)
                setSidebarCollapsed(false)
                navigate(projectPath(projectId))
              }}
            />
          )
        })() || (selectedItem ? (() => {
          const isProjectChat = selectedItem.sourceType === 'project' && Boolean(selectedItem.projectId)
          const seenParticipant = new Set<string>()
          const channelParticipants: ChannelParticipant[] = []
          const pushParticipant = (p: ChannelParticipant) => {
            const key = (p.name || '').trim().toLowerCase()
            if (!key || seenParticipant.has(key)) return
            seenParticipant.add(key)
            channelParticipants.push(p)
          }

          if (currentUser?.name) {
            pushParticipant({
              id: `user-${currentUser.id || 'me'}`,
              name: currentUser.name,
              role: formatRoleLabel(currentUser.jobTitle, currentUser.role, 'Cliente'),
              initials,
              avatarUrl: (currentUser as any).avatarUrl || null,
            })
          }

          const activeProjectObj = isProjectChat ? projects.find((p) => p.id === selectedItem.projectId) : undefined
          const rawTeamNames: string[] = Array.isArray(activeProjectObj?.team) ? activeProjectObj.team : []
          const matchedAllyo = rawTeamNames.length > 0
            ? allyoTeam.filter((person) =>
                rawTeamNames.some((n) => String(n || '').trim().toLowerCase() === person.name.trim().toLowerCase()),
              )
            : allyoTeam

          const teamList = matchedAllyo.length > 0 ? matchedAllyo : allyoTeam
          for (const person of teamList) {
            pushParticipant({
              id: `allyo-${person.id}`,
              name: person.name,
              role: formatRoleLabel(person.jobTitle, person.role, 'Equipe Allyo'),
              avatarUrl: person.avatarUrl || null,
            })
          }

          return (
          <div className="inbox-chat-shell">
            <header className="inbox-proj-topbar" style={{ overflow: 'visible', paddingRight: 18 }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                {renderCollapsedInboxControls()}
                {isProjectChat ? (
                  <button
                    type="button"
                    className="inbox-proj-link"
                    onClick={() => navigate(projectPath(selectedItem.projectId!))}
                    title="Abrir página completa do projeto"
                  >
                    <span className="inbox-proj-folder-badge" aria-hidden="true">
                      <Folder size={13} strokeWidth={2} />
                    </span>
                    <span>{selectedItem.title}</span>
                  </button>
                ) : (
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <button type="button" className="breadcrumb-link" onClick={() => setSelectedId('')}>
                      Inbox
                    </button>
                    <span aria-hidden="true">›</span>
                    <strong style={{ fontSize: 13.5, fontWeight: 500, color: '#1b1d1f' }}>
                      {isAccountTeamThread(selectedItem) ? 'Equipe da conta' : selectedItem.title}
                    </strong>
                    {selectedItem.subtitle && <span className="ui-badge">{selectedItem.subtitle}</span>}
                  </div>
                )}
              </div>

              <div className="inbox-proj-topbar__right" style={{ flexShrink: 0 }}>
                <ChannelAvatarStack participants={channelParticipants} />
                {isProjectChat ? (
                  <>
                    <button
                      type="button"
                      className="inbox-proj-invite-btn"
                      onClick={() => setInviteProjectOpen(true)}
                    >
                      Convidar
                    </button>
                    <button
                      type="button"
                      className={`inbox-proj-outputs-toggle${outputsOpen ? ' is-active' : ''}`}
                      onClick={() => setOutputsOpen((prev) => !prev)}
                      aria-expanded={outputsOpen}
                      aria-label="Plano, recursos e designs"
                      title="Plano, recursos e designs"
                    >
                      <Layers size={16} strokeWidth={1.8} />
                    </button>
                  </>
                ) : (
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

            <div className="inbox-chat-workspace">
              <div className="inbox-chat-col">
                <div className="conversation inbox-chat-feed">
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
                      const timeLabel = msg.createdAt
                        ? new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(new Date(msg.createdAt))
                        : ''
                      return (
                        <div key={msg.id} className={`ss-proj-msg${msg.mine ? ' is-mine' : ''}`}>
                          {!msg.mine && (
                            <div className="ss-proj-msg__head">
                              <span className="initial-badge" style={{ width: 24, height: 24, fontSize: 10 }}>
                                {(msg.authorName || 'AL').slice(0, 2).toUpperCase()}
                              </span>
                              <strong>{msg.authorName}</strong>
                              {msg.authorRole && <small>{msg.authorRole}</small>}
                              {timeLabel && <small>· {timeLabel}</small>}
                            </div>
                          )}
                          <div className="ss-proj-msg__bubble">
                            <p>{msg.text}</p>
                          </div>
                        </div>
                      )
                    })
                  : (
                    <>
                      <div className="inbox-milestone-card">
                        <div className="inbox-milestone-card__head">
                          <span>BRIEFING ENVIADO</span>
                          <small>{new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(selectedItem.lastMessageAt))}</small>
                        </div>
                        <h3>{selectedItem.title}</h3>
                        <p>Estamos revisando seu briefing e retornaremos em breve para confirmar detalhes e prazo de entrega.</p>
                        <div className="inbox-milestone-tips">
                          <strong>Como acelerar o início do seu projeto:</strong>
                          <ul>
                            <li><Lightbulb size={14} /> Compartilhe contexto adicional, exemplos de projetos anteriores ou referências visuais</li>
                            <li><Lock size={14} /> Garanta acesso da equipe aos arquivos e links relevantes do projeto</li>
                            <li><CheckCircle2 size={14} /> Revise o escopo e o cronograma assim que receber</li>
                            <li><ThumbsUp size={14} /> Responda rápido às dúvidas e aprovações para manter tudo no ritmo</li>
                          </ul>
                        </div>
                      </div>

                      {(() => {
                        const versionNumOf = (v?: string | null) => {
                          const n = Number(String(v || '1').replace(/\D/g, ''))
                          return Number.isFinite(n) && n > 0 ? n : 1
                        }
                        const maxVersionNum = projectDesigns.length > 0 ? Math.max(...projectDesigns.map((d) => versionNumOf(d.version))) : 1
                        const latestDesigns = projectDesigns.filter((d) => versionNumOf(d.version) === maxVersionNum)
                        const olderDesigns = projectDesigns.filter((d) => versionNumOf(d.version) < maxVersionNum)

                        const renderCard = (design: (typeof projectDesigns)[number], isSuperseded: boolean) => {
                          const isVideoFile = /\.(mp4|webm|mov|m4v)(?:$|[?&\s])/i.test(`${design.title} ${design.fileUrl || ''}`)
                          return (
                            <div key={design.id} className="inbox-delivery-card" style={isSuperseded ? { opacity: 0.78 } : undefined}>
                              <button
                                type="button"
                                className={`inbox-delivery-thumb${isVideoFile ? ' is-video-placeholder' : ''}`}
                                onClick={() => selectedItem.projectId && navigate(projectPath(selectedItem.projectId!, 'designs'))}
                                aria-label={`Visualizar ${design.title}`}
                              >
                                {design.fileUrl && !isVideoFile ? (
                                  <img src={design.fileUrl} alt={design.title} />
                                ) : isVideoFile ? (
                                  <FileVideo size={28} strokeWidth={1.6} aria-hidden="true" />
                                ) : (
                                  <span>{design.format}</span>
                                )}
                              </button>
                              <div className="inbox-delivery-info">
                                <div className="inbox-delivery-badges">
                                  <span className={isSuperseded ? 'ui-badge' : design.approved ? 'inbox-status-approved' : 'inbox-status-waiting'}>
                                    {isSuperseded ? 'Versão anterior' : design.approved ? 'Aprovado' : 'Aguardando aprovação'}
                                  </span>
                                  <span className="ui-badge">{design.version}</span>
                                  <span className="inbox-ai-badge" tabIndex={0}>
                                    <Sparkles size={11} /> IA
                                    <span className="inbox-ai-tooltip" role="tooltip">Contém material gerado por IA</span>
                                  </span>
                                </div>
                                <strong className="inbox-delivery-name">{design.title}</strong>
                                {!design.approved && !isSuperseded && (
                                  <div className="inbox-delivery-actions">
                                    <button
                                      type="button"
                                      className="inbox-btn-changes"
                                      onClick={() => handleRequestInlineChanges(design.title)}
                                    >
                                      <RotateCcw size={13} /> Pedir ajustes
                                    </button>
                                    <button
                                      type="button"
                                      className="inbox-btn-approve"
                                      disabled={approvingDesignId === design.id}
                                      onClick={() => void handleApproveInlineDesign(design.id)}
                                    >
                                      <CheckCircle2 size={13} /> {approvingDesignId === design.id ? 'Aprovando...' : 'Marcar como aprovado'}
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          )
                        }

                        const deliveryGroupNode = projectDesigns.length > 0 ? (
                          <div className="inbox-delivery-group">
                            <div className="inbox-delivery-group__head">
                              <span>DESIGNS ENTREGUES · VERSÃO {maxVersionNum} · {latestDesigns.length} arquivo(s)</span>
                              {latestDesigns.some((d) => !d.approved) && (
                                <span className="inbox-pending-pill">Ação pendente</span>
                              )}
                            </div>
                            {latestDesigns.map((design) => renderCard(design, false))}
                            {olderDesigns.length > 0 && (
                              <details style={{ marginTop: 10 }}>
                                <summary style={{ cursor: 'pointer', fontSize: 12.5, fontWeight: 500, color: '#6b7280', padding: '6px 4px', userSelect: 'none' }}>
                                  Ver versões anteriores ({olderDesigns.length} arquivo{olderDesigns.length === 1 ? '' : 's'})
                                </summary>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 }}>
                                  {olderDesigns.map((design) => renderCard(design, true))}
                                </div>
                              </details>
                            )}
                          </div>
                        ) : null

                        let deliveryAnchorIdx = -1
                        for (let i = projectMessages.length - 1; i >= 0; i -= 1) {
                          if (/nova entrega dispon[íi]vel para revis[ãa]o/i.test(projectMessages[i].text || '')) {
                            deliveryAnchorIdx = i
                            break
                          }
                        }

                        return (
                          <>
                            {projectMessages.map((msg, idx) => (
                              <Fragment key={msg.id}>
                                <div className={`ss-proj-msg${msg.mine ? ' is-mine' : ''}`}>
                                  {!msg.mine && (
                                    <div className="ss-proj-msg__head">
                                      <span className="initial-badge" style={{ width: 24, height: 24, fontSize: 10 }}>
                                        {(msg.person || 'AL').slice(0, 2).toUpperCase()}
                                      </span>
                                      <strong>{msg.person}</strong>
                                      {msg.role && <small>{formatRoleLabel(msg.role, undefined, '')}</small>}
                                      {msg.time && <small>· {msg.time}</small>}
                                    </div>
                                  )}
                                  <div className="ss-proj-msg__bubble">
                                    <p>{msg.text}</p>
                                  </div>
                                </div>
                                {deliveryGroupNode && idx === deliveryAnchorIdx && deliveryGroupNode}
                              </Fragment>
                            ))}
                            {deliveryGroupNode && deliveryAnchorIdx === -1 && deliveryGroupNode}
                          </>
                        )
                      })()}

                      {selectedItem.projectId && (
                        <ProjectClosureCard
                          projectId={selectedItem.projectId}
                          projectName={selectedItem.title}
                          userName={currentUser?.name || 'Você'}
                          refreshKey={projectMessages.length}
                          onNotify={notify}
                          onStatusChange={(nextStatus) => {
                            if (nextStatus === 'confirmed') {
                              setProjectDesigns((curr) => curr.map((d) => ({ ...d, approved: true })))
                            }
                          }}
                        />
                      )}
                    </>
                  )}
              </div>
              </div>

              <div className="inbox-chat-composer-dock">
                <form className="inbox-proj-composer" onSubmit={handleSendMessage}>
                  <button
                    type="button"
                    className="inbox-proj-composer__icon"
                    aria-label="Adicionar arquivo ou referência"
                    title="Adicionar arquivo ou referência"
                    onClick={() => {
                      if (selectedItem.projectId) {
                        navigate(projectPath(selectedItem.projectId!))
                      } else {
                        notify('Envie links ou referências diretamente na mensagem.')
                      }
                    }}
                  >
                    <Plus size={16} />
                  </button>
                  <input
                    value={messageDraft}
                    onChange={(e) => setMessageDraft(e.target.value)}
                    placeholder={isChatListening ? 'Ouvindo sua voz...' : 'Digite sua resposta...'}
                    aria-label="Digite sua resposta"
                  />
                  <button
                    type="button"
                    className={`inbox-proj-composer__icon${isChatListening ? ' is-listening' : ''}`}
                    style={isChatListening ? { background: '#ffe9e6', color: '#b42318' } : undefined}
                    aria-label={isChatListening ? 'Parar gravação' : 'Falar por voz'}
                    title={isChatListening ? 'Parar gravação' : 'Falar por voz'}
                    onClick={() => {
                      if (!isChatListening) speechBaseChatRef.current = messageDraft.trim()
                      toggleChatMic()
                    }}
                  >
                    <Mic size={15} />
                  </button>
                  <button
                    type="submit"
                    className="ui-icon primary"
                    disabled={!messageDraft.trim() || sending}
                    aria-label="Enviar mensagem"
                  >
                    <ArrowUp size={15} />
                  </button>
                </form>
              </div>
              </div>

              {isProjectChat && outputsOpen && (
                <aside className="inbox-outputs-rail" aria-label="Plano, recursos e designs">
                  <div className="inbox-outputs-card">
                    <details className="inbox-outputs-section" open>
                      <summary>Plano do projeto</summary>
                      <button
                        type="button"
                        className="inbox-outputs-plan-row"
                        onClick={() => navigate(projectPath(selectedItem.projectId!))}
                      >
                        <span className="inbox-proj-folder-badge" aria-hidden="true">
                          <Folder size={13} strokeWidth={2} />
                        </span>
                        <span>{selectedItem.title}</span>
                      </button>
                    </details>

                    <details className="inbox-outputs-section" open>
                      <summary>Recursos</summary>
                      {projectResources.length === 0 ? (
                        <p className="inbox-outputs-empty">Nenhum recurso adicionado</p>
                      ) : (
                        <div className="inbox-outputs-res-list">
                          {projectResources.map((res) => (
                            <a
                              key={res.id}
                              href={res.fileUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inbox-outputs-res-item"
                            >
                              {res.category === 'link' ? <Link2 size={14} /> : <FileText size={14} />}
                              <span>{res.name}</span>
                            </a>
                          ))}
                        </div>
                      )}
                    </details>

                    <details className="inbox-outputs-section" open>
                      <summary>
                        <span>Designs</span>
                        {projectDesigns.length > 0 && (
                          <button
                            type="button"
                            className="inbox-outputs-dl-btn"
                            title="Abrir galeria de designs"
                            aria-label="Abrir galeria de designs"
                            onClick={(e) => {
                              e.preventDefault()
                              navigate(projectPath(selectedItem.projectId!, 'designs'))
                            }}
                          >
                            <Download size={14} />
                          </button>
                        )}
                      </summary>
                      {projectDesigns.length === 0 ? (
                        <p className="inbox-outputs-empty">Nenhum design entregue ainda</p>
                      ) : (
                        <div className="inbox-outputs-designs-grid">
                          {projectDesigns.map((design) => {
                            const isVideoFile = /\.(mp4|webm|mov|m4v)(?:$|[?&\s])/i.test(`${design.title} ${design.fileUrl || ''}`)
                            return (
                              <button
                                key={design.id}
                                type="button"
                                className="inbox-outputs-design-tile"
                                title={design.title}
                                onClick={() => navigate(projectPath(selectedItem.projectId!, 'designs'))}
                              >
                                {!design.approved && (
                                  <span className="inbox-outputs-review-dot" title="Aguardando aprovação" />
                                )}
                                {design.fileUrl && !isVideoFile ? (
                                  <img src={design.fileUrl} alt={design.title} />
                                ) : isVideoFile ? (
                                  <FileVideo size={18} strokeWidth={1.6} />
                                ) : (
                                  <span>{design.format}</span>
                                )}
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </details>
                  </div>
                </aside>
              )}
            </div>
          </div>
          )
        })() : (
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
      {inviteProjectOpen && selectedItem?.projectId && (
        <ProjectInvite
          members={members}
          projectName={selectedItem.title}
          projectUrl={`${window.location.origin}${projectPath(selectedItem.projectId)}`}
          onCopy={() => {
            void navigator.clipboard?.writeText(`${window.location.origin}${projectPath(selectedItem.projectId!)}`)
            notify('Link do projeto copiado.')
          }}
          onClose={() => setInviteProjectOpen(false)}
        />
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

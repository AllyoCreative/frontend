import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Pin, Volume2, VolumeX } from 'lucide-react'
import { canAccessBrandBrain } from '../config/productAccess'
import { api, resolveStorageUrl, type WorkspaceNotificationItem } from '../services/api'
import { socket } from '../services/socket'
import {
  isNotificationSoundMuted,
  playNotificationSound,
  setNotificationSoundMuted,
} from '../utils/notificationSound'
import { ONBOARDING_PENDING_KEY, OnboardingModal } from './OnboardingModal'
import { SsIcon, SupersideSprite, type SsIconId } from './SupersideIcons'
import { useApp } from '../AppContext'

type RailPanelId = 'notifications' | 'more' | 'setup' | 'account' | 'help' | null
type DiscoveryKey = 'brand-kit' | 'brand-brain' | 'loops' | 'performance' | 'inspiration'

const PINNED_STORAGE_KEY = 'allyo-space:rail-pinned-discovery'

function readPinnedDiscovery(): Record<DiscoveryKey, boolean> {
  try {
    const raw = window.localStorage.getItem(PINNED_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Record<DiscoveryKey, boolean>>
      return {
        'brand-kit': parsed['brand-kit'] ?? true,
        'brand-brain': parsed['brand-brain'] ?? true,
        loops: parsed.loops ?? false,
        performance: parsed.performance ?? true,
        inspiration: parsed.inspiration ?? true,
      }
    }
  } catch {
    // Fallback padrão
  }
  return {
    'brand-kit': true,
    'brand-brain': true,
    loops: false,
    performance: true,
    inspiration: true,
  }
}

function formatRelativeTimePt(iso?: string): string {
  if (!iso) return 'agora'
  const diffMs = Date.now() - new Date(iso).getTime()
  const mins = Math.max(0, Math.floor(diffMs / 60000))
  if (mins < 1) return 'agora'
  if (mins < 60) return `há ${mins} min`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `há ${hrs}h`
  const days = Math.floor(hrs / 24)
  if (days === 1) return 'ontem'
  if (days < 7) return `há ${days} dias`
  const weeks = Math.floor(days / 7)
  return weeks === 1 ? 'há 1 semana' : `há ${weeks} semanas`
}

export function AppShell({ children }: { children: ReactNode }) {
  const [openPanel, setOpenPanel] = useState<RailPanelId>(null)
  const [pinned, setPinned] = useState<Record<DiscoveryKey, boolean>>(readPinnedDiscovery)
  const [setupPanelBottom, setSetupPanelBottom] = useState<number | null>(null)
  const [showOnboarding, setShowOnboarding] = useState(() => {
    try {
      return window.localStorage.getItem(ONBOARDING_PENDING_KEY) === '1'
    } catch {
      return false
    }
  })
  const [notifications, setNotifications] = useState<WorkspaceNotificationItem[]>([])
  const [unreadNotifications, setUnreadNotifications] = useState(0)
  const [dataSourcesCount, setDataSourcesCount] = useState(0)
  const [accountQuery, setAccountQuery] = useState('')
  const [tooltip, setTooltip] = useState<{ label: string; top: number; left: number } | null>(null)
  const navigate = useNavigate()
  const location = useLocation()
  const { projects, currentUser, workspace, brands, allyoTeam, members, logout } = useApp()

  const normalizeName = (s?: string | null) =>
    String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLowerCase()

  const notificationDirectory = useMemo(() => {
    const list: Array<{ name: string; norm: string; avatarUrl?: string | null; initials: string }> = []
    const seen = new Set<string>()
    const addPerson = (name?: string | null, avatarUrl?: string | null, initialsVal?: string | null) => {
      const norm = normalizeName(name)
      if (!norm || seen.has(norm)) return
      seen.add(norm)
      const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
      const computedInitials = initialsVal?.trim()
        || (parts.length > 1 ? `${parts[0][0]}${parts[parts.length - 1][0]}` : String(name || 'AL').slice(0, 2)).toUpperCase()
      list.push({ name: String(name || '').trim(), norm, avatarUrl: avatarUrl || null, initials: computedInitials })
    }
    for (const p of allyoTeam || []) addPerson(p.name, p.avatarUrl)
    for (const m of members || []) addPerson(m.name, (m as any).avatarUrl, (m as any).avatarInitials)
    if (currentUser?.name) addPerson(currentUser.name, currentUser.avatarUrl, currentUser.avatarInitials)
    return list
  }, [allyoTeam, currentUser, members])

  const resolveNotificationActor = (title: string) => {
    const trimmed = (title || '').trim()
    const normTitle = normalizeName(trimmed)
    // System / Allyo brand events keep the Allyo logo
    if (
      /^equipe(\s+criativa)?\s+allyo\b/i.test(normTitle) ||
      /^time\s+allyo\b/i.test(normTitle) ||
      /^novo\s+(projeto|relatorio)/i.test(normTitle) ||
      /^seu\s+brand\s+kit/i.test(normTitle) ||
      /^confirmacao\s+de\s+encerramento/i.test(normTitle)
    ) {
      return null
    }

    for (const person of notificationDirectory) {
      if (normTitle.startsWith(`${person.norm} `) || normTitle === person.norm) {
        return person
      }
    }

    const actionMatch = trimmed.match(/^([A-ZÀ-Ý][^\s]+(?:\s+[A-ZÀ-Ýa-zà-ÿ][^\s]+){0,2})\s+(?:enviou|respondeu|comentou|aprovou|solicitou|atualizou|mencionou|compartilhou)\b/i)
    if (actionMatch) {
      const candidate = actionMatch[1].trim()
      const normCandidate = normalizeName(candidate)
      if (!normCandidate.includes('allyo') && !normCandidate.includes('equipe')) {
        const matched = notificationDirectory.find((p) => p.norm === normCandidate || p.norm.startsWith(`${normCandidate} `))
        if (matched) return matched
        const parts = candidate.split(/\s+/).filter(Boolean)
        const ini = (parts.length > 1 ? `${parts[0][0]}${parts[parts.length - 1][0]}` : candidate.slice(0, 2)).toUpperCase()
        return { name: candidate, norm: normCandidate, avatarUrl: null, initials: ini }
      }
    }
    return null
  }

  const shellRef = useRef<HTMLDivElement>(null)
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null)
  const isHome = location.pathname === '/'

  const go = (path: string) => {
    navigate(path)
    setOpenPanel(null)
    setTooltip(null)
  }

  const [soundMuted, setSoundMuted] = useState<boolean>(isNotificationSoundMuted)
  const lastSeenNotifIdRef = useRef<string | null>(null)
  const notifBootedRef = useRef(false)

  const toggleSoundMuted = () => {
    const next = !soundMuted
    setSoundMuted(next)
    setNotificationSoundMuted(next)
    if (!next) playNotificationSound(true)
  }

  const refreshNotifications = () => {
    api.getNotifications().then((res) => {
      const items = res.items || []
      const newest = items[0]
      if (notifBootedRef.current && newest && newest.id !== lastSeenNotifIdRef.current && !newest.read) {
        playNotificationSound()
      }
      if (newest) lastSeenNotifIdRef.current = newest.id
      notifBootedRef.current = true
      setNotifications(items)
      setUnreadNotifications(res.unreadCount || 0)
    }).catch(() => {})
  }

  useEffect(() => {
    const handleLiveNotification = (payload: { data?: unknown }) => {
      const created = payload?.data as WorkspaceNotificationItem | undefined
      if (!created?.id) {
        refreshNotifications()
        return
      }
      lastSeenNotifIdRef.current = created.id
      notifBootedRef.current = true
      setNotifications((curr) => (curr.some((n) => n.id === created.id) ? curr : [created, ...curr]))
      setUnreadNotifications((c) => c + 1)
      playNotificationSound()
    }
    socket.on('NOTIFICATION_CREATED', handleLiveNotification)
    return () => {
      socket.off('NOTIFICATION_CREATED', handleLiveNotification)
    }
  }, [])

  useEffect(() => {
    let active = true
    api.getNotifications().then((res) => {
      if (!active) return
      setNotifications(res.items || [])
      setUnreadNotifications(res.unreadCount || 0)
    }).catch(() => {})
    api.getDataSources().then((res) => {
      if (!active) return
      setDataSourcesCount((res.connections || []).filter((c) => c.status === 'conectado').length)
    }).catch(() => {})

    const onFocus = () => {
      if (document.visibilityState === 'visible') refreshNotifications()
    }
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') refreshNotifications()
    }, 30_000)
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onFocus)
    return () => {
      active = false
      window.clearInterval(timer)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onFocus)
    }
  }, [location.pathname])

  useEffect(() => {
    if (!openPanel) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setOpenPanel(null)
        lastTriggerRef.current?.focus()
      }
    }
    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null
      if (!target) return
      if (target.closest('.floating-panel') || target.closest('[data-rail-trigger]')) return
      setOpenPanel(null)
    }
    window.addEventListener('keydown', handleKeyDown)
    document.addEventListener('mousedown', handleMouseDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('mousedown', handleMouseDown)
    }
  }, [openPanel])

  const togglePanel = (panel: Exclude<RailPanelId, null>, trigger: HTMLButtonElement | null) => {
    setTooltip(null)
    if (openPanel === panel) {
      setOpenPanel(null)
      return
    }
    if (panel === 'setup' && trigger) {
      const rect = trigger.getBoundingClientRect()
      setSetupPanelBottom(Math.max(16, Math.round(window.innerHeight - rect.bottom)))
    }
    if (panel === 'notifications') {
      refreshNotifications()
    }
    lastTriggerRef.current = trigger
    setOpenPanel(panel)
  }

  const togglePin = (key: DiscoveryKey) => {
    setPinned((current) => {
      const next = { ...current, [key]: !current[key] }
      try {
        window.localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(next))
      } catch {
        // Ignore storage errors
      }
      return next
    })
  }

  const handleMarkAllRead = async () => {
    setNotifications((curr) => curr.map((n) => ({ ...n, read: true })))
    setUnreadNotifications(0)
    try {
      await api.markAllNotificationsRead()
    } catch {
      // Offline fallback
    }
  }

  const setupSteps = useMemo(() => {
    const hasSource = dataSourcesCount > 0
    const hasBrand = brands.length > 0
    const hasProject = projects.length > 0
    const hasProfile = Boolean(currentUser?.name)
    return [
      { id: 'source', label: 'Conectar fontes de dados', done: hasSource, route: '/conta?tab=fontes' },
      { id: 'brand', label: 'Criar Brand Kit', done: hasBrand, route: canAccessBrandBrain ? '/brand-brain' : '/brand-kit' },
      { id: 'report', label: 'Gerar primeiro relatório', done: hasBrand && hasProject, route: '/loops' },
      { id: 'brief', label: 'Enviar primeiro briefing', done: hasProject, route: '/briefing-ia' },
      ...(hasProfile ? [] : [{ id: 'profile', label: 'Completar perfil', done: false, route: '/perfil' }]),
    ].slice(0, 4)
  }, [brands.length, currentUser?.name, dataSourcesCount, projects.length])

  const completedSetupCount = setupSteps.filter((step) => step.done).length
  const setupProgressPct = Math.round((completedSetupCount / Math.max(1, setupSteps.length)) * 100)
  const initials = currentUser?.avatarInitials || (currentUser?.name ? currentUser.name.slice(0, 2).toUpperCase() : 'AS')

  const discoveryItems: Array<{ key: DiscoveryKey; to: string; label: string; icon: SsIconId }> = [
    ...(canAccessBrandBrain
      ? [{ key: 'brand-brain' as const, to: '/brand-brain', label: 'Brand Brain', icon: 'brain' as const }]
      : [{ key: 'brand-kit' as const, to: '/brand-kit', label: 'Brand Kit', icon: 'brain' as const }]),
    { key: 'loops', to: '/loops', label: 'Loops', icon: 'loop' },
    { key: 'performance', to: '/performance', label: 'Performance', icon: 'performance' },
    { key: 'inspiration', to: '/inspiration', label: 'Inspiração', icon: 'inspiration' },
  ]

  const primaryItems: Array<{ to: string; label: string; icon: SsIconId; end: boolean }> = [
    { to: '/', label: 'Início', icon: 'home', end: true },
    { to: '/inbox', label: 'Inbox', icon: 'inbox', end: false },
    { to: '/projetos', label: 'Projetos', icon: 'projects', end: false },
    { to: '/library', label: 'Biblioteca', icon: 'library', end: false },
  ]

  const showTooltipFor = (label: string, el: HTMLElement | null) => {
    if (!el || el.getAttribute('aria-expanded') === 'true') return
    const rect = el.getBoundingClientRect()
    setTooltip({ label, top: rect.top + rect.height / 2, left: rect.right + 4 })
  }

  return (
    <div ref={shellRef} className="app-shell app-shell--rail">
      <SupersideSprite />

      <nav className="rail" aria-label="Navegação principal">
        <span className="nav-icon logo" aria-label="Allyo">
          <SsIcon id="logo" />
        </span>

        <button
          type="button"
          className={`nav-icon notifications${unreadNotifications === 0 ? ' is-read' : ''}`}
          data-rail-trigger
          aria-controls="notifications-panel"
          aria-expanded={openPanel === 'notifications'}
          aria-label={unreadNotifications > 0 ? `Notificações (${unreadNotifications} não lidas)` : 'Notificações'}
          onPointerEnter={(e) => showTooltipFor('Notificações', e.currentTarget)}
          onPointerLeave={() => setTooltip(null)}
          onClick={(e) => togglePanel('notifications', e.currentTarget)}
        >
          <SsIcon id="bell" />
        </button>

        <div className="nav-group">
          {primaryItems.map(({ to, label, icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className="nav-icon"
              aria-label={label}
              onPointerEnter={(e) => showTooltipFor(label, e.currentTarget)}
              onPointerLeave={() => setTooltip(null)}
              onClick={() => {
                setOpenPanel(null)
                setTooltip(null)
              }}
            >
              <SsIcon id={icon} />
            </NavLink>
          ))}

          <button
            type="button"
            className="nav-icon"
            data-rail-trigger
            aria-controls="more-panel"
            aria-expanded={openPanel === 'more'}
            aria-label="Mais"
            onPointerEnter={(e) => showTooltipFor('Mais', e.currentTarget)}
            onPointerLeave={() => setTooltip(null)}
            onClick={(e) => togglePanel('more', e.currentTarget)}
          >
            <SsIcon id="more" />
          </button>
        </div>

        <div className="nav-group discovery">
          {discoveryItems
            .filter((item) => pinned[item.key])
            .map(({ key, to, label, icon }) => (
              <NavLink
                key={key}
                to={to}
                className="nav-icon"
                aria-label={label}
                onPointerEnter={(e) => showTooltipFor(label, e.currentTarget)}
                onPointerLeave={() => setTooltip(null)}
                onClick={() => {
                  setOpenPanel(null)
                  setTooltip(null)
                }}
              >
                <SsIcon id={icon} />
              </NavLink>
            ))}
        </div>

        <div className="nav-bottom">
          <button
            type="button"
            className="setup"
            data-rail-trigger
            aria-controls="setup-panel"
            aria-expanded={openPanel === 'setup'}
            aria-label={`Conclua sua configuração, ${completedSetupCount} de ${setupSteps.length} concluídos`}
            onPointerEnter={(e) => showTooltipFor(`Configuração (${completedSetupCount}/${setupSteps.length})`, e.currentTarget)}
            onPointerLeave={() => setTooltip(null)}
            onClick={(e) => togglePanel('setup', e.currentTarget)}
          >
            <SsIcon id="rocket" />
            <span className="track">
              <i style={{ height: `${setupProgressPct}%` }} />
            </span>
            <span>{completedSetupCount}/{setupSteps.length}</span>
          </button>

          <button
            type="button"
            className="nav-icon"
            aria-label="Convidar membros"
            onPointerEnter={(e) => showTooltipFor('Convidar membros', e.currentTarget)}
            onPointerLeave={() => setTooltip(null)}
            onClick={() => go('/conta?tab=time')}
          >
            <SsIcon id="invite" />
          </button>

          <NavLink
            to="/conta"
            className="nav-icon"
            aria-label="Conta"
            onPointerEnter={(e) => showTooltipFor('Conta', e.currentTarget)}
            onPointerLeave={() => setTooltip(null)}
            onClick={() => {
              setOpenPanel(null)
              setTooltip(null)
            }}
          >
            <SsIcon id="account" />
          </NavLink>

          <button
            type="button"
            className="nav-icon"
            data-rail-trigger
            aria-controls="account-panel"
            aria-expanded={openPanel === 'account'}
            aria-label="Conta e configurações"
            onPointerEnter={(e) => showTooltipFor('Conta e configurações', e.currentTarget)}
            onPointerLeave={() => setTooltip(null)}
            onClick={(e) => togglePanel('account', e.currentTarget)}
          >
            <span className="avatar" style={{ background: currentUser?.avatarColor || '#d9e8f7' }}>
              {currentUser?.avatarUrl ? <img src={currentUser.avatarUrl} alt="" /> : initials}
            </span>
          </button>
        </div>
      </nav>

      {tooltip && (
        <span className="rail-tooltip" style={{ top: tooltip.top, left: tooltip.left }}>
          {tooltip.label}
        </span>
      )}

      {openPanel === 'notifications' && (
        <section
          id="notifications-panel"
          className="floating-panel rail-panel notifications-panel rail-panel--top"
          aria-labelledby="notifications-title"
          role="dialog"
        >
          <header className="panel-header">
            <h2 id="notifications-title">Notificações</h2>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <button
                type="button"
                className="quiet-button"
                style={{ display: 'inline-flex', alignItems: 'center', padding: '3px 6px' }}
                title={soundMuted ? 'Ativar som das notificações' : 'Silenciar som das notificações'}
                aria-label={soundMuted ? 'Ativar som das notificações' : 'Silenciar som das notificações'}
                onClick={toggleSoundMuted}
              >
                {soundMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
              </button>
              <button
                type="button"
                className="quiet-button"
                disabled={unreadNotifications === 0}
                onClick={handleMarkAllRead}
              >
                Marcar tudo como lido
              </button>
            </div>
          </header>
          <div className="panel-list notification-list">
            {notifications.length === 0 ? (
              <div style={{ padding: '14px 10px', color: '#585a58', fontSize: 13 }}>
                Nenhuma notificação pendente no momento.
              </div>
            ) : (
              notifications.map((item) => {
                const actor = resolveNotificationActor(item.title)
                const actorSrc = actor?.avatarUrl ? resolveStorageUrl(actor.avatarUrl) : ''
                return (
                <button
                  key={item.id}
                  type="button"
                  className={`ss-notif-row${item.read ? ' is-read' : ''}`}
                  onClick={() => {
                    if (!item.read) {
                      setNotifications((curr) => curr.map((n) => (n.id === item.id ? { ...n, read: true } : n)))
                      setUnreadNotifications((c) => Math.max(0, c - 1))
                      void api.markNotificationRead(item.id).catch(() => {})
                    }
                    go(item.route || '/')
                  }}
                >
                  {actor ? (
                    <span className="notification-icon is-person" aria-hidden="true">
                      {actorSrc ? <img src={actorSrc} alt={actor.name} /> : actor.initials}
                    </span>
                  ) : (
                    <span className="notification-icon is-allyo"><SsIcon id="logo" /></span>
                  )}
                  <span className="ss-notif-body">
                    <strong>{item.title}</strong>
                    <small>{formatRelativeTimePt(item.createdAt)}</small>
                  </span>
                  {!item.read && <span className="unread" aria-label="Não lida" />}
                </button>
                )
              })
            )}
          </div>
        </section>
      )}

      {openPanel === 'more' && (
        <section
          id="more-panel"
          className="floating-panel rail-panel more-panel rail-panel--mid"
          aria-label="Mais"
          role="dialog"
        >
          <div className="panel-list">
            {discoveryItems.map(({ key, to, label, icon }) => {
              const isPinned = pinned[key]
              return (
                <div key={key} className="pinned-row">
                  <button type="button" onClick={() => go(to)}>
                    <SsIcon id={icon} />
                    <span>{label}</span>
                  </button>
                  <button
                    type="button"
                    className={`panel-icon pin${isPinned ? ' is-pinned' : ''}`}
                    style={{
                      color: isPinned ? '#1b382f' : '#9ca3af',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                    aria-pressed={isPinned}
                    title={isPinned ? `Desafixar ${label} da barra lateral` : `Fixar ${label} na barra lateral`}
                    aria-label={isPinned ? `Desafixar ${label} da barra lateral` : `Fixar ${label} na barra lateral`}
                    onClick={() => togglePin(key)}
                  >
                    <Pin size={14} strokeWidth={1.85} fill={isPinned ? 'currentColor' : 'none'} />
                  </button>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {openPanel === 'setup' && (
        <section
          id="setup-panel"
          className="floating-panel rail-panel setup-panel rail-panel--bottom"
          style={setupPanelBottom !== null ? { bottom: `${setupPanelBottom}px`, left: 'calc(var(--rail-width) + 8px)' } : undefined}
          aria-labelledby="setup-title"
          role="dialog"
        >
          <header className="panel-header">
            <h2 id="setup-title">Conclua sua configuração</h2>
            <button type="button" className="panel-icon" onClick={() => setOpenPanel(null)} aria-label="Fechar configuração">×</button>
          </header>
          <div className="setup-progress">
            <progress value={completedSetupCount} max={Math.max(1, setupSteps.length)} aria-label="Progresso de configuração" />
            <small>{completedSetupCount} de {setupSteps.length}</small>
          </div>
          <div className="panel-list setup-list">
            {setupSteps.map((step) => (
              <button key={step.id} type="button" className={step.done ? 'step-completed' : undefined} onClick={() => go(step.route)}>
                <span className="step" aria-hidden="true">{step.done ? '✓' : ''}</span>
                <span>{step.done ? <s>{step.label}</s> : step.label}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {openPanel === 'account' && (
        <section
          id="account-panel"
          className="floating-panel rail-panel account-panel rail-panel--bottom"
          aria-label="Conta e configurações"
          role="dialog"
        >
          <header className="panel-header">
            <span className="avatar" style={{ background: currentUser?.avatarColor || '#d9e8f7' }}>
              {currentUser?.avatarUrl ? <img src={currentUser.avatarUrl} alt="" /> : initials}
            </span>
            <h2>{currentUser?.name || 'Minha Conta'}</h2>
          </header>
          <div className="account-search">
            <SsIcon id="search" />
            <input
              type="search"
              value={accountQuery}
              onChange={(e) => setAccountQuery(e.target.value)}
              placeholder="Buscar contas"
              aria-label="Buscar contas"
            />
          </div>
          <div className="panel-list account-list">
            {[
              { label: workspace?.name || 'Minha Conta', route: '/conta', cls: 'current-account', icon: <span className="account-mark">{(workspace?.name || 'A')[0]}</span> },
              { label: 'Configurações pessoais', route: '/perfil', cls: '', icon: <SsIcon id="account" /> },
              { label: 'Créditos e planos', route: '/conta?tab=creditos', cls: '', icon: <span className="row-icon" aria-hidden="true">♧</span> },
            ]
              .filter((row) => !accountQuery.trim() || row.label.toLowerCase().includes(accountQuery.toLowerCase()))
              .map((row) => (
                <button key={row.route} type="button" className={row.cls} onClick={() => go(row.route)}>
                  {row.icon}
                  <span>{row.label}</span>
                </button>
              ))}
            <button type="button" onClick={() => { setOpenPanel(null); logout() }}>
              <span className="row-icon" aria-hidden="true">↪</span>
              <span>Sair</span>
            </button>
          </div>
        </section>
      )}

      {openPanel === 'help' && (
        <section
          id="help-panel"
          className="floating-panel"
          style={{ position: 'fixed', right: 20, bottom: 78, width: 'min(320px, calc(100vw - 32px))', padding: 14 }}
          aria-label="Ajuda e suporte"
          role="dialog"
        >
          <header className="panel-header" style={{ marginBottom: 8 }}>
            <h2>Central de Ajuda Allyo</h2>
            <button type="button" className="panel-icon" onClick={() => setOpenPanel(null)} aria-label="Fechar ajuda">×</button>
          </header>
          <div className="panel-list">
            <button type="button" onClick={() => go('/inbox')}><span>Falar com o atendimento no Inbox</span></button>
            <button type="button" onClick={() => go('/briefing-ia')}><span>Criar novo briefing com IA</span></button>
            <button type="button" onClick={() => go('/conta')}><span>Ver plano, saldo e contrato</span></button>
          </div>
        </section>
      )}

      <main className={`app-main workspace${isHome ? '' : ' app-pages'}`}>
        {children}
      </main>

      {!location.pathname.startsWith('/inbox') && !location.pathname.startsWith('/briefing-ia') && (
        <button
          type="button"
          className="help"
          data-rail-trigger
          aria-controls="help-panel"
          aria-expanded={openPanel === 'help'}
          aria-label="Ajuda"
          title="Ajuda"
          onClick={(e) => togglePanel('help', e.currentTarget)}
        >
          <SsIcon id="help" />
        </button>
      )}
      {showOnboarding && <OnboardingModal onClose={() => setShowOnboarding(false)} />}
    </div>
  )
}

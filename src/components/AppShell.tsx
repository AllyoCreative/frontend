import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  Bell,
  BookOpen,
  Brain,
  Building2,
  Check,
  FolderKanban,
  Home,
  Inbox,
  Lightbulb,
  Menu,
  MoreHorizontal,
  Palette,
  Pin,
  PinOff,
  Plus,
  Repeat,
  Rocket,
  UserPlus,
  X,
} from 'lucide-react'
import { canAccessBrandBrain } from '../config/productAccess'
import { api, type WorkspaceNotificationItem } from '../services/api'
import { Logo } from './Logo'
import { useApp } from '../AppContext'

type RailPanelId = 'notifications' | 'more' | 'setup' | 'account' | null
type DiscoveryKey = 'loops' | 'performance' | 'inspiration' | 'brand-brain'

const PINNED_STORAGE_KEY = 'allyo-space:rail-pinned-discovery'

function readPinnedDiscovery(): Record<DiscoveryKey, boolean> {
  try {
    const raw = window.localStorage.getItem(PINNED_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Record<DiscoveryKey, boolean>>
      return {
        loops: parsed.loops ?? true,
        performance: parsed.performance ?? true,
        inspiration: parsed.inspiration ?? true,
        'brand-brain': parsed['brand-brain'] ?? true,
      }
    }
  } catch {
    // Fallback padrão
  }
  return { loops: true, performance: true, inspiration: true, 'brand-brain': true }
}

export function AppShell({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [openPanel, setOpenPanel] = useState<RailPanelId>(null)
  const [pinned, setPinned] = useState<Record<DiscoveryKey, boolean>>(readPinnedDiscovery)
  const [notifications, setNotifications] = useState<WorkspaceNotificationItem[]>([])
  const [unreadNotifications, setUnreadNotifications] = useState(0)
  const [dataSourcesCount, setDataSourcesCount] = useState(0)
  const [accountQuery, setAccountQuery] = useState('')
  const navigate = useNavigate()
  const location = useLocation()
  const { projects, currentUser, workspace, brands, logout } = useApp()

  const shellRef = useRef<HTMLDivElement>(null)
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null)

  const go = (path: string) => {
    navigate(path)
    setMobileOpen(false)
    setOpenPanel(null)
  }

  useEffect(() => {
    let active = true
    api.getNotifications().then((res) => {
      if (!active) return
      setNotifications(res.items || [])
      setUnreadNotifications(res.unreadCount || 0)
    }).catch(() => {
      // Offline / mock mode
    })
    api.getDataSources().then((res) => {
      if (!active) return
      setDataSourcesCount((res.connections || []).filter((c) => c.status === 'conectado').length)
    }).catch(() => {
      // Offline / mock mode
    })
    return () => { active = false }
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
    if (openPanel === panel) {
      setOpenPanel(null)
      return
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
    const hasBrand = brands.length > 0
    const hasSource = dataSourcesCount > 0
    const hasProject = projects.length > 0
    const hasProfile = Boolean(currentUser?.name)
    return [
      { id: 'brand', label: 'Configurar Brand Kit', done: hasBrand, route: '/brand-kit' },
      { id: 'source', label: 'Conectar fonte de dados', done: hasSource, route: '/conta?tab=fontes' },
      { id: 'brief', label: 'Enviar primeiro briefing', done: hasProject, route: '/novo-projeto' },
      { id: 'profile', label: 'Completar perfil pessoal', done: hasProfile, route: '/perfil' },
    ]
  }, [brands.length, currentUser?.name, dataSourcesCount, projects.length])

  const completedSetupCount = setupSteps.filter((step) => step.done).length
  const setupProgressPct = Math.round((completedSetupCount / setupSteps.length) * 100)

  const initials = currentUser?.avatarInitials || (currentUser?.name ? currentUser.name.slice(0, 2).toUpperCase() : 'AS')

  const discoveryItems: Array<{ key: DiscoveryKey; to: string; label: string; icon: typeof Repeat }> = [
    { key: 'loops', to: '/loops', label: 'Loops', icon: Repeat },
    { key: 'performance', to: '/performance', label: 'Performance', icon: BarChart3 },
    { key: 'inspiration', to: '/inspiration', label: 'Inspiração', icon: Lightbulb },
    ...(canAccessBrandBrain ? [{ key: 'brand-brain' as const, to: '/brand-brain', label: 'Brand Brain', icon: Brain }] : []),
  ]

  const primaryItems = [
    { to: '/', label: 'Início', icon: Home, end: true },
    { to: '/inbox', label: 'Inbox', icon: Inbox, end: false },
    { to: '/projetos', label: 'Projetos', icon: FolderKanban, end: false },
    { to: '/library', label: 'Biblioteca', icon: BookOpen, end: false },
    { to: '/brand-kit', label: 'Brand Kit', icon: Palette, end: false },
  ]

  return (
    <div ref={shellRef} className="app-shell app-shell--rail">
      <header className="mobile-header">
        <button className="icon-button" onClick={() => setMobileOpen(true)} aria-label="Abrir menu">
          <Menu size={21} />
        </button>
        <Logo />
        <button className="avatar avatar--0" onClick={() => go('/perfil')} aria-label="Abrir perfil">
          {currentUser?.avatarUrl ? (
            <img src={currentUser.avatarUrl} alt="" style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
          ) : (
            initials
          )}
        </button>
      </header>

      {mobileOpen && (
        <>
          <button className="sidebar-scrim" aria-label="Fechar menu" onClick={() => setMobileOpen(false)} />
          <aside className="mobile-drawer" aria-label="Menu móvel">
            <div className="mobile-drawer__header">
              <Logo />
              <button className="icon-button" onClick={() => setMobileOpen(false)} aria-label="Fechar menu">
                <X size={20} />
              </button>
            </div>
            <button type="button" className="new-project-button" onClick={() => go('/novo-projeto')}>
              <Plus size={18} />
              <span>Criar novo</span>
            </button>
            <nav className="mobile-drawer__nav" aria-label="Navegação principal">
              {primaryItems.map(({ to, label, icon: Icon, end }) => (
                <NavLink key={to} to={to} end={end} onClick={() => setMobileOpen(false)}>
                  <Icon size={18} />
                  <span>{label}</span>
                </NavLink>
              ))}
              {discoveryItems.map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} onClick={() => setMobileOpen(false)}>
                  <Icon size={18} />
                  <span>{label}</span>
                </NavLink>
              ))}
              <NavLink to="/conta" onClick={() => setMobileOpen(false)}>
                <Building2 size={18} />
                <span>Conta</span>
              </NavLink>
            </nav>
          </aside>
        </>
      )}

      <aside className="rail" aria-label="Navegação lateral">
        <NavLink className="rail__logo" to="/" aria-label="Allyo Space Início">
          <Logo compact />
        </NavLink>

        <button
          type="button"
          className="rail__create-btn"
          onClick={() => go('/novo-projeto')}
          aria-label="Criar novo projeto"
          title="Criar novo projeto"
        >
          <Plus size={19} />
        </button>

        <button
          type="button"
          className="rail__icon"
          data-rail-trigger
          aria-controls="notifications-panel"
          aria-expanded={openPanel === 'notifications'}
          aria-label={unreadNotifications > 0 ? `Notificações (${unreadNotifications} não lidas)` : 'Notificações'}
          title="Notificações"
          onClick={(e) => togglePanel('notifications', e.currentTarget)}
        >
          <Bell size={19} />
          {unreadNotifications > 0 && <span className="rail__badge">{unreadNotifications}</span>}
        </button>

        <nav className="rail__group" aria-label="Navegação principal">
          {primaryItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `rail__icon${isActive ? ' active' : ''}`}
              aria-label={label}
              title={label}
            >
              <Icon size={19} />
            </NavLink>
          ))}

          <button
            type="button"
            className="rail__icon"
            data-rail-trigger
            aria-controls="more-panel"
            aria-expanded={openPanel === 'more'}
            aria-label="Mais recursos"
            title="Mais"
            onClick={(e) => togglePanel('more', e.currentTarget)}
          >
            <MoreHorizontal size={19} />
          </button>
        </nav>

        <div className="rail__divider" aria-hidden="true" />

        <div className="rail__group" aria-label="Descoberta e automação">
          {discoveryItems.filter((item) => pinned[item.key]).map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => `rail__icon${isActive ? ' active' : ''}`}
              aria-label={label}
              title={label}
            >
              <Icon size={19} />
            </NavLink>
          ))}
        </div>

        <div className="rail__bottom">
          <button
            type="button"
            className="rail__setup-btn"
            data-rail-trigger
            aria-controls="setup-panel"
            aria-expanded={openPanel === 'setup'}
            aria-label={`Concluir configuração (${completedSetupCount} de ${setupSteps.length})`}
            title="Configuração inicial"
            onClick={(e) => togglePanel('setup', e.currentTarget)}
          >
            <Rocket size={15} />
            <span className="rail__setup-track" aria-hidden="true">
              <i style={{ height: `${setupProgressPct}%` }} />
            </span>
            <span>{completedSetupCount}/{setupSteps.length}</span>
          </button>

          <button
            type="button"
            className="rail__icon"
            onClick={() => go('/conta?tab=time')}
            aria-label="Convidar membros"
            title="Convidar membros"
          >
            <UserPlus size={19} />
          </button>

          <NavLink
            to="/conta"
            className={({ isActive }) => `rail__icon${isActive ? ' active' : ''}`}
            aria-label="Conta"
            title="Conta"
          >
            <Building2 size={19} />
          </NavLink>

          <button
            type="button"
            className="rail__icon"
            data-rail-trigger
            aria-controls="account-panel"
            aria-expanded={openPanel === 'account'}
            aria-label="Conta e configurações pessoais"
            title={currentUser?.name || 'Minha Conta'}
            onClick={(e) => togglePanel('account', e.currentTarget)}
          >
            <span className="rail__avatar" style={{ background: currentUser?.avatarColor || '#d7ff70' }}>
              {currentUser?.avatarUrl ? <img src={currentUser.avatarUrl} alt="" /> : initials}
            </span>
          </button>
        </div>
      </aside>

      {openPanel === 'notifications' && (
        <section
          id="notifications-panel"
          className="floating-panel floating-panel--rail floating-panel--top"
          aria-labelledby="notifications-title"
          role="dialog"
        >
          <header className="floating-panel__header">
            <h2 id="notifications-title">Notificações</h2>
            <button type="button" className="floating-panel__quiet" onClick={handleMarkAllRead}>
              Marcar tudo como lido
            </button>
          </header>
          <div className="floating-panel__list">
            {notifications.length === 0 ? (
              <div style={{ padding: '16px 8px', color: '#6b7670', fontSize: 13 }}>
                Nenhuma notificação pendente no momento.
              </div>
            ) : (
              notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="floating-panel__row"
                  onClick={() => go(item.route || '/')}
                >
                  <span className="floating-panel__row-text">
                    <strong>{item.title}</strong>
                    <small>{item.body || 'Atualização do workspace'}</small>
                  </span>
                  {!item.read && <span className="floating-panel__unread-dot" aria-label="Não lida" />}
                </button>
              ))
            )}
          </div>
        </section>
      )}

      {openPanel === 'more' && (
        <section
          id="more-panel"
          className="floating-panel floating-panel--rail floating-panel--mid"
          aria-label="Mais recursos"
          role="dialog"
        >
          <header className="floating-panel__header">
            <h2>Mais recursos</h2>
            <button type="button" className="floating-panel__close" onClick={() => setOpenPanel(null)} aria-label="Fechar menu">
              ×
            </button>
          </header>
          <div className="floating-panel__list">
            {discoveryItems.map(({ key, to, label, icon: Icon }) => {
              const isPinned = pinned[key]
              return (
                <div key={key} className="floating-panel__pin-row">
                  <button type="button" className="floating-panel__row" onClick={() => go(to)}>
                    <span className="floating-panel__row-main">
                      <Icon size={17} />
                      <span>{label}</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="floating-panel__pin-btn"
                    aria-pressed={isPinned}
                    aria-label={isPinned ? `Desafixar ${label}` : `Fixar ${label}`}
                    onClick={() => togglePin(key)}
                  >
                    {isPinned ? <Pin size={14} /> : <PinOff size={14} />}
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
          className="floating-panel floating-panel--rail floating-panel--bottom"
          aria-labelledby="setup-panel-title"
          role="dialog"
        >
          <header className="floating-panel__header">
            <h2 id="setup-panel-title">Conclua sua configuração</h2>
            <button type="button" className="floating-panel__close" onClick={() => setOpenPanel(null)} aria-label="Fechar configuração">
              ×
            </button>
          </header>
          <div className="floating-panel__progress">
            <div className="floating-panel__progress-bar">
              <i style={{ width: `${setupProgressPct}%` }} />
            </div>
            <small>{completedSetupCount} de {setupSteps.length}</small>
          </div>
          <div className="floating-panel__list">
            {setupSteps.map((step) => (
              <button
                key={step.id}
                type="button"
                className="floating-panel__row"
                onClick={() => go(step.route)}
              >
                <span className="floating-panel__row-main">
                  {step.done ? <Check size={16} color="#004c46" /> : <span style={{ width: 14, height: 14, borderRadius: '50%', border: '1.5px solid #96a19b' }} />}
                  <span style={step.done ? { textDecoration: 'line-through', color: '#78847d' } : undefined}>
                    {step.label}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {openPanel === 'account' && (
        <section
          id="account-panel"
          className="floating-panel floating-panel--rail floating-panel--bottom"
          aria-label="Conta e configurações"
          role="dialog"
        >
          <header className="floating-panel__header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="rail__avatar" style={{ background: currentUser?.avatarColor || '#d7ff70' }}>
                {initials}
              </span>
              <div style={{ display: 'grid' }}>
                <strong style={{ fontSize: 13 }}>{currentUser?.name || 'Minha Conta'}</strong>
                <small style={{ fontSize: 11, color: '#6b7670' }}>{workspace?.name || 'Workspace Allyo'}</small>
              </div>
            </div>
            <button type="button" className="floating-panel__close" onClick={() => setOpenPanel(null)} aria-label="Fechar menu da conta">
              ×
            </button>
          </header>

          <div className="allyo-search-input" style={{ width: '100%', marginBottom: 8 }}>
            <input
              type="search"
              value={accountQuery}
              onChange={(e) => setAccountQuery(e.target.value)}
              placeholder="Buscar conta ou atalho"
              aria-label="Buscar atalhos da conta"
            />
          </div>

          <div className="floating-panel__list">
            {[
              { label: workspace?.name || 'Visão da Conta', route: '/conta' },
              { label: 'Créditos e extratos', route: '/conta?tab=creditos' },
              { label: 'Fontes de dados', route: '/conta?tab=fontes' },
              { label: 'Configurações pessoais', route: '/perfil' },
            ]
              .filter((row) => !accountQuery.trim() || row.label.toLowerCase().includes(accountQuery.toLowerCase()))
              .map((row) => (
                <button key={row.route} type="button" className="floating-panel__row" onClick={() => go(row.route)}>
                  <span>{row.label}</span>
                </button>
              ))}
            <button
              type="button"
              className="floating-panel__row"
              style={{ color: '#991b1b' }}
              onClick={() => {
                setOpenPanel(null)
                logout()
              }}
            >
              <span>Sair da sessão</span>
            </button>
          </div>
        </section>
      )}

      <main className="app-main">{children}</main>
    </div>
  )
}

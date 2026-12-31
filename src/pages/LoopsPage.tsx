import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  BarChart3,
  Check,
  Copy,
  Eye,
  Flame,
  Gift,
  Globe,
  Heart,
  History,
  Lightbulb,
  Megaphone,
  MoreHorizontal,
  Newspaper,
  PanelRight,
  Play,
  Plus,
  Rocket,
  Sparkles,
  Star,
  Target,
  Trash2,
  Zap,
} from 'lucide-react'
import { useApp } from '../AppContext'
import { LoopReportFullscreen, extractLoopReport } from '../components/LoopReportViewer'
import { api, type LoopReportAttachment, type LoopRunItem, type WorkspaceLoopItem } from '../services/api'

type Cadence = 'Diário' | 'Semanal' | 'Mensal'

interface LoopVisualPrefs {
  bg: string
  iconId: string
  emoji?: string
  time: string
  weekday: string
  monthlyOrdinal: string
  shareTeam: boolean
}

const ICON_BG_SWATCHES = [
  '#D8E8F8',
  '#F9DBD2',
  '#F7D9E8',
  '#D2EFE3',
  '#E2F2C0',
  '#FDEEC2',
  '#F3EEDB',
  '#E4E7EB',
  '#CFD7D1',
  '#CBD5E1',
  '#1B1D1F',
]

const LOOP_ICONS: Array<{ id: string; label: string; icon: typeof Sparkles }> = [
  { id: 'sparkles', label: 'Faíscas', icon: Sparkles },
  { id: 'zap', label: 'Raio', icon: Zap },
  { id: 'flame', label: 'Fogo', icon: Flame },
  { id: 'heart', label: 'Coração', icon: Heart },
  { id: 'star', label: 'Estrela', icon: Star },
  { id: 'rocket', label: 'Foguete', icon: Rocket },
  { id: 'megaphone', label: 'Megafone', icon: Megaphone },
  { id: 'gift', label: 'Presente', icon: Gift },
  { id: 'chart', label: 'Gráfico', icon: BarChart3 },
  { id: 'eye', label: 'Olho', icon: Eye },
  { id: 'lightbulb', label: 'Ideia', icon: Lightbulb },
  { id: 'target', label: 'Alvo', icon: Target },
  { id: 'news', label: 'Relatório', icon: Newspaper },
  { id: 'globe', label: 'Globo', icon: Globe },
]

const LOOP_EMOJIS = ['✨', '📊', '💡', '🚀', '🎯', '🔥', '📣', '🌍', '📈', '🧠', '⚡', '🗞️']

const WEEKDAYS = [
  { id: 'Su', label: 'Dom', full: 'domingo' },
  { id: 'Mo', label: 'Seg', full: 'segunda-feira' },
  { id: 'Tu', label: 'Ter', full: 'terça-feira' },
  { id: 'We', label: 'Qua', full: 'quarta-feira' },
  { id: 'Th', label: 'Qui', full: 'quinta-feira' },
  { id: 'Fr', label: 'Sex', full: 'sexta-feira' },
  { id: 'Sa', label: 'Sáb', full: 'sábado' },
]

const ORDINALS = [
  { id: 'first', label: 'primeira' },
  { id: 'second', label: 'segunda' },
  { id: 'third', label: 'terceira' },
  { id: 'fourth', label: 'quarta' },
]

const TIME_OPTIONS = ['08:00', '09:00', '10:00', '11:00', '12:00', '14:00', '16:00', '18:00']

function defaultVisualForLoop(loop?: WorkspaceLoopItem | null): LoopVisualPrefs {
  if (!loop) {
    return { bg: '#FDEEC2', iconId: 'sparkles', time: '09:00', weekday: 'Mo', monthlyOrdinal: 'second', shareTeam: true }
  }
  const lower = loop.name.toLowerCase()
  if (/concept|conceito|criativo|ideia|ad/.test(lower)) {
    return { bg: '#E2F2C0', iconId: 'lightbulb', time: '11:18', weekday: 'Fr', monthlyOrdinal: 'second', shareTeam: true }
  }
  return { bg: '#CFD7D1', iconId: 'globe', time: '11:18', weekday: 'Fr', monthlyOrdinal: 'second', shareTeam: true }
}

function loadVisualPrefs(loopId: string, loop?: WorkspaceLoopItem | null): LoopVisualPrefs {
  try {
    const raw = window.localStorage.getItem(`allyo:loop-prefs:${loopId}`)
    if (raw) return { ...defaultVisualForLoop(loop), ...(JSON.parse(raw) as Partial<LoopVisualPrefs>) }
  } catch {
    // ignore
  }
  return defaultVisualForLoop(loop)
}

function saveVisualPrefs(loopId: string, prefs: LoopVisualPrefs) {
  try {
    window.localStorage.setItem(`allyo:loop-prefs:${loopId}`, JSON.stringify(prefs))
  } catch {
    // ignore
  }
}

function formatScheduleHuman(cadence: Cadence, prefs: LoopVisualPrefs) {
  const day = WEEKDAYS.find((d) => d.id === prefs.weekday)?.full || 'segunda-feira'
  const ord = ORDINALS.find((o) => o.id === prefs.monthlyOrdinal)?.label || 'segunda'
  if (cadence === 'Diário') return `Diário · todos os dias às ${prefs.time}`
  if (cadence === 'Semanal') return `Semanal · toda ${day} às ${prefs.time}`
  return `Mensal · ${ord} ${day} às ${prefs.time}`
}

function formatRunDate(iso?: string | null) {
  if (!iso) return 'Agora'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }) + ', ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

function parseRunReport(run: LoopRunItem): LoopReportAttachment | null {
  if (!run.reportPayload) return null
  try {
    const parsed = JSON.parse(run.reportPayload) as Record<string, unknown>
    if (parsed && parsed.kind === 'loop_report') return parsed as unknown as LoopReportAttachment
    if (parsed && parsed.report && typeof parsed.report === 'object' && (parsed.report as { kind?: string }).kind === 'loop_report') {
      return parsed.report as LoopReportAttachment
    }
    const extracted = extractLoopReport([parsed])
    if (extracted) return extracted
  } catch {
    // ignore
  }
  return null
}

function parseRunInboxThreadId(run: LoopRunItem): string | null {
  if (run.inboxThreadId) return run.inboxThreadId
  if (!run.reportPayload) return null
  try {
    const parsed = JSON.parse(run.reportPayload) as { inboxThreadId?: string }
    if (parsed?.inboxThreadId) return parsed.inboxThreadId
  } catch {
    // ignore
  }
  return null
}

function SupersideSwitch({
  checked,
  onChange,
  ariaLabel,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  ariaLabel: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      className={`ss-loops-switch${checked ? ' is-on' : ''}`}
      onClick={(e) => {
        e.stopPropagation()
        onChange(!checked)
      }}
    >
      <span className="ss-loops-switch__thumb">
        {checked && <Check size={9} strokeWidth={3} />}
      </span>
    </button>
  )
}

export function LoopsPage() {
  const navigate = useNavigate()
  const { id: routeLoopId } = useParams<{ id?: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const { currentUser, workspace, notify } = useApp()

  const isNewMode = routeLoopId === 'new'
  const isDetailMode = Boolean(routeLoopId)

  const [loops, setLoops] = useState<WorkspaceLoopItem[]>([])
  const [defaultTimezone, setDefaultTimezone] = useState('America/Sao_Paulo')
  const [loading, setLoading] = useState(true)
  const [refreshTick, setRefreshTick] = useState(0)
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(true)
  const [runningLoopId, setRunningLoopId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [viewingReport, setViewingReport] = useState<LoopReportAttachment | null>(null)

  // Icon picker popover
  const [iconPickerOpen, setIconPickerOpen] = useState(false)
  const [iconPickerTab, setIconPickerTab] = useState<'icon' | 'emoji'>('icon')

  // Editable form state keyed by current routeLoopId
  const [draftState, setDraftState] = useState<{
    key: string
    name: string
    cadence: Cadence
    prompt: string
    prefs: LoopVisualPrefs
    dirty: boolean
  } | null>(null)
  const [inviteQuery, setInviteQuery] = useState('')

  useEffect(() => {
    let active = true
    api.getLoops()
      .then((res) => {
        if (!active) return
        setLoops(res.loops || [])
        if (res.defaultTimezone) setDefaultTimezone(res.defaultTimezone)
        setLoading(false)
      })
      .catch(() => {
        if (!active) return
        setLoops([])
        setLoading(false)
      })
    return () => { active = false }
  }, [refreshTick])

  const activeLoop = useMemo(
    () => (!isNewMode && routeLoopId ? loops.find((l) => l.id === routeLoopId) || null : null),
    [loops, routeLoopId, isNewMode],
  )

  const currentDraftKey = isNewMode ? 'new' : (activeLoop?.id || '')
  const baseDraft = useMemo(() => {
    if (isNewMode) {
      return {
        key: 'new',
        name: '',
        cadence: 'Semanal' as Cadence,
        prompt: '',
        prefs: defaultVisualForLoop(null),
        dirty: false,
      }
    }
    if (activeLoop) {
      return {
        key: activeLoop.id,
        name: activeLoop.name,
        cadence: activeLoop.cadence,
        prompt: activeLoop.prompt || activeLoop.description || '',
        prefs: loadVisualPrefs(activeLoop.id, activeLoop),
        dirty: false,
      }
    }
    return {
      key: '',
      name: '',
      cadence: 'Semanal' as Cadence,
      prompt: '',
      prefs: defaultVisualForLoop(null),
      dirty: false,
    }
  }, [isNewMode, activeLoop])

  const effectiveDraft = draftState && draftState.key === currentDraftKey ? draftState : baseDraft
  const draftName = effectiveDraft.name
  const draftCadence = effectiveDraft.cadence
  const draftPrompt = effectiveDraft.prompt
  const draftPrefs = effectiveDraft.prefs
  const dirty = effectiveDraft.dirty

  const patchDraft = (patch: Partial<{ name: string; cadence: Cadence; prompt: string; prefs: LoopVisualPrefs; dirty: boolean }>) => {
    setDraftState({
      ...effectiveDraft,
      ...patch,
      key: currentDraftKey,
      dirty: patch.dirty ?? true,
    })
  }

  useEffect(() => {
    const closeMenus = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      if (!target?.closest('.ss-loops-menu-anchor')) setOpenMenuId(null)
      if (!target?.closest('.ss-loops-icon-picker-anchor')) setIconPickerOpen(false)
    }
    document.addEventListener('mousedown', closeMenus)
    return () => document.removeEventListener('mousedown', closeMenus)
  }, [])

  const renderLoopBadge = (prefs: LoopVisualPrefs, size: 'sm' | 'lg' = 'sm') => {
    const isDark = prefs.bg.toLowerCase() === '#1b1d1f'
    const iconEntry = LOOP_ICONS.find((i) => i.id === prefs.iconId) || LOOP_ICONS[0]
    const IconComp = iconEntry.icon
    return (
      <span
        className={`ss-loops-icon-badge is-${size}`}
        style={{ background: prefs.bg, color: isDark ? '#ffffff' : '#1b1d1f' }}
      >
        {prefs.emoji ? (
          <span>{prefs.emoji}</span>
        ) : (
          <IconComp size={size === 'lg' ? 20 : 14} strokeWidth={1.7} />
        )}
      </span>
    )
  }

  const handleToggleActive = async (loop: WorkspaceLoopItem, nextOn: boolean) => {
    const nextStatus = nextOn ? 'ativo' : 'pausado'
    setLoops((prev) => prev.map((l) => (l.id === loop.id ? { ...l, status: nextStatus } : l)))
    try {
      await api.updateLoop(loop.id, { status: nextStatus })
      notify(nextOn ? `"${loop.name}" ativado no cronograma.` : `"${loop.name}" pausado.`)
    } catch {
      setRefreshTick((t) => t + 1)
      notify('Não foi possível alterar o status do loop.')
    }
  }

  const handleDuplicate = async (loop: WorkspaceLoopItem) => {
    setOpenMenuId(null)
    try {
      const created = await api.createLoop({
        name: `${loop.name} (cópia)`,
        description: loop.description,
        prompt: loop.prompt || loop.description || loop.name,
        cadence: loop.cadence,
        timezone: loop.timezone || defaultTimezone,
        sourceType: loop.sourceType || 'external_ads',
        brandId: loop.brandId,
      })
      saveVisualPrefs(created.id, loadVisualPrefs(loop.id, loop))
      notify(`Loop "${created.name}" duplicado!`)
      setRefreshTick((t) => t + 1)
    } catch {
      notify('Não foi possível duplicar o loop.')
    }
  }

  const handleDelete = async (loop: WorkspaceLoopItem) => {
    setOpenMenuId(null)
    try {
      await api.deleteLoop(loop.id)
      notify(`Loop "${loop.name}" excluído.`)
      setLoops((prev) => prev.filter((l) => l.id !== loop.id))
      if (routeLoopId === loop.id) navigate('/loops')
    } catch {
      notify('Não foi possível excluir o loop.')
    }
  }

  const handleOpenRun = async (run: LoopRunItem) => {
    const parsedReport = parseRunReport(run)
    if (parsedReport) {
      setViewingReport(parsedReport)
      return
    }
    const runThreadId = parseRunInboxThreadId(run)
    if (!runThreadId) return
    try {
      const res = await api.getInboxThreadMessages(runThreadId)
      for (let i = res.messages.length - 1; i >= 0; i -= 1) {
        const report = extractLoopReport(res.messages[i].attachments)
        if (report) {
          setViewingReport(report)
          return
        }
      }
      navigate(`/inbox?thread=${encodeURIComponent(runThreadId)}`)
    } catch {
      navigate(`/inbox?thread=${encodeURIComponent(runThreadId)}`)
    }
  }

  useEffect(() => {
    if (searchParams.get('openLatest') !== '1') return
    if (!activeLoop || activeLoop.runs.length === 0) return
    setSearchParams({}, { replace: true })
    void handleOpenRun(activeLoop.runs[0])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeLoop?.id, activeLoop?.runs?.length, searchParams])

  const handleRunNow = async (loop: WorkspaceLoopItem) => {
    setRunningLoopId(loop.id)
    try {
      await api.runLoop(loop.id)
      notify(`Execução de "${loop.name}" concluída e publicada!`)
      setRefreshTick((t) => t + 1)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Falha ao executar o loop.')
    } finally {
      setRunningLoopId(null)
    }
  }

  const handleSaveSettings = async () => {
    if (!draftName.trim()) return
    setSaving(true)
    try {
      if (isNewMode) {
        const created = await api.createLoop({
          name: draftName.trim(),
          description: draftPrompt.trim().slice(0, 160),
          prompt: draftPrompt.trim() || `Gerar relatório recorrente para ${draftName.trim()}.`,
          cadence: draftCadence,
          timezone: defaultTimezone,
          sourceType: 'external_ads',
        })
        saveVisualPrefs(created.id, draftPrefs)
        notify(`Loop "${created.name}" criado!`)
        setRefreshTick((t) => t + 1)
        navigate(`/loops/${created.id}`, { replace: true })
      } else if (activeLoop) {
        await api.updateLoop(activeLoop.id, {
          name: draftName.trim(),
          cadence: draftCadence,
          prompt: draftPrompt.trim() || activeLoop.prompt,
        })
        saveVisualPrefs(activeLoop.id, draftPrefs)
        notify('Configurações do loop salvas!')
        setDraftState(null)
        setRefreshTick((t) => t + 1)
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Não foi possível salvar o loop.')
    } finally {
      setSaving(false)
    }
  }

  const ownerName = currentUser?.name || 'Você'
  const ownerInitials = ownerName.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()
  const timezoneLabel = defaultTimezone === 'America/Sao_Paulo' ? 'Horário de Brasília' : defaultTimezone

  return (
    <div className="ss-loops-outer">
      <div className="ss-loops-card">
        {!isDetailMode ? (
          /* ─── 1. MAIN /loops LIST VIEW ─── */
          <>
            <header className="ss-loops-header">
              <h1>Loops</h1>
              <button type="button" className="ss-loops-new-btn" onClick={() => navigate('/loops/new')}>
                <Plus size={16} strokeWidth={2} />
                <span>Novo loop</span>
              </button>
            </header>

            <div className="ss-loops-scroller">
              {loading ? (
                <div className="ss-loops-empty-center">
                  <p>Carregando loops...</p>
                </div>
              ) : loops.length === 0 ? (
                <div className="ss-loops-empty-center">
                  <span className="ss-loops-empty-icon"><History size={18} strokeWidth={1.6} /></span>
                  <strong>Nenhum loop configurado ainda</strong>
                  <p>Crie um loop recorrente para receber relatórios de mercado, concorrentes ou conceitos criativos automaticamente.</p>
                  <button type="button" className="ss-loops-new-btn" style={{ marginTop: 12 }} onClick={() => navigate('/loops/new')}>
                    <Plus size={16} /> Novo loop
                  </button>
                </div>
              ) : (
                <table className="ss-loops-table">
                  <thead>
                    <tr>
                      <th className="col-name">Nome</th>
                      <th className="col-schedule">Agenda</th>
                      <th className="col-shared">Compartilhado</th>
                      <th className="col-on">Ativo</th>
                      <th className="col-actions" aria-label="Ações" />
                    </tr>
                  </thead>
                  <tbody>
                    {loops.map((loop) => {
                      const prefs = loadVisualPrefs(loop.id, loop)
                      const menuOpen = openMenuId === loop.id
                      return (
                        <tr
                          key={loop.id}
                          className={`ss-loops-row${menuOpen ? ' is-menu-open' : ''}`}
                          onClick={() => navigate(`/loops/${loop.id}`)}
                        >
                          <td className="col-name">
                            <div className="ss-loops-name-cell">
                              {renderLoopBadge(prefs, 'sm')}
                              <span className="ss-loops-row-link">{loop.name}</span>
                            </div>
                          </td>
                          <td className="col-schedule">{formatScheduleHuman(loop.cadence, prefs)}</td>
                          <td className="col-shared">{prefs.shareTeam ? 'Time' : 'Somente eu'}</td>
                          <td className="col-on">
                            <SupersideSwitch
                              checked={loop.status === 'ativo'}
                              onChange={(next) => void handleToggleActive(loop, next)}
                              ariaLabel={`Ativar ou pausar ${loop.name}`}
                            />
                          </td>
                          <td className="col-actions" onClick={(e) => e.stopPropagation()}>
                            <div className="ss-loops-menu-anchor">
                              <button
                                type="button"
                                className={`ss-loops-more-btn${menuOpen ? ' is-open' : ''}`}
                                aria-label={`Ações para ${loop.name}`}
                                aria-expanded={menuOpen}
                                onClick={() => setOpenMenuId(menuOpen ? null : loop.id)}
                              >
                                <MoreHorizontal size={16} />
                              </button>
                              {menuOpen && (
                                <div className="ss-loops-popover" role="menu">
                                  <button type="button" role="menuitem" onClick={() => void handleDuplicate(loop)}>
                                    <Copy size={14} /> Duplicar
                                  </button>
                                  <button type="button" role="menuitem" className="is-danger" onClick={() => void handleDelete(loop)}>
                                    <Trash2 size={14} /> Excluir
                                  </button>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </>
        ) : (
          /* ─── 2. LOOP DETAIL (/loops/:id) & NEW LOOP (/loops/new) ─── */
          <>
            <header className="ss-loops-detail-topbar">
              <div className="ss-loops-detail-topbar__left">
                <nav className="ss-loops-breadcrumb">
                  <button type="button" onClick={() => navigate('/loops')}>Loops</button>
                  <span>›</span>
                  <h1>{isNewMode ? 'Novo loop' : (activeLoop?.name || 'Loop')}</h1>
                </nav>
                {!isNewMode && activeLoop && (
                  <div className="ss-loops-menu-anchor">
                    <button
                      type="button"
                      className="ss-loops-more-btn is-always-visible"
                      aria-label="Opções do loop"
                      onClick={() => setOpenMenuId(openMenuId === 'detail-top' ? null : 'detail-top')}
                    >
                      <MoreHorizontal size={16} />
                    </button>
                    {openMenuId === 'detail-top' && (
                      <div className="ss-loops-popover is-left" role="menu">
                        <button type="button" role="menuitem" onClick={() => void handleDuplicate(activeLoop)}>
                          <Copy size={14} /> Duplicar
                        </button>
                        <button type="button" role="menuitem" className="is-danger" onClick={() => void handleDelete(activeLoop)}>
                          <Trash2 size={14} /> Excluir
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {!isNewMode && activeLoop && (
                <div className="ss-loops-detail-topbar__right">
                  <span>No cronograma</span>
                  <SupersideSwitch
                    checked={activeLoop.status === 'ativo'}
                    onChange={(next) => void handleToggleActive(activeLoop, next)}
                    ariaLabel="No cronograma"
                  />
                </div>
              )}
            </header>

            <div className="ss-loops-detail-body">
              {/* Left Column: Runs Feed */}
              <div className="ss-loops-runs-col">
                <div className="ss-loops-runs-subhead">
                  <h2>Execuções</h2>
                  <div className="ss-loops-runs-subhead__right">
                    {!isNewMode && activeLoop && (
                      <button
                        type="button"
                        className="ss-loops-run-now-btn"
                        disabled={runningLoopId === activeLoop.id}
                        onClick={() => void handleRunNow(activeLoop)}
                      >
                        <Play size={12} fill="currentColor" />
                        {runningLoopId === activeLoop.id ? 'Executando...' : 'Executar agora'}
                      </button>
                    )}
                    <button
                      type="button"
                      className={`ss-loops-panel-toggle${settingsOpen ? ' is-active' : ''}`}
                      title={settingsOpen ? 'Ocultar configurações do loop' : 'Mostrar configurações do loop'}
                      aria-label={settingsOpen ? 'Ocultar configurações do loop' : 'Mostrar configurações do loop'}
                      onClick={() => setSettingsOpen((o) => !o)}
                    >
                      <PanelRight size={16} />
                    </button>
                  </div>
                </div>

                {isNewMode || !activeLoop || (activeLoop.runs.length === 0 && runningLoopId !== activeLoop.id) ? (
                  <div className="ss-loops-empty-center">
                    <span className="ss-loops-empty-icon"><History size={18} strokeWidth={1.6} /></span>
                    <strong>As execuções aparecem aqui</strong>
                    <p>Salve o loop e ele rodará conforme a agenda. Cada execução e o relatório gerado aparecerão aqui.</p>
                  </div>
                ) : (
                  <div className="ss-loops-runs-list">
                    {runningLoopId === activeLoop.id && (
                      <article className="ss-loops-run-row is-generating" aria-live="polite" aria-busy="true">
                        <div className="ss-loops-run-row__text">
                          <span className="ss-loops-gen-status">
                            <span className="ss-loops-gen-dot" aria-hidden="true" />
                            Gerando relatório agora...
                          </span>
                          <div className="ss-loops-skel-line is-title" />
                          <div className="ss-loops-skel-line is-sub" />
                          <small className="ss-loops-gen-hint">
                            Consultando Brand Brain, concorrentes na Meta Ad Library e estruturando a análise...
                          </small>
                        </div>
                        <div className="ss-loops-run-thumb is-skeleton" aria-hidden="true">
                          <span className="ss-loops-skel-dots">
                            <i />
                            <i />
                            <i />
                          </span>
                        </div>
                      </article>
                    )}
                    {activeLoop.runs.map((run) => {
                      const parsedReport = parseRunReport(run)
                      const runTitle = parsedReport?.card?.headline || activeLoop.name
                      const runSummary = run.summary || parsedReport?.summaryParagraphs?.[0] || 'Relatório gerado automaticamente pelo loop.'
                      return (
                        <article
                          key={run.id}
                          className="ss-loops-run-row"
                          style={{ cursor: 'pointer' }}
                          onClick={() => void handleOpenRun(run)}
                        >
                          <div className="ss-loops-run-row__text">
                            <time>{formatRunDate(run.finishedAt || run.startedAt || run.createdAt)}</time>
                            <button type="button" className="ss-loops-run-title">
                              {runTitle}
                            </button>
                            <p>{runSummary}</p>
                          </div>
                          <div className="ss-loops-run-thumb" aria-hidden="true">
                            <small>{parsedReport?.card?.eyebrow || 'RELATÓRIO · IA'}</small>
                            <strong>{runTitle}</strong>
                          </div>
                        </article>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Right Column: Loop Settings Sidebar (360px) */}
              {settingsOpen && (
                <aside className="ss-loops-settings-col" aria-label="Configurações do loop">
                  {/* Identity Header */}
                  <div className="ss-loops-identity-row">
                    <div className="ss-loops-icon-picker-anchor">
                      <button
                        type="button"
                        className="ss-loops-change-icon-btn"
                        title="Alterar ícone"
                        aria-label="Alterar ícone"
                        onClick={() => setIconPickerOpen((o) => !o)}
                      >
                        {renderLoopBadge(draftPrefs, 'lg')}
                      </button>
                      {iconPickerOpen && (
                        <div className="ss-loops-icon-picker">
                          <span className="ss-loops-picker-label">Fundo</span>
                          <div className="ss-loops-bg-swatches">
                            {ICON_BG_SWATCHES.map((hex) => (
                              <button
                                key={hex}
                                type="button"
                                className={draftPrefs.bg === hex ? 'is-selected' : ''}
                                style={{ background: hex }}
                                aria-label={`Cor ${hex}`}
                                onClick={() => {
                                  patchDraft({ prefs: { ...draftPrefs, bg: hex } })
                                }}
                              />
                            ))}
                          </div>
                          <div className="ss-loops-picker-tabs">
                            <button
                              type="button"
                              className={iconPickerTab === 'emoji' ? 'is-active' : ''}
                              onClick={() => setIconPickerTab('emoji')}
                            >
                              Emoji
                            </button>
                            <button
                              type="button"
                              className={iconPickerTab === 'icon' ? 'is-active' : ''}
                              onClick={() => setIconPickerTab('icon')}
                            >
                              Ícone
                            </button>
                          </div>
                          {iconPickerTab === 'icon' ? (
                            <div className="ss-loops-picker-grid">
                              {LOOP_ICONS.map(({ id, label, icon: IconComp }) => (
                                <button
                                  key={id}
                                  type="button"
                                  title={label}
                                  className={!draftPrefs.emoji && draftPrefs.iconId === id ? 'is-selected' : ''}
                                  onClick={() => {
                                    patchDraft({ prefs: { ...draftPrefs, iconId: id, emoji: undefined } })
                                    setIconPickerOpen(false)
                                  }}
                                >
                                  <IconComp size={16} />
                                </button>
                              ))}
                            </div>
                          ) : (
                            <div className="ss-loops-picker-grid">
                              {LOOP_EMOJIS.map((em) => (
                                <button
                                  key={em}
                                  type="button"
                                  className={draftPrefs.emoji === em ? 'is-selected' : ''}
                                  onClick={() => {
                                    patchDraft({ prefs: { ...draftPrefs, emoji: em } })
                                    setIconPickerOpen(false)
                                  }}
                                >
                                  {em}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <input
                      className="ss-loops-name-input"
                      autoFocus={isNewMode}
                      value={draftName}
                      onChange={(e) => patchDraft({ name: e.target.value })}
                      placeholder="Nome do loop"
                    />
                  </div>

                  {/* Schedule Section */}
                  <div className="ss-loops-field-block">
                    <span className="ss-loops-field-label">Agenda</span>
                    <div className="ss-loops-setting-card">
                      <div className="ss-loops-sched-row">
                        <span>Executar</span>
                        <select
                          value={draftCadence}
                          onChange={(e) => patchDraft({ cadence: e.target.value as Cadence })}
                        >
                          <option value="Diário">Diário</option>
                          <option value="Semanal">Semanal</option>
                          <option value="Mensal">Mensal</option>
                        </select>
                        <span>às</span>
                      </div>

                      <div className="ss-loops-sched-row">
                        <select
                          style={{ width: '100%' }}
                          value={draftPrefs.time}
                          onChange={(e) => patchDraft({ prefs: { ...draftPrefs, time: e.target.value } })}
                        >
                          {TIME_OPTIONS.map((t) => <option key={t} value={t}>{t}</option>)}
                        </select>
                      </div>

                      <small className="ss-loops-tz">{timezoneLabel}</small>

                      {draftCadence === 'Semanal' && (
                        <div className="ss-loops-weekdays-wrap">
                          <span>em</span>
                          <div className="ss-loops-weekdays" role="radiogroup" aria-label="Dia da semana">
                            {WEEKDAYS.map((d) => (
                              <button
                                key={d.id}
                                type="button"
                                role="radio"
                                aria-checked={draftPrefs.weekday === d.id}
                                className={draftPrefs.weekday === d.id ? 'is-active' : ''}
                                onClick={() => patchDraft({ prefs: { ...draftPrefs, weekday: d.id } })}
                              >
                                {d.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {draftCadence === 'Mensal' && (
                        <div className="ss-loops-sched-row is-wrap">
                          <span>na</span>
                          <select
                            value={draftPrefs.monthlyOrdinal}
                            onChange={(e) => patchDraft({ prefs: { ...draftPrefs, monthlyOrdinal: e.target.value } })}
                          >
                            {ORDINALS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                          </select>
                          <select
                            value={draftPrefs.weekday}
                            onChange={(e) => patchDraft({ prefs: { ...draftPrefs, weekday: e.target.value } })}
                          >
                            {WEEKDAYS.map((d) => <option key={d.id} value={d.id}>{d.full}</option>)}
                          </select>
                          <span>de cada mês</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Instructions Section */}
                  <div className="ss-loops-field-block">
                    <span className="ss-loops-field-label">Instruções</span>
                    <textarea
                      className="ss-loops-textarea"
                      value={draftPrompt}
                      onChange={(e) => patchDraft({ prompt: e.target.value })}
                      placeholder="Por exemplo, revise os resultados de anúncios da última semana, sinalize criativos com fadiga e sugira o que ajustar..."
                    />
                  </div>

                  {/* Shared With Section */}
                  <div className="ss-loops-field-block">
                    <span className="ss-loops-field-label">Compartilhado com</span>
                    <small className="ss-loops-field-help">
                      Eles veem as execuções na Home e recebem cada relatório por e-mail.
                    </small>
                    <div className="ss-loops-setting-card">
                      <div className="ss-loops-share-team-row">
                        <div>
                          <strong>Todos em {workspace?.name || 'sua conta'}</strong>
                          <small>Todos no time veem as execuções na Home. Apenas as pessoas abaixo recebem por e-mail.</small>
                        </div>
                        <SupersideSwitch
                          checked={draftPrefs.shareTeam}
                          onChange={(next) => patchDraft({ prefs: { ...draftPrefs, shareTeam: next } })}
                          ariaLabel="Compartilhar com todos do time"
                        />
                      </div>

                      <div className="ss-loops-owner-row">
                        <span className="ss-loops-owner-avatar">{ownerInitials}</span>
                        <strong>{ownerName}</strong>
                        <small>Proprietário</small>
                      </div>

                      <input
                        className="ss-loops-add-people"
                        value={inviteQuery}
                        onChange={(e) => setInviteQuery(e.target.value)}
                        placeholder="Adicionar pessoas…"
                      />
                    </div>
                  </div>

                  {/* Footer Actions */}
                  <div className="ss-loops-settings-foot">
                    <button
                      type="button"
                      className="ss-loops-cancel-pill"
                      onClick={() => {
                        if (isNewMode) navigate('/loops')
                        else setDraftState(null)
                      }}
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      className="ss-loops-save-pill"
                      disabled={saving || !draftName.trim() || (!isNewMode && !dirty)}
                      onClick={() => void handleSaveSettings()}
                    >
                      {saving ? 'Salvando...' : 'Salvar'}
                    </button>
                  </div>
                </aside>
              )}
            </div>
          </>
        )}
      </div>

      {viewingReport && (
        <LoopReportFullscreen
          report={viewingReport}
          threadTitle={activeLoop?.name || 'Relatório de Loop'}
          onClose={() => setViewingReport(null)}
          onShare={() => {
            void navigator.clipboard?.writeText(window.location.href)
            notify('Link do relatório copiado!')
          }}
          onCreateProject={(_conceptTitle, promptText) => {
            setViewingReport(null)
            navigate('/inbox', { state: { initialPrompt: promptText } })
          }}
        />
      )}
    </div>
  )
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  AtSign,
  BarChart3,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  Image as ImageIcon,
  Link2,
  Loader2,
  Mic,
  Palette,
  Paperclip,
  Plus,
  Sparkles,
  X,
} from 'lucide-react'
import { useApp, type ProjectWithTasks } from '../AppContext'
import { figmaAsset } from '../assets/figma'
import { StatusPill } from '../components/StatusPill'
import { AllyoBriefStudio } from '../components/briefStudio/AllyoBriefStudio'
import { useSpeechToText } from '../components/briefStudio/useSpeechToText'
import { api, type CatalogProduct, type ClientDashboardSummary, type DataSourceConnectionItem } from '../services/api'

type AssetName = Parameters<typeof figmaAsset>[0]
type HomePopoverId = 'credits' | 'add' | 'sources' | 'create' | 'brief' | 'analyze' | null
type AddViewId = 'main' | 'brand' | 'people'

const recentTimestamp = (item: { updatedAt?: string; createdAt?: string }) => new Date(item.updatedAt || item.createdAt || 0).getTime() || 0

const BRIEF_FALLBACK_SERVICES: Array<{ code: string; name: string; category: string; credits: number; slaHours: number }> = [
  { code: 'social-post', name: 'Posts e Carrosséis Sociais', category: 'Redes Sociais', credits: 2, slaHours: 48 },
  { code: 'ad-creative', name: 'Criativos para Anúncios', category: 'Performance', credits: 3, slaHours: 48 },
  { code: 'landing-page', name: 'Landing Page de Conversão', category: 'Web & Digital', credits: 6, slaHours: 72 },
  { code: 'video-reels', name: 'Vídeos Curtos e Reels', category: 'Vídeo & Motion', credits: 5, slaHours: 72 },
  { code: 'pitch-deck', name: 'Apresentação e Pitch Deck', category: 'Apresentações', credits: 4, slaHours: 48 },
  { code: 'branding-kit', name: 'Desdobramento de Identidade', category: 'Marca', credits: 4, slaHours: 48 },
]

function FigmaIcon({ asset, className = '' }: { asset: AssetName; className?: string }) {
  return <img className={className} src={figmaAsset(asset)} alt="" />
}

export function HomePage() {
  const { projects, currentUser, account, allyoTeam, brands, members, notify } = useApp()
  const navigate = useNavigate()
  const [prompt, setPrompt] = useState('')
  const [speechBasePrompt, setSpeechBasePrompt] = useState('')
  const [linkedRefProjectId, setLinkedRefProjectId] = useState('')
  const [composerMode, setComposerMode] = useState<string | null>(null)
  const [attachedFileNames, setAttachedFileNames] = useState<string[]>([])
  const [openPopover, setOpenPopover] = useState<HomePopoverId>(null)
  const [addView, setAddView] = useState<AddViewId>('main')
  const [briefPage, setBriefPage] = useState(0)
  const [catalogProducts, setCatalogProducts] = useState<CatalogProduct[]>([])
  const [dataSources, setDataSources] = useState<DataSourceConnectionItem[]>([])
  const [activeStudioPrompt, setActiveStudioPrompt] = useState<string | null>(null)
  const [isLaunchingStudio, setIsLaunchingStudio] = useState(false)
  const [launchStatusText, setLaunchStatusText] = useState('Iniciando o Allyo Brief Studio...')
  const [mentionMatch, setMentionMatch] = useState<{
    triggerStart: number
    cursorEnd: number
    prefix: string
    query: string
  } | null>(null)
  const [mentionIndex, setMentionIndex] = useState(0)
  const [dashboard, setDashboard] = useState<ClientDashboardSummary | null>(null)

  const promptInputRef = useRef<HTMLInputElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const lastPopoverTriggerRef = useRef<HTMLButtonElement | null>(null)

  const handleSpeechTranscript = useCallback(
    (transcript: string, isFinal: boolean) => {
      setPrompt((current) => {
        const base = speechBasePrompt || current
        const separator = base && !base.endsWith(' ') ? ' ' : ''
        const combined = `${base}${separator}${transcript}`
        if (isFinal) {
          setSpeechBasePrompt(combined)
        }
        return combined
      })
    },
    [speechBasePrompt]
  )

  const { isListening, toggleListening, stopListening } = useSpeechToText({
    onTranscript: handleSpeechTranscript,
    onError: (msg) => notify(msg),
  })

  const handleToggleMic = () => {
    if (!isListening) {
      setSpeechBasePrompt(prompt.trim())
    }
    toggleListening()
  }

  const projectTasks = useMemo(() => {
    return projects.flatMap((p) => {
      const pWithTasks = p as ProjectWithTasks
      const list = pWithTasks.tasksList || []
      return list
        .filter((task) => task.status !== 'Concluído' || task.delivery === 'Aguardando aprovação')
        .map((task) => ({ ...task, projectName: p.name, projectId: p.id, reviewDesignId: null as number | null }))
    })
  }, [projects])

  useEffect(() => {
    let active = true
    api.getClientDashboard().then((summary) => {
      if (active) setDashboard(summary)
    }).catch(() => {
      // Fallback para lista de projetos local
    })
    api.getCatalog().then((res) => {
      if (active && res.products) setCatalogProducts(res.products)
    }).catch(() => {
      // Fallback para lista resumida
    })
    api.getDataSources().then((res) => {
      if (active && res.connections) setDataSources(res.connections.filter((c) => c.status === 'conectado'))
    }).catch(() => {
      // Offline / mock fallback
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!openPopover) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setOpenPopover(null)
        setAddView('main')
        lastPopoverTriggerRef.current?.focus()
      }
    }
    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null
      if (!target) return
      if (target.closest('.home-popover') || target.closest('[data-home-trigger]')) return
      setOpenPopover(null)
      setAddView('main')
    }
    window.addEventListener('keydown', handleKeyDown)
    document.addEventListener('mousedown', handleMouseDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('mousedown', handleMouseDown)
    }
  }, [openPopover])

  const toggleHomePopover = (id: Exclude<HomePopoverId, null>, trigger: HTMLButtonElement | null) => {
    if (openPopover === id) {
      setOpenPopover(null)
      setAddView('main')
      return
    }
    lastPopoverTriggerRef.current = trigger
    setAddView('main')
    setOpenPopover(id)
  }

  const tasks = useMemo(() => {
    if (!dashboard || !Array.isArray(dashboard.tasks)) {
      return [...projectTasks].sort((left, right) => recentTimestamp(right) - recentTimestamp(left)).slice(0, 5)
    }
    const liveTasks = new Map(projectTasks.map((task) => [task.id, task]))
    return dashboard.tasks.map((task) => {
      const liveTask = liveTasks.get(task.id)
      return liveTask ? {
        ...task,
        status: liveTask.status,
        delivery: liveTask.delivery,
        team: liveTask.team,
        assignee: liveTask.assignee,
        assigneeName: liveTask.assigneeName,
        assigneeRole: liveTask.assigneeRole,
      } : task
    }).sort((left, right) => recentTimestamp(right) - recentTimestamp(left)).slice(0, 5)
  }, [dashboard, projectTasks])

  const totalTaskCount = dashboard?.metrics?.queueCount ?? projectTasks.length
  const averageRating = dashboard?.metrics?.averageRating ?? null
  const firstName = currentUser?.name ? currentUser.name.split(' ')[0] : 'você'

  const availableCredits = account?.workspace.creditsAvailable ?? 0
  const creditAllowance = account?.workspace.creditAllowance ?? availableCredits
  const creditBank = account?.workspace.creditBank ?? 0
  const creditsUsed = account?.workspace.creditsUsed ?? 0
  const teams = account?.teams ?? []
  const totalCredits = Math.max(1, availableCredits + creditsUsed)
  const percentAvailable = Math.min(100, Math.round((availableCredits / totalCredits) * 100))

  const briefServices = useMemo(() => {
    if (catalogProducts.length > 0) {
      return catalogProducts.slice(0, 18).map((item) => ({
        code: item.code,
        name: item.name,
        category: item.category,
        credits: item.credits.original,
        slaHours: item.slaHours,
      }))
    }
    return BRIEF_FALLBACK_SERVICES
  }, [catalogProducts])

  const briefPageSize = 3
  const briefTotalPages = Math.max(1, Math.ceil(briefServices.length / briefPageSize))
  const safeBriefPage = Math.min(briefPage, briefTotalPages - 1)
  const visibleBriefServices = briefServices.slice(
    safeBriefPage * briefPageSize,
    safeBriefPage * briefPageSize + briefPageSize
  )

  const detectInlineMention = (value: string, cursor: number) => {
    const slice = value.slice(0, cursor)
    const atMatch = slice.match(/(^|\s)@([A-Za-zÀ-ú0-9\s\-_]{0,32})$/)
    if (atMatch) {
      const fullMatch = atMatch[0]
      const leadingSpace = atMatch[1] || ''
      const triggerStart = slice.length - fullMatch.length + leadingSpace.length
      return {
        triggerStart,
        cursorEnd: cursor,
        prefix: '',
        query: (atMatch[2] || '').trim(),
      }
    }

    const phraseMatch = slice.match(
      /\b(projeto|refer[eê]ncia|mesma linha d[eo]|igual ao)\s+([A-Za-zÀ-ú0-9\-_]{1,28})$/i
    )
    if (phraseMatch) {
      const triggerWord = phraseMatch[1]
      const queryPart = phraseMatch[2] || ''
      const triggerStart = slice.length - queryPart.length
      return {
        triggerStart,
        cursorEnd: cursor,
        prefix: `${triggerWord} `,
        query: queryPart.trim(),
      }
    }

    return null
  }

  const handlePromptChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextValue = event.target.value
    const cursor = event.target.selectionStart ?? nextValue.length
    setPrompt(nextValue)

    if (projects.length > 0) {
      const detected = detectInlineMention(nextValue, cursor)
      setMentionMatch(detected)
      setMentionIndex(0)
    } else {
      setMentionMatch(null)
    }

    if (linkedRefProjectId) {
      const linkedProj = projects.find((p) => p.id === linkedRefProjectId)
      if (linkedProj && !nextValue.toLowerCase().includes(linkedProj.name.toLowerCase())) {
        setLinkedRefProjectId('')
      }
    }
  }

  const mentionCandidates = useMemo(() => {
    if (!mentionMatch || projects.length === 0) return []
    const q = mentionMatch.query.toLowerCase()
    return projects
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.service?.toLowerCase().includes(q))
      .slice(0, 5)
  }, [mentionMatch, projects])

  const insertProjectMention = (project: (typeof projects)[number]) => {
    if (!mentionMatch) return
    const before = prompt.slice(0, mentionMatch.triggerStart)
    const after = prompt.slice(mentionMatch.cursorEnd)
    const trailingSpace = after.startsWith(' ') ? '' : ' '
    const nextPrompt = `${before}${project.name}${trailingSpace}${after}`
    setPrompt(nextPrompt)
    setLinkedRefProjectId(project.id)
    setMentionMatch(null)
    window.requestAnimationFrame(() => {
      promptInputRef.current?.focus()
    })
  }

  const appendReferenceToPrompt = (tokenText: string) => {
    setPrompt((curr) => {
      const base = curr.trim()
      return base ? `${base} ${tokenText} ` : `${tokenText} `
    })
    setOpenPopover(null)
    setAddView('main')
    window.requestAnimationFrame(() => {
      promptInputRef.current?.focus()
    })
  }

  const handleTriggerMentionAtCursor = () => {
    const input = promptInputRef.current
    if (!input) return
    const start = input.selectionStart ?? prompt.length
    const before = prompt.slice(0, start)
    const after = prompt.slice(start)
    const needsSpace = before.length > 0 && !before.endsWith(' ')
    const inserted = `${before}${needsSpace ? ' ' : ''}@${after}`
    const nextCursor = start + (needsSpace ? 2 : 1)
    setPrompt(inserted)
    setMentionMatch({
      triggerStart: nextCursor - 1,
      cursorEnd: nextCursor,
      prefix: '',
      query: '',
    })
    setMentionIndex(0)
    window.requestAnimationFrame(() => {
      input.focus()
      input.setSelectionRange(nextCursor, nextCursor)
    })
  }

  const resolvedLinkedProjectId = useMemo(() => {
    if (linkedRefProjectId) return linkedRefProjectId
    const lower = prompt.toLowerCase()
    const matched = projects.find((p) => p.name.length >= 3 && lower.includes(p.name.toLowerCase()))
    return matched?.id || ''
  }, [linkedRefProjectId, projects, prompt])

  const linkedProjectObj = useMemo(
    () => projects.find((p) => p.id === resolvedLinkedProjectId) || null,
    [projects, resolvedLinkedProjectId]
  )

  const launchStudioWithTransition = (targetPrompt: string) => {
    if (isLaunchingStudio) return
    stopListening()
    setMentionMatch(null)
    setOpenPopover(null)
    setIsLaunchingStudio(true)
    setLaunchStatusText('Interpretando sua solicitação...')
    window.setTimeout(() => {
      setLaunchStatusText('Abrindo o Allyo Brief Studio...')
    }, 340)
    window.setTimeout(() => {
      setIsLaunchingStudio(false)
      const modePrefix = composerMode ? `[${composerMode}] ` : ''
      const filesSuffix = attachedFileNames.length > 0 ? ` (Anexos: ${attachedFileNames.join(', ')})` : ''
      setActiveStudioPrompt(`${modePrefix}${targetPrompt}${filesSuffix}`)
    }, 680)
  }

  const submitPrompt = (event: React.FormEvent) => {
    event.preventDefault()
    if (!prompt.trim() || isLaunchingStudio) return
    launchStudioWithTransition(prompt.trim())
  }

  const handlePromptKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (mentionMatch && mentionCandidates.length > 0) {
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        setMentionIndex((prev) => (prev + 1) % mentionCandidates.length)
        return
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault()
        setMentionIndex((prev) => (prev - 1 + mentionCandidates.length) % mentionCandidates.length)
        return
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault()
        insertProjectMention(mentionCandidates[mentionIndex] || mentionCandidates[0])
        return
      }
      if (event.key === 'Escape') {
        event.preventDefault()
        setMentionMatch(null)
        return
      }
    }
  }

  return (
    <div className="page home-page" data-node-id="1:16">
      {activeStudioPrompt && (
        <AllyoBriefStudio
          initialPrompt={activeStudioPrompt}
          linkedProjectId={resolvedLinkedProjectId || undefined}
          onClose={() => setActiveStudioPrompt(null)}
        />
      )}

      <section className={`home-hero ${isLaunchingStudio ? 'is-launching' : ''}`} data-node-id="9:12">
        <div className="home-hero__topbar">
          <button className="home-catalog-link" onClick={() => navigate('/novo-projeto')}>
            Briefing do catálogo
            <FigmaIcon asset="home.imgEvaDiagonalArrowRightUpFill" />
          </button>

          <div className="home-anchor-wrap">
            <button
              type="button"
              className="home-credits-pill"
              data-home-trigger
              aria-controls="credits-panel"
              aria-expanded={openPopover === 'credits'}
              aria-label={`Créditos disponíveis: ${availableCredits} de ${totalCredits}`}
              onClick={(e) => toggleHomePopover('credits', e.currentTarget)}
            >
              <span
                className="home-credits-pill__ring"
                style={{
                  background: `conic-gradient(#d0f08e ${percentAvailable}%, rgba(255,255,255,0.22) 0)`,
                }}
                aria-hidden="true"
              />
              <span className="home-credits-pill__meta">
                <small>Créditos</small>
                <strong>{availableCredits} disp.</strong>
              </span>
              <ChevronDown size={15} />
            </button>

            {openPopover === 'credits' && (
              <section id="credits-panel" className="home-popover home-popover--right" aria-labelledby="credits-popover-title" role="dialog">
                <header className="floating-panel__header">
                  <h2 id="credits-popover-title">Saldo e Créditos</h2>
                  <button type="button" className="floating-panel__close" onClick={() => setOpenPopover(null)} aria-label="Fechar resumo de créditos">
                    ×
                  </button>
                </header>
                <div style={{ display: 'grid', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                    <strong style={{ fontSize: 24 }}>{availableCredits}</strong>
                    <span style={{ color: '#616d66', fontSize: 13 }}>de {creditAllowance} créditos do ciclo</span>
                  </div>
                  <div className="floating-panel__progress-bar">
                    <i style={{ width: `${percentAvailable}%` }} />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#53605a' }}>
                    <span>Usados no ciclo: <strong>{creditsUsed}</strong></span>
                    <span>Banco acumulado: <strong>{creditBank}</strong></span>
                  </div>
                  <button
                    type="button"
                    className="primary-button"
                    style={{ width: '100%', justifyContent: 'center' }}
                    onClick={() => navigate('/conta?tab=creditos')}
                  >
                    Ver extrato e adquirir pacotes
                  </button>
                </div>
              </section>
            )}
          </div>
        </div>

        <div className="home-hero__content">
          <h1>Vamos arrasar nessa campanha, {firstName}.</h1>

          <div className="prompt-box-wrap">
            <form
              className={`prompt-box ${isListening ? 'is-listening' : ''} ${isLaunchingStudio ? 'is-submitting' : ''}`}
              onSubmit={submitPrompt}
            >
              <button
                type="button"
                className="prompt-mention-trigger"
                data-home-trigger
                aria-controls="add-panel"
                aria-expanded={openPopover === 'add'}
                aria-label="Adicionar recursos ao prompt"
                title="Adicionar ao prompt"
                onClick={(e) => toggleHomePopover('add', e.currentTarget)}
              >
                {openPopover === 'add' ? <X size={17} /> : <Plus size={18} />}
              </button>

              {composerMode && (
                <button
                  type="button"
                  className="composer-mode-chip"
                  onClick={() => setComposerMode(null)}
                  aria-label={`Remover modo ${composerMode}`}
                >
                  <span>{composerMode}</span>
                  <X size={12} />
                </button>
              )}

              <input
                ref={promptInputRef}
                value={prompt}
                onChange={handlePromptChange}
                onKeyDown={handlePromptKeyDown}
                placeholder={
                  isListening
                    ? 'Ouvindo você... pode falar o que precisa para a campanha'
                    : 'O que eu posso fazer por você? (use @ para citar um projeto)'
                }
                aria-label="Converse com a Allyo"
              />

              {linkedProjectObj && (
                <span className="prompt-inline-project-badge" title={`Projeto referenciado: ${linkedProjectObj.name}`}>
                  <Link2 size={12} />
                  {linkedProjectObj.name}
                </span>
              )}

              <button
                type="button"
                className="composer-sources-btn"
                data-home-trigger
                aria-controls="sources-panel"
                aria-expanded={openPopover === 'sources'}
                onClick={(e) => toggleHomePopover('sources', e.currentTarget)}
              >
                <span>Fontes{dataSources.length > 0 ? ` (${dataSources.length})` : ''}</span>
                <ChevronDown size={13} />
              </button>

              {projects.length > 0 && (
                <button
                  type="button"
                  className="prompt-mention-trigger"
                  onClick={handleTriggerMentionAtCursor}
                  title="Referenciar um projeto existente no meio do texto (@)"
                  aria-label="Referenciar projeto"
                >
                  <AtSign size={17} strokeWidth={2} />
                </button>
              )}

              <button
                type="button"
                className={`prompt-mic ${isListening ? 'is-active' : ''}`}
                onClick={handleToggleMic}
                title={isListening ? 'Parar gravação de voz' : 'Falar por voz (transcrição automática)'}
                aria-label="Usar microfone"
              >
                <Mic size={19} strokeWidth={2} />
              </button>

              <button
                type="submit"
                className="prompt-send"
                disabled={!prompt.trim() || isLaunchingStudio}
                aria-label="Enviar"
              >
                {isLaunchingStudio ? (
                  <span className="prompt-send__spinner">
                    <Loader2 size={18} className="spin" />
                  </span>
                ) : (
                  <FigmaIcon asset="home.imgFrame1410119641" />
                )}
              </button>
            </form>

            {openPopover === 'add' && (
              <section id="add-panel" className="home-popover home-popover--left" aria-label="Adicionar ao prompt" role="dialog">
                {addView === 'main' && (
                  <div className="floating-panel__list">
                    <button type="button" className="floating-panel__row" onClick={() => { setComposerMode('Elaborar briefing'); setOpenPopover(null) }}>
                      <span className="floating-panel__row-main"><FileText size={16} /><span>Elaborar briefing</span></span>
                    </button>
                    <button type="button" className="floating-panel__row" onClick={() => { setComposerMode('Criar ativo'); setOpenPopover(null) }}>
                      <span className="floating-panel__row-main"><ImageIcon size={16} /><span>Criar ativo criativo</span></span>
                    </button>
                    <button type="button" className="floating-panel__row" onClick={() => { setComposerMode('Insights'); setOpenPopover(null) }}>
                      <span className="floating-panel__row-main"><Sparkles size={16} /><span>Insights do projeto</span></span>
                    </button>
                    <div style={{ height: 1, background: '#ecefe9', margin: '4px 0' }} />
                    <button type="button" className="floating-panel__row" onClick={() => fileInputRef.current?.click()}>
                      <span className="floating-panel__row-main"><Paperclip size={16} /><span>Anexar fotos ou arquivos</span></span>
                    </button>
                    <button type="button" className="floating-panel__row" onClick={() => navigate('/library')}>
                      <span className="floating-panel__row-main"><BookOpen size={16} /><span>Adicionar da Biblioteca</span></span>
                    </button>
                    <button type="button" className="floating-panel__row" onClick={() => setAddView('brand')}>
                      <span className="floating-panel__row-main"><Palette size={16} /><span>Referenciar Brand Kit</span></span>
                      <ChevronRight size={15} />
                    </button>
                    <button type="button" className="floating-panel__row" onClick={() => setAddView('people')}>
                      <span className="floating-panel__row-main"><AtSign size={16} /><span>Referenciar projetos e pessoas</span></span>
                      <ChevronRight size={15} />
                    </button>
                  </div>
                )}

                {addView === 'brand' && (
                  <div>
                    <header className="floating-panel__header">
                      <button type="button" className="floating-panel__quiet" onClick={() => setAddView('main')}>
                        <ArrowLeft size={14} style={{ display: 'inline', verticalAlign: 'text-bottom' }} /> Voltar
                      </button>
                      <h3>Brand Kits</h3>
                    </header>
                    <div className="floating-panel__list">
                      {brands.length === 0 ? (
                        <button type="button" className="floating-panel__row" onClick={() => navigate('/brand-kit')}>
                          Configurar marca no Brand Kit
                        </button>
                      ) : (
                        brands.map((brand) => (
                          <button
                            key={brand.id}
                            type="button"
                            className="floating-panel__row"
                            onClick={() => appendReferenceToPrompt(`[Marca: ${brand.name}]`)}
                          >
                            <span className="floating-panel__row-main">
                              <span style={{ width: 10, height: 10, borderRadius: 3, background: brand.color }} />
                              <span>{brand.name}</span>
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {addView === 'people' && (
                  <div>
                    <header className="floating-panel__header">
                      <button type="button" className="floating-panel__quiet" onClick={() => setAddView('main')}>
                        <ArrowLeft size={14} style={{ display: 'inline', verticalAlign: 'text-bottom' }} /> Voltar
                      </button>
                      <h3>Projetos e pessoas</h3>
                    </header>
                    <div className="floating-panel__list">
                      {projects.slice(0, 4).map((proj) => (
                        <button
                          key={proj.id}
                          type="button"
                          className="floating-panel__row"
                          onClick={() => {
                            setLinkedRefProjectId(proj.id)
                            appendReferenceToPrompt(`@${proj.name}`)
                          }}
                        >
                          <span className="floating-panel__row-main"><Link2 size={14} /><span>{proj.name}</span></span>
                        </button>
                      ))}
                      {members.slice(0, 4).map((member) => (
                        <button
                          key={member.id}
                          type="button"
                          className="floating-panel__row"
                          onClick={() => appendReferenceToPrompt(`@${member.name}`)}
                        >
                          <span className="floating-panel__row-main"><AtSign size={14} /><span>{member.name}</span></span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            )}

            {openPopover === 'sources' && (
              <section id="sources-panel" className="home-popover home-popover--right" aria-label="Fontes de dados" role="dialog">
                <header className="floating-panel__header">
                  <h2>Fontes de dados</h2>
                  <button type="button" className="floating-panel__quiet" onClick={() => navigate('/conta?tab=fontes')}>
                    Gerenciar ↗
                  </button>
                </header>
                {dataSources.length === 0 ? (
                  <div style={{ display: 'grid', gap: 10, padding: '6px 4px' }}>
                    <p style={{ margin: 0, fontSize: 13, color: '#5c6862' }}>
                      Nenhuma fonte de mídia conectada neste workspace ainda.
                    </p>
                    <button
                      type="button"
                      className="primary-button"
                      onClick={() => navigate('/conta?tab=fontes')}
                    >
                      Conectar fonte de dados
                    </button>
                  </div>
                ) : (
                  <div className="floating-panel__list">
                    {dataSources.map((src) => (
                      <button
                        key={src.id}
                        type="button"
                        className="floating-panel__row"
                        onClick={() => appendReferenceToPrompt(`[Fonte: ${src.label}]`)}
                      >
                        <span className="floating-panel__row-text">
                          <strong>{src.label}</strong>
                          <small>{src.provider} · modo {src.mode}</small>
                        </span>
                        <span className="allyo-status-tag allyo-status-tag--conectado">Conectado</span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            )}

            <input
              ref={fileInputRef}
              type="file"
              multiple
              hidden
              onChange={(e) => {
                const files = Array.from(e.target.files || [])
                if (files.length > 0) {
                  setAttachedFileNames((prev) => [...prev, ...files.map((f) => f.name)])
                  notify(`${files.length} arquivo(s) anexado(s) ao prompt.`)
                }
                e.target.value = ''
              }}
            />

            {attachedFileNames.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                {attachedFileNames.map((fileName, idx) => (
                  <span key={`${fileName}-${idx}`} className="composer-mode-chip">
                    <Paperclip size={11} />
                    <span>{fileName}</span>
                  </span>
                ))}
              </div>
            )}

            {/* Inline Project Autocomplete Popover */}
            {mentionMatch && mentionCandidates.length > 0 && (
              <div className="prompt-mention-popover" role="listbox" aria-label="Projetos para referenciar">
                <div className="prompt-mention-popover__header">
                  <span>Referenciar projeto no texto</span>
                  <small>Enter para inserir</small>
                </div>
                {mentionCandidates.map((proj, idx) => (
                  <button
                    type="button"
                    key={proj.id}
                    className={`prompt-mention-item ${idx === mentionIndex ? 'is-highlighted' : ''}`}
                    onMouseDown={(e) => {
                      e.preventDefault()
                      insertProjectMention(proj)
                    }}
                  >
                    <Link2 size={14} />
                    <div>
                      <strong>{proj.name}</strong>
                      <small>{proj.service}</small>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {isLaunchingStudio && (
              <div className="home-launch-pill" role="status">
                <Loader2 size={14} className="spin" />
                <span>{launchStatusText}</span>
              </div>
            )}
          </div>

          <div className="home-suggestions home-anchor-wrap">
            <span className="suggestion-label">Início rápido:</span>
            <div className="prompt-suggestions" role="group" aria-label="Atalhos de criação e análise">
              <button
                type="button"
                data-home-trigger
                aria-controls="create-panel"
                aria-expanded={openPopover === 'create'}
                onClick={(e) => toggleHomePopover('create', e.currentTarget)}
              >
                <Sparkles size={15} />
                <strong>Criar</strong>
              </button>
              <button
                type="button"
                data-home-trigger
                aria-controls="brief-panel"
                aria-expanded={openPopover === 'brief'}
                onClick={(e) => toggleHomePopover('brief', e.currentTarget)}
              >
                <FileText size={15} />
                <strong>Briefing</strong>
              </button>
              <button
                type="button"
                data-home-trigger
                aria-controls="analyze-panel"
                aria-expanded={openPopover === 'analyze'}
                onClick={(e) => toggleHomePopover('analyze', e.currentTarget)}
              >
                <BarChart3 size={15} />
                <strong>Analisar</strong>
              </button>
            </div>

            {openPopover === 'create' && (
              <section id="create-panel" className="home-popover home-popover--left home-popover--wide" aria-label="Criar" role="dialog">
                <header className="floating-panel__header">
                  <h2><Sparkles size={15} /> Criar com a Allyo</h2>
                  <button type="button" className="floating-panel__close" onClick={() => setOpenPopover(null)} aria-label="Fechar painel Criar">×</button>
                </header>
                <div className="floating-panel__list">
                  <button
                    type="button"
                    className="floating-panel__row"
                    onClick={() => launchStudioWithTransition('Elaborar um briefing completo de campanha usando o Brand Kit da conta')}
                  >
                    <span className="floating-panel__row-text">
                      <strong>Gerar peças on-brand</strong>
                      <small>Estruture o briefing no Allyo Studio já alinhado com sua marca.</small>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="floating-panel__row"
                    onClick={() => navigate('/inspiration')}
                  >
                    <span className="floating-panel__row-text">
                      <strong>Explorar referências e formatos</strong>
                      <small>Veja formatos validados e crie a partir de uma coleção.</small>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="floating-panel__row"
                    onClick={() => navigate('/novo-projeto')}
                  >
                    <span className="floating-panel__row-text">
                      <strong>Abrir catálogo completo de serviços</strong>
                      <small>Escolha entregáveis com cálculo automático de SLA e créditos.</small>
                    </span>
                  </button>
                </div>
              </section>
            )}

            {openPopover === 'brief' && (
              <section id="brief-panel" className="home-popover home-popover--left home-popover--wide" aria-label="Briefing" role="dialog">
                <header className="floating-panel__header">
                  <h2><FileText size={15} /> Briefing do catálogo</h2>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 12, color: '#616d66' }}>{safeBriefPage + 1}/{briefTotalPages}</span>
                    <button
                      type="button"
                      className="floating-panel__close"
                      aria-label="Serviços anteriores"
                      onClick={() => setBriefPage((p) => (p - 1 + briefTotalPages) % briefTotalPages)}
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <button
                      type="button"
                      className="floating-panel__close"
                      aria-label="Próximos serviços"
                      onClick={() => setBriefPage((p) => (p + 1) % briefTotalPages)}
                    >
                      <ChevronRight size={15} />
                    </button>
                    <button type="button" className="floating-panel__close" onClick={() => setOpenPopover(null)} aria-label="Fechar painel Briefing">×</button>
                  </div>
                </header>
                <div className="quick-start-grid">
                  {visibleBriefServices.map((srv) => (
                    <button
                      key={srv.code}
                      type="button"
                      className="brief-carousel-card"
                      onClick={() => navigate(`/novo-projeto?servico=${encodeURIComponent(srv.code)}`)}
                    >
                      <small>{srv.category}</small>
                      <strong>{srv.name}</strong>
                      <span>{srv.credits} cr · SLA {srv.slaHours}h</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {openPopover === 'analyze' && (
              <section id="analyze-panel" className="home-popover home-popover--left home-popover--wide" aria-label="Analisar" role="dialog">
                <header className="floating-panel__header">
                  <h2><BarChart3 size={15} /> Analisar resultados e projetos</h2>
                  <button type="button" className="floating-panel__close" onClick={() => setOpenPopover(null)} aria-label="Fechar painel Analisar">×</button>
                </header>
                <div className="floating-panel__list">
                  <button type="button" className="floating-panel__row" onClick={() => navigate('/performance')}>
                    <span>Abrir painel de Performance e métricas do workspace</span>
                  </button>
                  <button type="button" className="floating-panel__row" onClick={() => navigate('/loops')}>
                    <span>Configurar Loop recorrente de diagnóstico semanal</span>
                  </button>
                  <button
                    type="button"
                    className="floating-panel__row"
                    onClick={() => launchStudioWithTransition('Analisar andamento e entregas dos projetos abertos neste mês')}
                  >
                    <span>Gerar insights sobre meus projetos e entregas em revisão</span>
                  </button>
                </div>
              </section>
            )}
          </div>
        </div>

        <small className="hero-credit">Ilustração por {currentUser?.name || 'Allyo Creative'}, Allyo Creative</small>
      </section>

      <h2 className="home-section-title">Vamos começar</h2>

      <div className="home-dashboard-grid">
        <div className="home-dashboard-main">
          <section className="home-card home-tasks-card">
            <header className="home-card__header">
              <h2>Suas tarefas</h2>
              <div className="home-task-header-metrics">
                {averageRating != null && (
                  <span className="home-rating-summary" style={{ fontSize: 12, fontWeight: 700, color: '#004c46', marginRight: 6 }}>
                    ★ {averageRating.toFixed(1).replace('.', ',')}
                  </span>
                )}
                {totalTaskCount > 0 && <span className="home-task-count">{totalTaskCount}</span>}
              </div>
            </header>

            <div className="home-task-list">
              {tasks.length === 0 ? (
                <div className="home-task-empty">
                  <p>Nenhuma tarefa pendente</p>
                  <small>
                    Tarefas criadas nos seus projetos aparecerão aqui.
                  </small>
                </div>
              ) : (
                tasks.map((task) => (
                  <button
                    key={task.id}
                    className="home-notification"
                    onClick={() => navigate(`/projetos/${task.projectId}/${task.reviewDesignId ? 'entregas' : 'visao-geral'}?task=${encodeURIComponent(task.id)}`)}
                  >
                    <span>
                      <strong>{task.title}</strong>
                      <small>Projeto: {task.projectName} · {task.team}</small>
                    </span>
                    <span className="home-task-state"><StatusPill status={task.status} />{task.delivery && <small>{task.delivery === 'Aguardando aprovação' ? 'Avaliar entrega' : task.delivery}</small>}</span>
                  </button>
                ))
              )}
            </div>
          </section>

          <section className="home-card home-open-projects">
            <header className="home-card__header"><h2>Projetos abertos</h2></header>
            <div className="home-project-rows">
              {projects.length === 0 ? (
                <div style={{ padding: '36px 16px', textAlign: 'center' }}>
                  <p style={{ margin: 0, fontSize: '15px', fontWeight: 500, color: '#f2f2f7' }}>Nenhum projeto em andamento</p>
                  <p style={{ margin: '8px 0 0', fontSize: '13px', color: '#8e8e93' }}>Você ainda não possui projetos nesta conta.</p>
                </div>
              ) : (
                [...projects].sort((left, right) => recentTimestamp(right) - recentTimestamp(left)).slice(0, 5).map((project) => (
                  <button
                    key={project.id}
                    className="home-project-row home-project-row--project"
                    onClick={() => navigate(`/projetos/${project.id}`)}
                  >
                    <span className="home-project-row__name home-project-row__name--project">
                      <FigmaIcon asset="home.imgVector13" />
                      <FigmaIcon asset="home.imgVector14" />
                      <strong>{project.name}</strong>
                      <small>{project.tasks || (project as ProjectWithTasks).tasksList?.length || 0}</small>
                    </span>

                    <span className="home-project-row__meta">
                      <small>com prazo de {project.deadline || 'A definir'}</small>
                      <StatusPill status={project.status} />
                    </span>
                  </button>
                ))
              )}
            </div>
          </section>
        </div>

        <aside className="home-dashboard-aside">
          <section className="home-card home-team-card">
            <header className="home-card__header">
              <h2>Sua equipe Allyo</h2>
            </header>
            <div className="home-team-list">
              {allyoTeam.length === 0 ? (
                <div style={{ padding: '20px 16px', textAlign: 'center', color: '#8e8e93' }}>
                  <small>A equipe criativa responsável por sua conta ainda não foi definida.</small>
                </div>
              ) : (
                allyoTeam.map((member) => {
                  const memberFirst = member.name.split(' ')[0]
                  return (
                    <div className="home-team-member" key={member.id}>
                      <span
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: '50%',
                          background: member.avatarColor || '#d7ff70',
                          color: '#111',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 700,
                          fontSize: 12,
                          flexShrink: 0,
                        }}
                      >
                        {member.avatarInitials || memberFirst.slice(0, 2).toUpperCase()}
                      </span>
                      <span><strong>{member.name}</strong><small>{member.jobTitle || (member.role === 'ADMIN' ? 'Administrador' : 'Membro')}</small></span>
                      <button onClick={() => navigate('/inbox')}>
                        <FigmaIcon asset="home.imgOcticonPlay16" />
                        Falar com {memberFirst}
                      </button>
                    </div>
                  )
                })
              )}
            </div>
          </section>

          <div className="home-allocation-stack">
            <section
              className="home-allocation-card home-allocation-card--subscription is-clickable"
              role="link"
              tabIndex={0}
              aria-label="Abrir créditos da conta"
              onClick={() => navigate('/conta?tab=creditos')}
              onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') navigate('/conta?tab=creditos') }}
            >
              <header><FigmaIcon asset="home.imgGroup1410119714" /><h2>Assinatura</h2><ChevronRight className="home-allocation-card__arrow" size={20} /></header>
              <div className="home-allocation-progress" title={`${availableCredits} de ${totalCredits} créditos disponíveis`}><i style={{ width: `${percentAvailable}%` }} /></div>
              <footer><span>Disponível</span><strong>{availableCredits} de {totalCredits} créditos</strong></footer>
            </section>

            {teams.map((team) => <section className="home-allocation-card" key={team.id}>
              <header><i className="home-team-color" style={{ background: team.color }} /><h2>{team.name}</h2></header>
              <footer><span>Usado</span><strong>{team.creditsUsed}</strong></footer>
            </section>)}
          </div>
        </aside>
      </div>
    </div>
  )
}

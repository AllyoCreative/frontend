import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlignLeft,
  ArrowLeft,
  ArrowLeftRight,
  ChevronRight,
  Copy,
  ExternalLink,
  FolderPlus,
  LayoutGrid,
  MoreHorizontal,
  PanelLeft,
  Pencil,
  Plus,
  Presentation,
  RefreshCw,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react'
import { useApp } from '../AppContext'
import { SsIcon } from '../components/SupersideIcons'
import { api, type DataSourceConnectionItem, type PerformanceOverviewResponse } from '../services/api'

type ReportTemplate = 'top_performers' | 'compare_groups' | 'creative_categorization'

interface BoardBlock {
  id: string
  kind: 'text' | 'report'
  title: string
  description?: string
  text?: string
  template?: ReportTemplate
  createdAt: string
}

interface PerformanceBoard {
  id: string
  name: string
  description: string
  published: boolean
  blocks: BoardBlock[]
  createdAt: string
  updatedAt?: string
}

function boardStorageKey(workspaceId?: string) {
  return `allyo-performance-boards:${workspaceId || 'default'}`
}

function loadBoards(workspaceId?: string): PerformanceBoard[] {
  try {
    const raw = window.localStorage.getItem(boardStorageKey(workspaceId))
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as PerformanceBoard[]) : []
  } catch {
    return []
  }
}

function saveBoards(workspaceId: string | undefined, boards: PerformanceBoard[]) {
  try {
    window.localStorage.setItem(boardStorageKey(workspaceId), JSON.stringify(boards))
  } catch {
    // ignore storage quota errors
  }
}

export function PerformancePage() {
  const navigate = useNavigate()
  const { workspace, notify } = useApp()
  const [searchParams, setSearchParams] = useSearchParams()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try { return window.localStorage.getItem('allyo-sidebar-collapsed:performance') === '1' } catch { return false }
  })
  useEffect(() => {
    try { window.localStorage.setItem('allyo-sidebar-collapsed:performance', sidebarCollapsed ? '1' : '0') } catch {}
  }, [sidebarCollapsed])
  const [showSearch, setShowSearch] = useState(false)
  const [boardSearch, setBoardSearch] = useState('')
  const [period, setPeriod] = useState<'7d' | '30d' | '90d'>('30d')
  const [showExample, setShowExample] = useState(() => searchParams.get('exemplo') === '1')
  const [data, setData] = useState<PerformanceOverviewResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [syncingId, setSyncingId] = useState<string | null>(null)

  // Superside-style Boards & Full-Page Report state
  const [boards, setBoards] = useState<PerformanceBoard[]>(() => loadBoards(workspace?.id))
  const [activeBoardId, setActiveBoardId] = useState<string | null>(null)
  const [activeReportId, setActiveReportId] = useState<string | null>(null)
  const [showNewBoardModal, setShowNewBoardModal] = useState(false)
  const [newBoardName, setNewBoardName] = useState('')
  const [showCreateReportModal, setShowCreateReportModal] = useState(false)

  useEffect(() => {
    setBoards(loadBoards(workspace?.id))
  }, [workspace?.id])

  useEffect(() => {
    let active = true
    api.getPerformanceOverview({ period, demo: showExample }).then((res) => {
      if (!active) return
      setData(res)
      setLoading(false)
    }).catch(() => {
      if (!active) return
      setData(null)
      setLoading(false)
    })
    return () => { active = false }
  }, [period, showExample])

  const persistBoards = (updater: (curr: PerformanceBoard[]) => PerformanceBoard[]) => {
    setBoards((curr) => {
      const next = updater(curr)
      saveBoards(workspace?.id, next)
      return next
    })
  }

  const activeBoard = useMemo(
    () => boards.find((b) => b.id === activeBoardId) || null,
    [boards, activeBoardId],
  )

  const activeReport = useMemo(
    () => activeBoard?.blocks.find((blk) => blk.id === activeReportId && blk.kind === 'report') || null,
    [activeBoard, activeReportId],
  )

  const filteredBoards = useMemo(() => {
    const q = boardSearch.trim().toLowerCase()
    if (!q) return boards
    return boards.filter((b) => b.name.toLowerCase().includes(q))
  }, [boards, boardSearch])

  const primarySource: DataSourceConnectionItem | null = data?.connectedSources?.[0] || null

  const openExample = (next: boolean) => {
    setShowExample(next)
    if (next) {
      setActiveBoardId(null)
      setActiveReportId(null)
    }
    setSearchParams(next ? { exemplo: '1' } : {}, { replace: true })
  }

  const handleSyncSource = async (id: string, accountId?: string) => {
    setSyncingId(id)
    try {
      const updated = await api.syncDataSource(id, accountId)
      setData((prev) =>
        prev
          ? {
              ...prev,
              connectedSources: prev.connectedSources.map((s) => (s.id === id ? updated : s)),
            }
          : prev,
      )
      notify('Métricas atualizadas.')
    } catch {
      notify('Não foi possível sincronizar agora.')
    } finally {
      setSyncingId(null)
    }
  }

  const handleCreateBoard = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = newBoardName.trim()
    if (!clean) return
    const now = new Date().toISOString()
    const created: PerformanceBoard = {
      id: `board-${Date.now()}`,
      name: clean,
      description: '',
      published: false,
      blocks: [],
      createdAt: now,
      updatedAt: now,
    }
    persistBoards((curr) => [created, ...curr])
    setActiveBoardId(created.id)
    setActiveReportId(null)
    setShowExample(false)
    setNewBoardName('')
    setShowNewBoardModal(false)
  }

  const handleDeleteBoard = (id: string, name: string) => {
    persistBoards((curr) => curr.filter((b) => b.id !== id))
    if (activeBoardId === id) {
      setActiveBoardId(null)
      setActiveReportId(null)
    }
    notify(`Board "${name}" excluído.`)
  }

  const handleRenameBoard = (board: PerformanceBoard) => {
    const next = window.prompt('Novo nome do board:', board.name)?.trim()
    if (!next || next === board.name) return
    persistBoards((curr) =>
      curr.map((b) => (b.id === board.id ? { ...b, name: next, updatedAt: new Date().toISOString() } : b)),
    )
  }

  const handleAddTextBlock = (insertAtIndex?: number) => {
    if (!activeBoard) return
    const block: BoardBlock = {
      id: `blk-${Date.now()}`,
      kind: 'text',
      title: '',
      text: '',
      createdAt: new Date().toISOString(),
    }
    persistBoards((curr) =>
      curr.map((b) => {
        if (b.id !== activeBoard.id) return b
        const nextBlocks = [...b.blocks]
        if (typeof insertAtIndex === 'number') {
          nextBlocks.splice(insertAtIndex, 0, block)
        } else {
          nextBlocks.push(block)
        }
        return { ...b, blocks: nextBlocks, updatedAt: new Date().toISOString() }
      }),
    )
  }

  const handleDuplicateBlock = (block: BoardBlock) => {
    if (!activeBoard) return
    const copy: BoardBlock = {
      ...block,
      id: `${block.kind}-${Date.now()}`,
      title: block.title ? `${block.title} (cópia)` : '',
      createdAt: new Date().toISOString(),
    }
    persistBoards((curr) =>
      curr.map((b) => {
        if (b.id !== activeBoard.id) return b
        const idx = b.blocks.findIndex((x) => x.id === block.id)
        const nextBlocks = [...b.blocks]
        nextBlocks.splice(idx + 1, 0, copy)
        return { ...b, blocks: nextBlocks, updatedAt: new Date().toISOString() }
      }),
    )
  }

  const handleAddReportBlock = (template: ReportTemplate) => {
    if (!activeBoard) return
    const titleMap: Record<ReportTemplate, string> = {
      top_performers: 'Top performers',
      compare_groups: 'Comparativo de grupos e canais',
      creative_categorization: 'Categorização criativa',
    }
    const block: BoardBlock = {
      id: `rep-${Date.now()}`,
      kind: 'report',
      title: titleMap[template],
      description: '',
      template,
      createdAt: new Date().toISOString(),
    }
    persistBoards((curr) =>
      curr.map((b) =>
        b.id === activeBoard.id
          ? { ...b, blocks: [...b.blocks, block], updatedAt: new Date().toISOString() }
          : b,
      ),
    )
    setShowCreateReportModal(false)
    setActiveReportId(block.id)
  }

  const handleRemoveBlock = (blockId: string) => {
    if (!activeBoard) return
    persistBoards((curr) =>
      curr.map((b) =>
        b.id === activeBoard.id
          ? { ...b, blocks: b.blocks.filter((x) => x.id !== blockId), updatedAt: new Date().toISOString() }
          : b,
      ),
    )
    if (activeReportId === blockId) setActiveReportId(null)
  }

  const handleUpdateBlock = (blockId: string, patch: Partial<BoardBlock>) => {
    if (!activeBoard) return
    persistBoards((curr) =>
      curr.map((b) =>
        b.id === activeBoard.id
          ? {
              ...b,
              updatedAt: new Date().toISOString(),
              blocks: b.blocks.map((x) => (x.id === blockId ? { ...x, ...patch } : x)),
            }
          : b,
      ),
    )
  }

  const renderReportContent = (block: BoardBlock) => {
    const channels = primarySource?.metricsSummary?.topChannels || []
    const pages = primarySource?.metricsSummary?.topPages || []
    const kpis = primarySource?.metricsSummary?.kpis || []
    const hasLiveMetrics = kpis.length > 0

    if (block.template === 'top_performers') {
      return (
        <div style={{ display: 'grid', gap: 16 }}>
          {hasLiveMetrics ? (
            <>
              <div className="perf-kpi-strip" style={{ marginBottom: 0 }}>
                {kpis.slice(0, 4).map((kpi) => (
                  <div key={kpi.label}>
                    <small>{kpi.label}</small>
                    <strong>{kpi.value}</strong>
                    <span>{primarySource?.selectedAccountName || primarySource?.label}</span>
                  </div>
                ))}
              </div>
              {pages.length > 0 && (
                <div style={{ display: 'grid', gap: 8 }}>
                  <small style={{ fontWeight: 600, color: '#5b6560', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Páginas e destinos de melhor desempenho
                  </small>
                  {pages.map((pg, idx) => (
                    <div
                      key={pg.path}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '10px 14px',
                        border: '1px solid #eceeed',
                        borderRadius: 10,
                        fontSize: 13,
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        <strong style={{ color: '#0f766e' }}>#{idx + 1}</strong>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {pg.path} {pg.title ? `· ${pg.title}` : ''}
                        </span>
                      </span>
                      <strong style={{ flexShrink: 0 }}>{pg.views.toLocaleString('pt-BR')} views</strong>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="ui-empty" style={{ minHeight: 220 }}>
              <div className="empty-icon"><SsIcon id="attachment" /></div>
              <h2>Sem métricas suficientes nesta propriedade</h2>
              <p>
                Selecione uma propriedade GA4 com tráfego ou conecte uma conta de anúncios em Fontes de dados para ranquear seus top performers.
              </p>
              <button type="button" className="ui-button primary" onClick={() => navigate('/conta?tab=fontes')}>
                Configurar fontes de dados
              </button>
            </div>
          )}
        </div>
      )
    }

    if (block.template === 'compare_groups') {
      const compareItems =
        channels.length > 0
          ? channels
          : [
              { name: 'Vídeo curto / UGC (referência)', sessions: 48, sharePct: 48 },
              { name: 'Carrossel produto (referência)', sessions: 32, sharePct: 32 },
              { name: 'Estático oferta direta (referência)', sessions: 20, sharePct: 20 },
            ]
      return (
        <div style={{ display: 'grid', gap: 12 }}>
          <small style={{ color: '#6b7570' }}>
            {channels.length > 0
              ? `Comparativo real de canais de aquisição — ${primarySource?.selectedAccountName || primarySource?.label}`
              : 'Prévia comparativa de grupos criativos (conecte Meta Ads ou GA4 com tráfego para dados ao vivo)'}
          </small>
          {compareItems.map((item) => (
            <div key={item.name} style={{ fontSize: 13 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                <span>{item.name}</span>
                <strong>
                  {channels.length > 0 ? `${item.sessions.toLocaleString('pt-BR')} sessões · ` : ''}
                  {item.sharePct}%
                </strong>
              </div>
              <div style={{ height: 8, borderRadius: 999, background: '#eef2f0', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${Math.max(5, Math.min(100, item.sharePct))}%`,
                    height: '100%',
                    background: '#17332a',
                    borderRadius: 999,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )
    }

    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
        <div style={{ border: '1px solid #d1fae5', background: '#f0fdf4', borderRadius: 12, padding: 14 }}>
          <strong style={{ color: '#166534', fontSize: 13 }}>Vencedores (Escalar)</strong>
          <p style={{ margin: '6px 0 0', fontSize: 12.5, color: '#374151' }}>
            {channels[0]
              ? `Canal líder "${channels[0].name}" concentra ${channels[0].sharePct}% do tráfego.`
              : 'Criativos acima da média de CTR e conversão.'}
          </p>
        </div>
        <div style={{ border: '1px solid #e0e7ff', background: '#eef2ff', borderRadius: 12, padding: 14 }}>
          <strong style={{ color: '#3730a3', fontSize: 13 }}>Em teste (Novos)</strong>
          <p style={{ margin: '6px 0 0', fontSize: 12.5, color: '#374151' }}>
            Novas variações de gancho e formato em fase de aprendizado.
          </p>
        </div>
        <div style={{ border: '1px solid #fee2e2', background: '#fef2f2', borderRadius: 12, padding: 14 }}>
          <strong style={{ color: '#991b1b', fontSize: 13 }}>Atenção / Fadiga</strong>
          <p style={{ margin: '6px 0 10px', fontSize: 12.5, color: '#374151' }}>
            Peças prontas para renovação criativa com o squad da Allyo.
          </p>
          <button type="button" className="ui-button" onClick={() => navigate('/projetos/novo')}>
            Criar novo briefing →
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="page-split perf-page-split">
      <aside className={`section-sidebar${sidebarCollapsed ? ' collapsed' : ''}`} aria-label="Performance">
        <header>
          <button
            type="button"
            className="ui-icon"
            aria-label={sidebarCollapsed ? 'Mostrar barra lateral' : 'Ocultar barra lateral'}
            onClick={() => setSidebarCollapsed((c) => !c)}
          >
            <PanelLeft size={16} strokeWidth={1.7} />
          </button>
          <h2>Performance</h2>
          <div className="ui-tools">
            <button
              type="button"
              className="ui-icon"
              aria-label="Buscar painéis"
              onClick={() => setShowSearch((s) => !s)}
            >
              <SsIcon id="search" />
            </button>
            <details className="ui-dropdown">
              <summary className="ui-icon" aria-label="Criar novo">
                <SsIcon id="add" />
              </summary>
              <div className="ui-menu">
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.closest('details')?.removeAttribute('open')
                    setShowNewBoardModal(true)
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <FolderPlus size={14} /> Novo board
                  </span>
                </button>
                <button
                  type="button"
                  disabled={!activeBoard}
                  onClick={(e) => {
                    e.currentTarget.closest('details')?.removeAttribute('open')
                    if (activeBoard) setShowCreateReportModal(true)
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <Presentation size={14} /> Novo relatório
                  </span>
                </button>
              </div>
            </details>
          </div>
        </header>

        <div className="sidebar-body">
          {showSearch && (
            <label className="ui-search">
              <SsIcon id="search" />
              <input
                type="search"
                value={boardSearch}
                onChange={(e) => setBoardSearch(e.target.value)}
                placeholder="Buscar boards"
              />
            </label>
          )}

          <button
            type="button"
            className={`side-link${!activeBoardId && !showExample ? ' is-active' : ''}`}
            onClick={() => {
              setActiveBoardId(null)
              setActiveReportId(null)
              openExample(false)
            }}
          >
            <SsIcon id="performance" />
            <span>Visão geral das fontes</span>
          </button>

          {filteredBoards.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginTop: 8 }}>
              {filteredBoards.map((board) => {
                const boardReports = board.blocks.filter((blk) => blk.kind === 'report')
                const isSelectedBoard = activeBoardId === board.id
                return (
                  <div key={board.id}>
                    <div
                      className={`perf-board-item${isSelectedBoard && !activeReportId ? ' is-active' : ''}`}
                      onClick={() => {
                        setShowExample(false)
                        setActiveBoardId(board.id)
                        setActiveReportId(null)
                      }}
                    >
                      <div className="perf-board-item__left">
                        <LayoutGrid size={14} />
                        <span>{board.name}</span>
                      </div>
                      <div className="perf-board-item__tools" onClick={(e) => e.stopPropagation()}>
                        <details className="ds-kebab">
                          <summary aria-label={`Opções de ${board.name}`} style={{ width: 24, height: 24 }}>
                            <MoreHorizontal size={14} />
                          </summary>
                          <div className="ds-kebab__menu">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.currentTarget.closest('details')?.removeAttribute('open')
                                setActiveBoardId(board.id)
                                setShowCreateReportModal(true)
                              }}
                            >
                              <Presentation size={14} />
                              <span>Criar relatório</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.currentTarget.closest('details')?.removeAttribute('open')
                                handleRenameBoard(board)
                              }}
                            >
                              <Pencil size={14} />
                              <span>Renomear</span>
                            </button>
                            <div className="ds-kebab__divider" />
                            <button
                              type="button"
                              className="is-danger"
                              onClick={(e) => {
                                e.currentTarget.closest('details')?.removeAttribute('open')
                                handleDeleteBoard(board.id, board.name)
                              }}
                            >
                              <Trash2 size={14} />
                              <span>Excluir</span>
                            </button>
                          </div>
                        </details>
                        <button
                          type="button"
                          className="ui-icon"
                          style={{ width: 24, height: 24 }}
                          aria-label="Adicionar relatório"
                          onClick={() => {
                            setActiveBoardId(board.id)
                            setShowCreateReportModal(true)
                          }}
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>

                    {isSelectedBoard && (
                      boardReports.length > 0 ? (
                        <div className="perf-nested-reports">
                          {boardReports.map((rep) => (
                            <button
                              key={rep.id}
                              type="button"
                              className={`perf-nested-report-btn${activeReportId === rep.id ? ' is-active' : ''}`}
                              onClick={() => setActiveReportId(rep.id)}
                            >
                              <Presentation size={12} />
                              <span>{rep.title || 'Relatório sem título'}</span>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="perf-nested-empty">Nada neste board ainda</div>
                      )
                    )}
                  </div>
                )
              })}
            </div>
          )}

          <button
            type="button"
            className="side-link"
            style={{ marginTop: 8, color: '#46504b' }}
            onClick={() => setShowNewBoardModal(true)}
          >
            <Plus size={14} />
            <span>Novo board</span>
          </button>

          {!data?.hasExternalSources && boards.length === 0 && (
            <div className="sidebar-empty" style={{ marginTop: 18 }}>
              <span aria-hidden="true">◌</span>
              <p>
                <button type="button" onClick={() => navigate('/conta?tab=fontes')}>
                  Conecte suas contas de anúncios
                </button>{' '}
                para habilitar seus relatórios automáticos.
              </p>
            </div>
          )}
        </div>
      </aside>

      <section className="page-body">
        {activeBoard && activeReport ? (
          <div className="perf-canvas">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, fontSize: 13, color: '#6b7570' }}>
              {sidebarCollapsed && (
                <button
                  type="button"
                  className="ui-icon"
                  aria-label="Mostrar barra lateral"
                  title="Mostrar barra lateral"
                  onClick={() => setSidebarCollapsed(false)}
                >
                  <PanelLeft size={16} strokeWidth={1.7} />
                </button>
              )}
              <button
                type="button"
                className="breadcrumb-link"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                onClick={() => setActiveReportId(null)}
              >
                <ArrowLeft size={14} /> {activeBoard.name}
              </button>
              <span aria-hidden="true">›</span>
              <strong style={{ color: '#121c18' }}>{activeReport.title || 'Relatório sem título'}</strong>
            </div>

            <div className="perf-board-header">
              <div style={{ flex: 1, minWidth: 0 }}>
                <input
                  className="perf-board-title-input"
                  value={activeReport.title}
                  placeholder="Relatório sem título"
                  onChange={(e) => handleUpdateBlock(activeReport.id, { title: e.target.value })}
                />
                <input
                  className="perf-board-desc-input"
                  value={activeReport.description || ''}
                  placeholder="Adicionar descrição..."
                  onChange={(e) => handleUpdateBlock(activeReport.id, { description: e.target.value })}
                />
              </div>
              <div className="ui-tools">
                {primarySource && (
                  <button
                    type="button"
                    className="ds-btn"
                    disabled={syncingId === primarySource.id}
                    onClick={() => void handleSyncSource(primarySource.id)}
                  >
                    <RefreshCw size={13} className={syncingId === primarySource.id ? 'ds-spin' : undefined} />
                    <span>Sincronizar</span>
                  </button>
                )}
                <button
                  type="button"
                  className="ds-btn ds-btn--ghost-danger"
                  onClick={() => handleRemoveBlock(activeReport.id)}
                >
                  <Trash2 size={13} /> Excluir
                </button>
              </div>
            </div>

            {renderReportContent(activeReport)}
          </div>
        ) : activeBoard ? (
          <div className="perf-canvas">
            <div className="perf-board-header">
              <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                {sidebarCollapsed && (
                  <button
                    type="button"
                    className="ui-icon"
                    style={{ marginTop: 4 }}
                    aria-label="Mostrar barra lateral"
                    title="Mostrar barra lateral"
                    onClick={() => setSidebarCollapsed(false)}
                  >
                    <PanelLeft size={16} strokeWidth={1.7} />
                  </button>
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <input
                    className="perf-board-title-input"
                    value={activeBoard.name}
                    onChange={(e) =>
                      persistBoards((curr) =>
                        curr.map((b) =>
                          b.id === activeBoard.id ? { ...b, name: e.target.value, updatedAt: new Date().toISOString() } : b,
                        ),
                      )
                    }
                  />
                  <input
                    className="perf-board-desc-input"
                    value={activeBoard.description}
                    placeholder="Adicionar descrição..."
                    onChange={(e) =>
                      persistBoards((curr) =>
                        curr.map((b) =>
                          b.id === activeBoard.id
                            ? { ...b, description: e.target.value, updatedAt: new Date().toISOString() }
                            : b,
                        ),
                      )
                    }
                  />
                </div>
              </div>
              <div className="ui-tools" style={{ gap: 10 }}>
                <span style={{ fontSize: 12, color: '#8a948f' }}>Editado agora</span>
                <button
                  type="button"
                  className={`perf-status-pill${activeBoard.published ? ' is-published' : ''}`}
                  onClick={() =>
                    persistBoards((curr) =>
                      curr.map((b) => (b.id === activeBoard.id ? { ...b, published: !b.published } : b)),
                    )
                  }
                >
                  {activeBoard.published ? 'Publicado' : 'Rascunho'}
                </button>
              </div>
            </div>

            {activeBoard.blocks.length === 0 ? (
              <div className="ui-empty" style={{ minHeight: 360 }}>
                <div className="empty-icon"><Presentation size={18} strokeWidth={1.6} /></div>
                <h2>Este board está vazio</h2>
                <p>Adicione contexto ou relatórios para começar a acompanhar a performance criativa da sua marca.</p>
                <div className="ui-tools">
                  <button type="button" className="perf-btn-outline" onClick={() => handleAddTextBlock()}>
                    Adicionar texto
                  </button>
                  <button type="button" className="perf-btn-primary" onClick={() => setShowCreateReportModal(true)}>
                    Criar relatório
                  </button>
                </div>
              </div>
            ) : (
              <div>
                {activeBoard.blocks.map((block, rowIdx) => (
                  <div key={block.id} className="perf-canvas-row">
                    <div className="perf-insert-before">
                      <button
                        type="button"
                        title="Adicionar texto acima"
                        aria-label="Adicionar texto acima"
                        onClick={() => handleAddTextBlock(rowIdx)}
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                    <div className="perf-canvas-row__tools">
                      <details className="ds-kebab">
                        <summary aria-label="Ações do bloco" style={{ width: 28, height: 28 }}>
                          <MoreHorizontal size={15} />
                        </summary>
                        <div className="ds-kebab__menu">
                          {block.kind === 'report' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.currentTarget.closest('details')?.removeAttribute('open')
                                setActiveReportId(block.id)
                              }}
                            >
                              <ExternalLink size={14} />
                              <span>Abrir relatório</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.currentTarget.closest('details')?.removeAttribute('open')
                              handleDuplicateBlock(block)
                            }}
                          >
                            <Copy size={14} />
                            <span>Duplicar</span>
                          </button>
                          <div className="ds-kebab__divider" />
                          <button
                            type="button"
                            className="is-danger"
                            onClick={(e) => {
                              e.currentTarget.closest('details')?.removeAttribute('open')
                              handleRemoveBlock(block.id)
                            }}
                          >
                            <Trash2 size={14} />
                            <span>Excluir</span>
                          </button>
                        </div>
                      </details>
                    </div>

                    {block.kind === 'text' ? (
                      <textarea
                        className="perf-inline-text"
                        rows={1}
                        placeholder="Escreva algum contexto..."
                        value={block.text || ''}
                        onInput={(e) => {
                          const el = e.currentTarget
                          el.style.height = 'auto'
                          el.style.height = `${el.scrollHeight}px`
                        }}
                        onChange={(e) => handleUpdateBlock(block.id, { text: e.target.value })}
                      />
                    ) : (
                      <div className="perf-report-card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, paddingRight: 32 }}>
                          <div>
                            <strong style={{ fontSize: 15, color: '#121c18' }}>{block.title}</strong>
                            {block.description && (
                              <div style={{ fontSize: 12.5, color: '#6b7570', marginTop: 2 }}>{block.description}</div>
                            )}
                          </div>
                          <button
                            type="button"
                            className="ds-card__perf-link"
                            onClick={() => setActiveReportId(block.id)}
                          >
                            Expandir →
                          </button>
                        </div>
                        {renderReportContent(block)}
                      </div>
                    )}
                  </div>
                ))}

                <div className="perf-add-content-bar">
                  <details className="ui-dropdown" style={{ width: '100%' }}>
                    <summary className="perf-add-content-full">
                      <Plus size={14} /> Adicionar conteúdo
                    </summary>
                    <div className="ui-menu perf-add-content-menu">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.currentTarget.closest('details')?.removeAttribute('open')
                          handleAddTextBlock()
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                          <AlignLeft size={14} /> Texto
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.currentTarget.closest('details')?.removeAttribute('open')
                          setShowCreateReportModal(true)
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                          <Presentation size={14} /> Relatório
                        </span>
                      </button>
                    </div>
                  </details>
                </div>
              </div>
            )}
          </div>
        ) : showExample ? (
          <>
            <header className="page-breadcrumb" style={{ margin: '-28px -36px 24px' }}>
              <div>
                <button type="button" className="breadcrumb-link" onClick={() => openExample(false)}>
                  Performance
                </button>
                <span aria-hidden="true">›</span>
                <strong>Relatório de exemplo</strong>
              </div>
            </header>

            <header className="page-heading">
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                {sidebarCollapsed && (
                  <button
                    type="button"
                    className="ui-icon"
                    aria-label="Mostrar barra lateral"
                    title="Mostrar barra lateral"
                    onClick={() => setSidebarCollapsed(false)}
                  >
                    <PanelLeft size={16} strokeWidth={1.7} />
                  </button>
                )}
                <h1>Performance</h1>
              </div>
              <div className="ui-tools">
                <span className="ui-badge">Relatório de exemplo</span>
                <button type="button" className="ui-button" onClick={() => openExample(false)}>
                  Voltar à visão real
                </button>
              </div>
            </header>

            <div className="analytic-grid">
              <section className="page-card wide-chart">
                <h2>Visão geral de performance</h2>
                <div className="example-bars" aria-label="Resultados ilustrativos de 6 semanas">
                  <i /><i /><i /><i /><i /><i />
                </div>
              </section>
              <section className="page-card">
                <h2>Resumo ilustrativo</h2>
                <p><strong>1.240</strong> impressões</p>
                <p><strong>2,8%</strong> taxa de cliques (CTR)</p>
                <p>Dados ilustrativos para validação de leitura.</p>
              </section>
            </div>

            {data?.demoData && (
              <section className="page-card">
                <h2>Campanhas no relatório de exemplo</h2>
                <div style={{ display: 'grid', gap: 10 }}>
                  {data.demoData.campaigns.map((camp) => (
                    <div
                      key={camp.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '10px 12px',
                        border: '1px solid var(--line)',
                        borderRadius: 8,
                        flexWrap: 'wrap',
                        gap: 8,
                      }}
                    >
                      <div>
                        <strong>{camp.name}</strong>
                        <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                          {camp.channel} · Gasto {camp.spend} · CTR {camp.ctr} · ROAS {camp.roas}
                        </div>
                      </div>
                      <span className="ui-badge">{camp.status}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <button type="button" className="ui-button primary" onClick={() => navigate('/conta?tab=fontes')}>
              Conectar conta de anúncios
            </button>
          </>
        ) : (
          <>
            <header className="page-heading">
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                {sidebarCollapsed && (
                  <button
                    type="button"
                    className="ui-icon"
                    aria-label="Mostrar barra lateral"
                    title="Mostrar barra lateral"
                    onClick={() => setSidebarCollapsed(false)}
                  >
                    <PanelLeft size={16} strokeWidth={1.7} />
                  </button>
                )}
                <h1>Performance</h1>
              </div>
              <div className="ui-tools">
                <details className="ui-dropdown">
                  <summary className="ui-button">
                    Período: {period === '7d' ? '7 dias' : period === '30d' ? '30 dias' : '90 dias'} <SsIcon id="chevron" />
                  </summary>
                  <div className="ui-menu">
                    {([
                      ['7d', '7 dias'],
                      ['30d', '30 dias'],
                      ['90d', '90 dias'],
                    ] as const).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={period === key}
                        onClick={(e) => {
                          setPeriod(key)
                          e.currentTarget.closest('details')?.removeAttribute('open')
                        }}
                      >
                        <span>{label}</span>
                        <span aria-hidden="true">{period === key ? '✓' : ''}</span>
                      </button>
                    ))}
                  </div>
                </details>
                <button type="button" className="ui-button primary" onClick={() => navigate('/conta?tab=fontes')}>
                  Conectar fonte de dados
                </button>
              </div>
            </header>

            {loading ? (
              <div className="page-card">Carregando indicadores...</div>
            ) : (
              <>
                {data && !data.hasExternalSources && (
                  <div className="page-card muted-card" style={{ marginBottom: 24 }}>
                    <div className="ui-empty" style={{ minHeight: 190 }}>
                      <div className="empty-icon"><SsIcon id="attachment" /></div>
                      <h2>Conecte uma conta de anúncios</h2>
                      <p>
                        Os relatórios de performance leem suas contas conectadas (Meta Ads, Google Ads ou Google Analytics). Conecte uma fonte ou crie seu primeiro board.
                      </p>
                      <div className="ui-tools">
                        <button type="button" className="ui-button primary" onClick={() => navigate('/conta?tab=fontes')}>
                          Conectar conta de anúncios
                        </button>
                        <button type="button" className="ui-button" onClick={() => openExample(true)}>
                          Visualizar exemplo
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {data && data.connectedSources.length > 0 && (
                  <div style={{ display: 'grid', gap: 20, marginBottom: 28 }}>
                    {data.connectedSources.map((src) => (
                      <section key={src.id}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>{src.label}</h2>
                              <span className="ds-status-dot">
                                {src.mode === 'live' ? 'Ao vivo' : src.mode}
                              </span>
                            </div>
                            <p style={{ margin: '3px 0 0', fontSize: 12.5, color: '#6b7570' }}>
                              {src.accountEmail || 'Conta conectada'} · {src.metricsSummary?.periodLabel || 'Últimos 30 dias'}
                            </p>
                          </div>
                          <div className="ui-tools">
                            {src.availableAccounts && src.availableAccounts.length > 1 && (
                              <select
                                className="ds-select"
                                value={src.selectedAccountId || ''}
                                onChange={(e) => void handleSyncSource(src.id, e.target.value)}
                              >
                                {src.availableAccounts.map((acc) => (
                                  <option key={acc.id} value={acc.id}>
                                    {acc.name}{acc.extra ? ` (${acc.extra})` : ''}
                                  </option>
                                ))}
                              </select>
                            )}
                            <button
                              type="button"
                              className="ds-btn"
                              disabled={syncingId === src.id}
                              onClick={() => void handleSyncSource(src.id)}
                            >
                              <RefreshCw size={13} className={syncingId === src.id ? 'ds-spin' : undefined} />
                              <span>{syncingId === src.id ? 'Sincronizando' : 'Sincronizar'}</span>
                            </button>
                          </div>
                        </div>

                        {src.metricsSummary && src.metricsSummary.kpis.length > 0 ? (
                          <>
                            <div className="perf-kpi-strip">
                              {src.metricsSummary.kpis.map((kpi) => (
                                <div key={kpi.label}>
                                  <small>{kpi.label}</small>
                                  <strong>{kpi.value}</strong>
                                  <span>{src.selectedAccountName || src.label}</span>
                                </div>
                              ))}
                            </div>

                            {(src.metricsSummary.topChannels?.length || src.metricsSummary.topPages?.length) ? (
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
                                {src.metricsSummary.topChannels && src.metricsSummary.topChannels.length > 0 && (
                                  <div style={{ border: '1px solid #eceeed', borderRadius: 12, padding: 16, background: '#fff' }}>
                                    <h3 style={{ margin: '0 0 12px', fontSize: 13, fontWeight: 600 }}>Principais canais de aquisição</h3>
                                    <div style={{ display: 'grid', gap: 10 }}>
                                      {src.metricsSummary.topChannels.map((ch) => (
                                        <div key={ch.name} style={{ fontSize: 13 }}>
                                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                                            <span>{ch.name}</span>
                                            <strong>{ch.sessions.toLocaleString('pt-BR')} ({ch.sharePct}%)</strong>
                                          </div>
                                          <div style={{ height: 6, borderRadius: 999, background: '#eef2f0', overflow: 'hidden' }}>
                                            <div style={{ width: `${Math.max(4, Math.min(100, ch.sharePct))}%`, height: '100%', background: '#0f766e', borderRadius: 999 }} />
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {src.metricsSummary.topPages && src.metricsSummary.topPages.length > 0 && (
                                  <div style={{ border: '1px solid #eceeed', borderRadius: 12, padding: 16, background: '#fff' }}>
                                    <h3 style={{ margin: '0 0 12px', fontSize: 13, fontWeight: 600 }}>Páginas mais acessadas</h3>
                                    <div style={{ display: 'grid', gap: 10 }}>
                                      {src.metricsSummary.topPages.map((pg) => (
                                        <div key={pg.path} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 13 }}>
                                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={pg.title || pg.path}>
                                            {pg.path}
                                          </span>
                                          <strong style={{ flexShrink: 0 }}>{pg.views.toLocaleString('pt-BR')} views</strong>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            ) : null}
                          </>
                        ) : (
                          <div style={{ padding: '12px 14px', borderRadius: 10, background: '#f6f8f7', fontSize: 13, color: '#4b5563' }}>
                            {src.metricsSummary?.headline || 'Clique em Sincronizar para atualizar os dados desta fonte.'}
                          </div>
                        )}
                      </section>
                    ))}
                  </div>
                )}

                {data && (
                  <>
                    <div className="perf-kpi-strip">
                      <div>
                        <small>Projetos ativos / totais</small>
                        <strong>{data.internalMetrics.projectsActive} / {data.internalMetrics.projectsTotal}</strong>
                        <span>Em acompanhamento no workspace</span>
                      </div>
                      <div>
                        <small>Taxa de aprovação</small>
                        <strong>{data.internalMetrics.approvalRate}%</strong>
                        <span>{data.internalMetrics.approvedDesigns} de {data.internalMetrics.designsTotal} entregas aprovadas</span>
                      </div>
                      <div>
                        <small>Tarefas concluídas ({period})</small>
                        <strong>{data.internalMetrics.completedTasks} / {data.internalMetrics.tasksTotal}</strong>
                        <span>{data.internalMetrics.creditsSpentInPeriod} créditos utilizados</span>
                      </div>
                    </div>

                    <section style={{ marginTop: 24 }}>
                      <h2 style={{ fontSize: 15, fontWeight: 600, margin: '0 0 12px' }}>Desempenho por projeto</h2>
                      {data.byProject.length === 0 ? (
                        <p style={{ color: 'var(--muted)', fontSize: 14 }}>Nenhum projeto cadastrado neste workspace ainda.</p>
                      ) : (
                        <div style={{ display: 'grid', gap: 8 }}>
                          {data.byProject.map((proj) => (
                            <div
                              key={proj.projectId}
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: 12,
                                padding: '12px 16px',
                                border: '1px solid #eceeed',
                                borderRadius: 12,
                                background: '#ffffff',
                                flexWrap: 'wrap',
                              }}
                            >
                              <div>
                                <strong style={{ fontSize: 13.5 }}>{proj.name}</strong>
                                <div style={{ fontSize: 12, color: '#6b7570', marginTop: 2 }}>
                                  {proj.service} · {proj.tasksCount} tarefa(s) · {proj.approvedCount}/{proj.designsCount} entrega(s) aprovada(s)
                                </div>
                              </div>
                              <button type="button" className="ds-btn" onClick={() => navigate(`/projetos/${proj.projectId}`)}>
                                <ExternalLink size={13} /> Abrir projeto
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  </>
                )}
              </>
            )}
          </>
        )}
      </section>

      {/* Modal: Novo board */}
      {showNewBoardModal && createPortal(
        <div className="ds-modal-backdrop" onClick={() => setShowNewBoardModal(false)}>
          <form className="ds-modal" onClick={(e) => e.stopPropagation()} onSubmit={handleCreateBoard}>
            <div className="ds-modal__head">
              <h3>Novo board</h3>
              <button type="button" className="ui-icon" aria-label="Fechar" onClick={() => setShowNewBoardModal(false)}>
                <X size={16} />
              </button>
            </div>
            <p className="ds-modal__sub">Boards agrupam seus relatórios de performance criativa e notas.</p>
            <label style={{ display: 'block', marginBottom: 18 }}>
              <span style={{ display: 'block', fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>Nome *</span>
              <input
                autoFocus
                className="ui-input"
                style={{ width: '100%' }}
                placeholder="ex.: Performance semanal"
                value={newBoardName}
                onChange={(e) => setNewBoardName(e.target.value)}
              />
            </label>
            <div className="ds-modal__foot">
              <button type="button" className="ui-button" onClick={() => setShowNewBoardModal(false)}>
                Cancelar
              </button>
              <button type="submit" className="ui-button primary" disabled={!newBoardName.trim()}>
                Criar board
              </button>
            </div>
          </form>
        </div>,
        document.body,
      )}

      {/* Modal: Criar relatório (3 modelos Superside — exatamente 800px / 82px cards) */}
      {showCreateReportModal && createPortal(
        <div className="ds-modal-backdrop" onClick={() => setShowCreateReportModal(false)}>
          <div className="perf-report-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ds-modal__head" style={{ justifyContent: 'center', position: 'relative' }}>
              <div style={{ textAlign: 'center' }}>
                <small style={{ color: '#6b7570', fontSize: 12 }}>Criar relatório</small>
                <h3 style={{ marginTop: 2 }}>O que você gostaria de fazer?</h3>
              </div>
              <button
                type="button"
                className="ui-icon"
                style={{ position: 'absolute', right: 0, top: 0 }}
                aria-label="Fechar"
                onClick={() => setShowCreateReportModal(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="perf-report-choices">
              <button type="button" className="perf-report-choice" onClick={() => handleAddReportBlock('top_performers')}>
                <div className="perf-report-choice__left">
                  <span className="perf-report-choice__icon"><Star size={16} /></span>
                  <div>
                    <strong>Descobrir top performers</strong>
                    <small>Encontre seus melhores anúncios, canais e páginas usando qualquer quebra.</small>
                  </div>
                </div>
                <ChevronRight size={16} color="#7b8480" />
              </button>
              <button type="button" className="perf-report-choice" onClick={() => handleAddReportBlock('compare_groups')}>
                <div className="perf-report-choice__left">
                  <span className="perf-report-choice__icon"><ArrowLeftRight size={16} /></span>
                  <div>
                    <strong>Comparar grupos personalizados</strong>
                    <small>Compare canais de aquisição, formatos criativos ou grupos lado a lado.</small>
                  </div>
                </div>
                <ChevronRight size={16} color="#7b8480" />
              </button>
              <button type="button" className="perf-report-choice" onClick={() => handleAddReportBlock('creative_categorization')}>
                <div className="perf-report-choice__left">
                  <span className="perf-report-choice__icon"><Sparkles size={16} color="#c026d3" /></span>
                  <div>
                    <strong>Categorização criativa</strong>
                    <small>Separe automaticamente seus criativos em Novos, Vencedores e Fadiga.</small>
                  </div>
                </div>
                <ChevronRight size={16} color="#7b8480" />
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  )
}

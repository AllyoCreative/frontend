import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ExternalLink, PanelLeft } from 'lucide-react'
import { SsIcon } from '../components/SupersideIcons'
import { api, type PerformanceOverviewResponse } from '../services/api'

export function PerformancePage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [showSearch, setShowSearch] = useState(false)
  const [boardSearch, setBoardSearch] = useState('')
  const [period, setPeriod] = useState<'7d' | '30d' | '90d'>('30d')
  const [showExample, setShowExample] = useState(() => searchParams.get('exemplo') === '1')
  const [data, setData] = useState<PerformanceOverviewResponse | null>(null)
  const [loading, setLoading] = useState(true)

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

  const openExample = (next: boolean) => {
    setShowExample(next)
    setSearchParams(next ? { exemplo: '1' } : {}, { replace: true })
  }

  return (
    <div className="page-split">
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
              <summary className="ui-icon" aria-label="Opções">
                <SsIcon id="add" />
              </summary>
              <div className="ui-menu">
                <button type="button" onClick={() => openExample(true)}>Ver relatório de exemplo</button>
                <button type="button" onClick={() => navigate('/conta?tab=fontes')}>Conectar conta de anúncios</button>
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
                placeholder="Buscar painéis"
              />
            </label>
          )}

          {data?.hasExternalSources ? (
            <button
              type="button"
              className={`side-link${!showExample ? ' is-active' : ''}`}
              onClick={() => openExample(false)}
            >
              <SsIcon id="performance" />
              <span>Visão geral das fontes</span>
            </button>
          ) : (
            <div className="sidebar-empty">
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
        {showExample ? (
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
              <h1>Performance</h1>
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
              <h1>Performance</h1>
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
                <button type="button" className="ui-button" onClick={() => openExample(true)}>
                  Ver exemplo
                </button>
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
                        Os relatórios de mídia paga leem suas contas conectadas (Meta Ads, Google Ads ou Analytics). Enquanto isso, confira abaixo os indicadores reais da sua operação criativa na Allyo.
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

                {data && (
                  <>
                    <div className="account-summary">
                      <section>
                        <p>Projetos ativos / totais</p>
                        <strong>{data.internalMetrics.projectsActive} / {data.internalMetrics.projectsTotal}</strong>
                        <small>Em acompanhamento no workspace</small>
                      </section>
                      <section>
                        <p>Taxa de aprovação</p>
                        <strong>{data.internalMetrics.approvalRate}%</strong>
                        <small>{data.internalMetrics.approvedDesigns} de {data.internalMetrics.designsTotal} entregas aprovadas</small>
                      </section>
                      <section>
                        <p>Tarefas concluídas ({period})</p>
                        <strong>{data.internalMetrics.completedTasks} / {data.internalMetrics.tasksTotal}</strong>
                        <small>{data.internalMetrics.creditsSpentInPeriod} créditos utilizados</small>
                      </section>
                    </div>

                    <section className="page-card">
                      <h2>Desempenho por projeto</h2>
                      {data.byProject.length === 0 ? (
                        <p>Nenhum projeto registrado ainda.</p>
                      ) : (
                        <div style={{ display: 'grid', gap: 10 }}>
                          {data.byProject
                            .filter((p) => !boardSearch.trim() || p.name.toLowerCase().includes(boardSearch.toLowerCase()))
                            .map((proj) => (
                              <div
                                key={proj.projectId}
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
                                  <strong>{proj.name}</strong>
                                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                                    {proj.service} · {proj.tasksCount} tarefa(s) · {proj.approvedCount}/{proj.designsCount} entrega(s) aprovada(s)
                                  </div>
                                </div>
                                <button type="button" className="ui-button" onClick={() => navigate(`/projetos/${proj.projectId}`)}>
                                  <ExternalLink size={14} /> Abrir projeto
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
    </div>
  )
}

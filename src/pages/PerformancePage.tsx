import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BarChart3, ExternalLink, PlugZap, Sparkles } from 'lucide-react'
import { api, type PerformanceOverviewResponse } from '../services/api'

export function PerformancePage() {
  const navigate = useNavigate()
  const [period, setPeriod] = useState<'7d' | '30d' | '90d'>('30d')
  const [showDemo, setShowDemo] = useState(false)
  const [data, setData] = useState<PerformanceOverviewResponse | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    api.getPerformanceOverview({ period, demo: showDemo }).then((res) => {
      if (!active) return
      setData(res)
      setLoading(false)
    }).catch(() => {
      if (!active) return
      setData(null)
      setLoading(false)
    })
    return () => { active = false }
  }, [period, showDemo])

  return (
    <div className="allyo-module-page">
      <header className="allyo-module-header">
        <div>
          <h1>Performance</h1>
          <p>Métricas operacionais reais da conta Allyo e acompanhamento de fontes conectadas.</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div className="allyo-pills" role="group" aria-label="Período">
            {([
              ['7d', '7 dias'],
              ['30d', '30 dias'],
              ['90d', '90 dias'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`allyo-pill-btn${period === key ? ' active' : ''}`}
                onClick={() => setPeriod(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <button type="button" className="secondary-button" onClick={() => navigate('/conta?tab=fontes')}>
            <PlugZap size={15} /> Gerenciar fontes
          </button>
        </div>
      </header>

      {data && !data.hasExternalSources && (
        <section className="allyo-card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', background: '#f7faf6' }}>
          <div>
            <span className="allyo-status-tag allyo-status-tag--sem_fonte">Sem fonte de mídia conectada</span>
            <h2 style={{ margin: '8px 0 4px', fontSize: 17 }}>Conecte Meta Ads, Google Ads ou Analytics para ver mídia paga</h2>
            <p style={{ margin: 0, color: '#5c6862', fontSize: 13 }}>
              Enquanto nenhuma conta externa estiver conectada, exibimos as métricas verificáveis da sua operação criativa na Allyo.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="primary-button" onClick={() => navigate('/conta?tab=fontes')}>
              Conectar fonte de dados
            </button>
            <button type="button" className="secondary-button" onClick={() => setShowDemo((curr) => !curr)}>
              <Sparkles size={15} />
              {showDemo ? 'Ocultar exemplo ilustrativo' : 'Visualizar exemplo ilustrativo'}
            </button>
          </div>
        </section>
      )}

      {loading ? (
        <div className="allyo-card">Carregando indicadores...</div>
      ) : data ? (
        <>
          <section className="allyo-grid-3">
            <article className="allyo-card">
              <small style={{ color: '#647069' }}>Projetos ativos / totais</small>
              <strong style={{ display: 'block', fontSize: 26, marginTop: 6 }}>
                {data.internalMetrics.projectsActive} / {data.internalMetrics.projectsTotal}
              </strong>
            </article>
            <article className="allyo-card">
              <small style={{ color: '#647069' }}>Taxa de aprovação das entregas</small>
              <strong style={{ display: 'block', fontSize: 26, marginTop: 6 }}>
                {data.internalMetrics.approvalRate}%
              </strong>
              <small style={{ color: '#647069' }}>
                {data.internalMetrics.approvedDesigns} de {data.internalMetrics.designsTotal} entregas aprovadas
              </small>
            </article>
            <article className="allyo-card">
              <small style={{ color: '#647069' }}>Tarefas concluídas / créditos ({period})</small>
              <strong style={{ display: 'block', fontSize: 26, marginTop: 6 }}>
                {data.internalMetrics.completedTasks} / {data.internalMetrics.tasksTotal}
              </strong>
              <small style={{ color: '#647069' }}>{data.internalMetrics.creditsSpentInPeriod} créditos utilizados</small>
            </article>
          </section>

          {data.demoData && (
            <section className="allyo-card" style={{ borderColor: '#c7d2fe', background: '#f8faff' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <span className="allyo-status-tag allyo-status-tag--demo">Modo de demonstração explícito</span>
                  <h2 style={{ margin: '6px 0 0', fontSize: 17 }}>{data.demoData.label}</h2>
                </div>
              </div>
              <div className="allyo-grid-2" style={{ marginBottom: 14 }}>
                {data.demoData.kpis.map((kpi) => (
                  <div key={kpi.label} style={{ background: '#fff', border: '1px solid #e0e7ff', borderRadius: 12, padding: 12 }}>
                    <small style={{ color: '#5c6862' }}>{kpi.label}</small>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 4 }}>
                      <strong style={{ fontSize: 20 }}>{kpi.value}</strong>
                      <span style={{ fontSize: 12, fontWeight: 700, color: '#0b5d3b' }}>{kpi.delta}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="floating-panel__list">
                {data.demoData.campaigns.map((camp) => (
                  <div key={camp.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 10, background: '#fff', borderRadius: 10, border: '1px solid #e5e7eb', flexWrap: 'wrap', gap: 8 }}>
                    <div>
                      <strong>{camp.name}</strong>
                      <div style={{ fontSize: 12, color: '#647069' }}>{camp.channel} · Gasto {camp.spend} · CTR {camp.ctr} · ROAS {camp.roas}</div>
                    </div>
                    <span className="allyo-status-tag allyo-status-tag--demo">{camp.status}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="allyo-card">
            <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: 17 }}>Desempenho por projeto</h2>
              <BarChart3 size={18} color="#004c46" />
            </header>
            {data.byProject.length === 0 ? (
              <p style={{ margin: 0, color: '#647069' }}>Nenhum projeto registrado ainda.</p>
            ) : (
              <div className="floating-panel__list">
                {data.byProject.map((proj) => (
                  <div key={proj.projectId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', border: '1px solid #ecefe9', borderRadius: 12, flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <strong>{proj.name}</strong>
                      <div style={{ fontSize: 12, color: '#647069' }}>
                        {proj.service} · {proj.tasksCount} tarefa(s) · {proj.approvedCount}/{proj.designsCount} entrega(s) aprovada(s)
                      </div>
                    </div>
                    <button type="button" className="secondary-button" onClick={() => navigate(`/projetos/${proj.projectId}`)}>
                      <ExternalLink size={14} /> Abrir projeto
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      ) : (
        <div className="allyo-card">Não foi possível carregar os dados de performance.</div>
      )}
    </div>
  )
}

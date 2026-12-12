import { type FormEvent, useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Play, Sparkles, Trash2 } from 'lucide-react'
import { useApp } from '../AppContext'
import { SsIcon } from '../components/SupersideIcons'
import { api, type WorkspaceLoopItem } from '../services/api'

const STATUS_LABELS: Record<string, string> = {
  agendado: 'Agendado',
  executado: 'Executado',
  falhou: 'Falhou',
  sem_fonte: 'Sem fonte conectada',
}

export function LoopsPage() {
  const { notify, brands } = useApp()
  const navigate = useNavigate()
  const { id: selectedLoopId } = useParams()
  const [loops, setLoops] = useState<WorkspaceLoopItem[]>([])
  const [defaultTimezone, setDefaultTimezone] = useState('America/Sao_Paulo')
  const [loading, setLoading] = useState(true)
  const [runningId, setRunningId] = useState<string | null>(null)
  const [showDetailRail, setShowDetailRail] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [name, setName] = useState('')
  const [prompt, setPrompt] = useState('')
  const [cadence, setCadence] = useState<'Diário' | 'Semanal' | 'Mensal'>('Semanal')
  const [timezone, setTimezone] = useState('America/Sao_Paulo')
  const [sourceType, setSourceType] = useState<'internal_projects' | 'brand_kit' | 'external_ads'>('internal_projects')
  const [brandId, setBrandId] = useState('')
  const [siteUrl, setSiteUrl] = useState('')
  const [competitorsText, setCompetitorsText] = useState('')
  const [runningQuickstart, setRunningQuickstart] = useState(false)

  const loadLoops = useCallback(async () => {
    try {
      const res = await api.getLoops()
      setLoops(res.loops || [])
      setDefaultTimezone(res.defaultTimezone || 'America/Sao_Paulo')
    } catch {
      setLoops([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    api.getLoops().then((res) => {
      if (!active) return
      setLoops(res.loops || [])
      setDefaultTimezone(res.defaultTimezone || 'America/Sao_Paulo')
      setLoading(false)
    }).catch(() => {
      if (!active) return
      setLoops([])
      setLoading(false)
    })
    return () => { active = false }
  }, [])

  const handleCreateLoop = async (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim() || !prompt.trim()) return
    try {
      const created = await api.createLoop({
        name: name.trim(),
        prompt: prompt.trim(),
        cadence,
        timezone: timezone || defaultTimezone,
        sourceType,
        brandId: brandId || null,
      })
      setShowModal(false)
      setName('')
      setPrompt('')
      await loadLoops()
      notify('Loop criado com sucesso.')
      navigate(`/loops/${created.id}`)
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Erro ao criar Loop.')
    }
  }

  const handleToggleStatus = async (loop: WorkspaceLoopItem) => {
    const nextStatus = loop.status === 'ativo' ? 'pausado' : 'ativo'
    try {
      const updated = await api.updateLoop(loop.id, { status: nextStatus })
      setLoops((curr) => curr.map((item) => item.id === loop.id ? updated : item))
      notify(nextStatus === 'ativo' ? 'Loop ativado.' : 'Loop pausado.')
    } catch {
      notify('Não foi possível alterar o status do Loop.')
    }
  }

  const handleUpdateCadence = async (loop: WorkspaceLoopItem, nextCadence: 'Diário' | 'Semanal' | 'Mensal', nextTimezone: string) => {
    try {
      const updated = await api.updateLoop(loop.id, { cadence: nextCadence, timezone: nextTimezone })
      setLoops((curr) => curr.map((item) => item.id === loop.id ? updated : item))
      notify('Agendamento atualizado.')
    } catch {
      notify('Não foi possível salvar o agendamento.')
    }
  }

  const handleRunNow = async (loop: WorkspaceLoopItem) => {
    setRunningId(loop.id)
    try {
      const uniqueKey = typeof window !== 'undefined' && window.crypto?.randomUUID
        ? window.crypto.randomUUID()
        : `manual-${loop.id}-${loops.length}`
      const run = await api.runLoop(loop.id, { idempotencyKey: `manual-${loop.id}-${uniqueKey}` })
      await loadLoops()
      if (run.status === 'sem_fonte') {
        notify('Execução bloqueada: conecte uma fonte de dados em Conta > Fontes de dados.')
      } else {
        notify('Loop executado e relatório publicado na Inbox.')
        if (run.inboxThreadId) {
          navigate(`/inbox/${run.inboxThreadId}`)
        }
      }
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Erro ao executar o Loop.')
    } finally {
      setRunningId(null)
    }
  }

  const handleQuickstartBrand = async (event: FormEvent) => {
    event.preventDefault()
    if (!siteUrl.trim()) return
    setRunningQuickstart(true)
    try {
      const competitors = competitorsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      const res = await api.quickstartBrandLoops({
        websiteUrl: siteUrl.trim(),
        competitors,
      })
      await loadLoops()
      setSiteUrl('')
      setCompetitorsText('')
      notify('Relatório de mercado + 5 conceitos publicados na sua Inbox!')
      if (res.primaryThreadId) {
        navigate(`/inbox/${res.primaryThreadId}`)
      } else {
        navigate('/inbox')
      }
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Não foi possível gerar os relatórios.')
    } finally {
      setRunningQuickstart(false)
    }
  }

  const handleDelete = async (loop: WorkspaceLoopItem) => {
    try {
      await api.deleteLoop(loop.id)
      setLoops((curr) => curr.filter((item) => item.id !== loop.id))
      notify('Loop removido.')
      if (selectedLoopId === loop.id) navigate('/loops')
    } catch {
      notify('Não foi possível remover o Loop.')
    }
  }

  const selectedLoop = selectedLoopId ? loops.find((l) => l.id === selectedLoopId) : null

  if (selectedLoopId) {
    if (loading) {
      return <section className="page-body"><div className="page-card">Carregando Loop...</div></section>
    }
    if (!selectedLoop) {
      return (
        <section className="page-body">
          <div className="ui-empty boxed">
            <div className="empty-icon"><SsIcon id="loop" /></div>
            <h2>Loop não encontrado</h2>
            <button type="button" className="ui-button" onClick={() => navigate('/loops')}>Voltar para Loops</button>
          </div>
        </section>
      )
    }

    return (
      <>
        <header className="page-breadcrumb">
          <div>
            <button type="button" className="breadcrumb-link" onClick={() => navigate('/loops')}>Loops</button>
            <span aria-hidden="true">›</span>
            <strong>{selectedLoop.name}</strong>
          </div>
          <div className="ui-tools">
            <span style={{ fontSize: 13, color: 'var(--muted)' }}>
              {selectedLoop.status === 'ativo' ? 'Ativo' : 'Pausado'}
            </span>
            <button
              type="button"
              className="ui-switch"
              role="switch"
              aria-label={`Alternar status de ${selectedLoop.name}`}
              aria-checked={selectedLoop.status === 'ativo'}
              onClick={() => void handleToggleStatus(selectedLoop)}
            >
              <span aria-hidden="true">{selectedLoop.status === 'ativo' ? '✓' : ''}</span>
            </button>
            <button
              type="button"
              className="ui-button primary"
              disabled={runningId === selectedLoop.id}
              onClick={() => void handleRunNow(selectedLoop)}
            >
              <Play size={14} /> {runningId === selectedLoop.id ? 'Executando...' : 'Executar agora'}
            </button>
            <button
              type="button"
              className="ui-icon"
              aria-label={`Excluir ${selectedLoop.name}`}
              onClick={() => void handleDelete(selectedLoop)}
            >
              <Trash2 size={15} />
            </button>
          </div>
        </header>

        <div className="detail-tabs">
          <span style={{ fontWeight: 500 }}>Execuções ({selectedLoop.runs.length})</span>
          <button
            type="button"
            className="ui-icon"
            aria-label="Alternar configurações do Loop"
            onClick={() => setShowDetailRail((r) => !r)}
          >
            <SsIcon id="brief" />
          </button>
        </div>

        <div className={`detail-layout${showDetailRail ? '' : ' wide'}`}>
          <div className="run-list">
            {selectedLoop.runs.length === 0 ? (
              <div className="ui-empty boxed">
                <div className="empty-icon"><SsIcon id="loop" /></div>
                <h2>Nenhuma execução ainda</h2>
                <p>Clique em "Executar agora" para rodar este Loop imediatamente.</p>
              </div>
            ) : (
              selectedLoop.runs.map((run) => (
                <article key={run.id}>
                  <span className={`ui-badge ${run.status === 'executado' ? 'ui-badge--green' : run.status === 'sem_fonte' ? 'ui-badge--amber' : ''}`}>
                    {STATUS_LABELS[run.status] || run.status}
                  </span>
                  <h2>{run.summary}</h2>
                  {run.errorMessage && <p style={{ color: '#991b1b' }}>{run.errorMessage}</p>}
                  <div className="ui-tools" style={{ marginTop: 8 }}>
                    {run.status === 'sem_fonte' && (
                      <button type="button" className="ui-button" onClick={() => navigate('/conta?tab=fontes')}>
                        Conectar fonte de dados
                      </button>
                    )}
                    {run.status === 'executado' && (
                      <button type="button" className="ui-button" onClick={() => navigate('/library?tab=reports')}>
                        Ver relatório na Biblioteca
                      </button>
                    )}
                  </div>
                </article>
              ))
            )}
          </div>

          {showDetailRail && (
            <aside className="detail-rail">
              <div className="loop-settings">
                <h2><SsIcon id="loop" /> {selectedLoop.name}</h2>
                <form
                  className="ui-form page-card"
                  onSubmit={(e) => {
                    e.preventDefault()
                    const formData = new FormData(e.currentTarget)
                    void handleUpdateCadence(
                      selectedLoop,
                      (formData.get('cadence') as 'Diário' | 'Semanal' | 'Mensal') || 'Semanal',
                      String(formData.get('timezone') || defaultTimezone)
                    )
                  }}
                >
                  <label>
                    Frequência
                    <select name="cadence" defaultValue={selectedLoop.cadence}>
                      <option value="Diário">Diário</option>
                      <option value="Semanal">Semanal</option>
                      <option value="Mensal">Mensal</option>
                    </select>
                  </label>
                  <label>
                    Fuso horário
                    <input name="timezone" defaultValue={selectedLoop.timezone} />
                  </label>
                  <label>
                    Instrução do Loop
                    <textarea rows={3} readOnly value={selectedLoop.prompt} />
                  </label>
                  <button type="submit" className="ui-button primary">Salvar agendamento</button>
                </form>
              </div>
            </aside>
          )}
        </div>
      </>
    )
  }

  return (
    <section className="page-body">
      <header className="page-heading">
        <h1>Loops</h1>
        <div className="ui-tools">
          <button
            type="button"
            className="ui-button primary"
            onClick={() => {
              setTimezone(defaultTimezone)
              setShowModal(true)
            }}
          >
            <SsIcon id="add" /> Novo Loop
          </button>
        </div>
      </header>

      <form className="loop-quickstart-card" onSubmit={handleQuickstartBrand}>
        <div className="loop-quickstart-card__head">
          <strong><Sparkles size={15} /> Análise automática pelo site da marca</strong>
          <p>Informe o site (e concorrentes opcionais) para gerar automaticamente o Relatório de Mercado + 5 Conceitos de Anúncios na sua Inbox.</p>
        </div>
        <div className="acc-field" style={{ flex: '1 1 240px' }}>
          <label htmlFor="loop-site-url">Site da marca</label>
          <input
            id="loop-site-url"
            value={siteUrl}
            onChange={(e) => setSiteUrl(e.target.value)}
            placeholder="https://suamarca.com.br"
            required
          />
        </div>
        <div className="acc-field" style={{ flex: '1 1 240px' }}>
          <label htmlFor="loop-competitors">Concorrentes (opcional, separados por vírgula)</label>
          <input
            id="loop-competitors"
            value={competitorsText}
            onChange={(e) => setCompetitorsText(e.target.value)}
            placeholder="Ex.: 123 Marcas, Direção Marcas, PINC"
          />
        </div>
        <button type="submit" className="ui-button primary" style={{ height: 40 }} disabled={runningQuickstart || !siteUrl.trim()}>
          <Sparkles size={14} /> {runningQuickstart ? 'Gerando relatórios...' : 'Gerar na Inbox'}
        </button>
      </form>

      {loading ? (
        <div className="page-card">Carregando Loops...</div>
      ) : loops.length === 0 ? (
        <div className="ui-empty boxed">
          <div className="empty-icon"><SsIcon id="loop" /></div>
          <h2>Nenhum Loop configurado</h2>
          <p>
            Automatize relatórios periódicos sobre seus projetos, ativos do Brand Kit ou fontes de mídia conectadas ({defaultTimezone}).
          </p>
          <button type="button" className="ui-button primary" onClick={() => setShowModal(true)}>
            <SsIcon id="add" /> Criar primeiro Loop
          </button>
        </div>
      ) : (
        <div className="loop-table">
          <div className="loop-head">
            <span>Nome</span>
            <span>Agendamento e fonte</span>
            <span>Ações</span>
            <span>Ativo</span>
          </div>
          {loops.map((loop) => (
            <div key={loop.id} className="loop-row">
              <button
                type="button"
                className="loop-name"
                onClick={() => navigate(`/loops/${loop.id}`)}
              >
                <span className="folder-tint"><SsIcon id="loop" /></span>
                <span>{loop.name}</span>
              </button>
              <span style={{ color: 'var(--muted)', fontSize: 13 }}>
                {loop.cadence} · {loop.timezone} · {loop.runs.length} execuções
              </span>
              <div className="ui-tools">
                <button
                  type="button"
                  className="ui-button compact"
                  disabled={runningId === loop.id}
                  onClick={() => void handleRunNow(loop)}
                >
                  {runningId === loop.id ? '...' : 'Executar'}
                </button>
              </div>
              <div>
                <button
                  type="button"
                  className="ui-switch"
                  role="switch"
                  aria-label={`Alternar ${loop.name}`}
                  aria-checked={loop.status === 'ativo'}
                  onClick={() => void handleToggleStatus(loop)}
                >
                  <span aria-hidden="true">{loop.status === 'ativo' ? '✓' : ''}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div
          className="account-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-loop-title"
          onMouseDown={(e) => { if (e.target === e.currentTarget) setShowModal(false) }}
        >
          <form onSubmit={handleCreateLoop}>
            <header>
              <div>
                <h2 id="new-loop-title">Novo Loop automatizado</h2>
                <p>Configure a cadência, fuso horário e fonte de dados.</p>
              </div>
              <button type="button" onClick={() => setShowModal(false)} aria-label="Fechar">×</button>
            </header>
            <label>
              Nome do Loop
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Resumo semanal de entregas" required />
            </label>
            <label>
              Instrução / Prompt do relatório
              <input value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Consolidar projetos ativos, entregas aprovadas e prazos" required />
            </label>
            <label>
              Cadência
              <select value={cadence} onChange={(e) => setCadence(e.target.value as 'Diário' | 'Semanal' | 'Mensal')}>
                <option value="Diário">Diário</option>
                <option value="Semanal">Semanal</option>
                <option value="Mensal">Mensal</option>
              </select>
            </label>
            <label>
              Fuso horário do workspace
              <input value={timezone} onChange={(e) => setTimezone(e.target.value)} required />
            </label>
            <label>
              Fonte dos dados
              <select value={sourceType} onChange={(e) => setSourceType(e.target.value as 'internal_projects' | 'brand_kit' | 'external_ads')}>
                <option value="internal_projects">Projetos e tarefas Allyo (interno)</option>
                <option value="brand_kit">Recursos do Brand Kit (interno)</option>
                <option value="external_ads">Mídia paga externa (requer fonte conectada)</option>
              </select>
            </label>
            {brands.length > 0 && (
              <label>
                Marca vinculada (opcional)
                <select value={brandId} onChange={(e) => setBrandId(e.target.value)}>
                  <option value="">Todas as marcas</option>
                  {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </label>
            )}
            <footer>
              <button type="button" className="ui-button" onClick={() => setShowModal(false)}>Cancelar</button>
              <button type="submit" className="ui-button primary">Criar Loop</button>
            </footer>
          </form>
        </div>
      )}
    </section>
  )
}

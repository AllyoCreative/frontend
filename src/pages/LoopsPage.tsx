import { type FormEvent, useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Pause, Play, Plus, Repeat, Trash2 } from 'lucide-react'
import { useApp } from '../AppContext'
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
  const [loops, setLoops] = useState<WorkspaceLoopItem[]>([])
  const [defaultTimezone, setDefaultTimezone] = useState('America/Sao_Paulo')
  const [loading, setLoading] = useState(true)
  const [runningId, setRunningId] = useState<string | null>(null)
  const [showModal, setShowModal] = useState(false)
  const [name, setName] = useState('')
  const [prompt, setPrompt] = useState('')
  const [cadence, setCadence] = useState<'Diário' | 'Semanal' | 'Mensal'>('Semanal')
  const [timezone, setTimezone] = useState('America/Sao_Paulo')
  const [sourceType, setSourceType] = useState<'internal_projects' | 'brand_kit' | 'external_ads'>('internal_projects')
  const [brandId, setBrandId] = useState('')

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
      await api.createLoop({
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
        notify('Loop executado e relatório gerado.')
      }
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Erro ao executar o Loop.')
    } finally {
      setRunningId(null)
    }
  }

  const handleDelete = async (loop: WorkspaceLoopItem) => {
    try {
      await api.deleteLoop(loop.id)
      setLoops((curr) => curr.filter((item) => item.id !== loop.id))
      notify('Loop removido.')
    } catch {
      notify('Não foi possível remover o Loop.')
    }
  }

  return (
    <div className="allyo-module-page">
      <header className="allyo-module-header">
        <div>
          <h1>Loops</h1>
          <p>Rotinas automatizadas com fuso do workspace ({defaultTimezone}), histórico idempotente e relatórios recorrentes.</p>
        </div>
        <button
          type="button"
          className="primary-button"
          onClick={() => {
            setTimezone(defaultTimezone)
            setShowModal(true)
          }}
        >
          <Plus size={16} /> Criar Loop
        </button>
      </header>

      {loading ? (
        <div className="allyo-card">Carregando Loops...</div>
      ) : loops.length === 0 ? (
        <div className="allyo-card" style={{ textAlign: 'center', padding: 48 }}>
          <Repeat size={28} color="#6b7670" style={{ margin: '0 auto 10px' }} />
          <h2 style={{ margin: '0 0 6px', fontSize: 18 }}>Nenhum Loop configurado ainda</h2>
          <p style={{ margin: '0 0 16px', color: '#6b7670' }}>
            Automatize diagnósticos semanais dos seus projetos, ativos do Brand Kit ou fontes de mídia conectadas.
          </p>
          <button type="button" className="primary-button" onClick={() => setShowModal(true)}>
            <Plus size={16} /> Criar primeiro Loop
          </button>
        </div>
      ) : (
        <div className="floating-panel__list" style={{ gap: 14 }}>
          {loops.map((loop) => (
            <article key={loop.id} className="allyo-card" style={{ display: 'grid', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <h2 style={{ margin: 0, fontSize: 17 }}>{loop.name}</h2>
                    <span className={`allyo-status-tag allyo-status-tag--${loop.status}`}>
                      {loop.status === 'ativo' ? 'Ativo' : 'Pausado'}
                    </span>
                  </div>
                  <p style={{ margin: '4px 0 0', fontSize: 13, color: '#5c6862' }}>
                    {loop.cadence} · Fuso: {loop.timezone} · Fonte: {loop.sourceType === 'external_ads' ? 'Mídia externa' : loop.sourceType === 'brand_kit' ? 'Brand Kit' : 'Projetos internos'}
                  </p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button
                    type="button"
                    className="primary-button"
                    disabled={runningId === loop.id}
                    onClick={() => handleRunNow(loop)}
                  >
                    <Play size={14} /> {runningId === loop.id ? 'Executando...' : 'Executar agora'}
                  </button>
                  <button type="button" className="secondary-button" onClick={() => handleToggleStatus(loop)}>
                    {loop.status === 'ativo' ? <Pause size={14} /> : <Play size={14} />}
                    {loop.status === 'ativo' ? 'Pausar' : 'Ativar'}
                  </button>
                  <button type="button" className="secondary-button" aria-label={`Excluir ${loop.name}`} onClick={() => handleDelete(loop)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <div style={{ background: '#f6f8f5', borderRadius: 10, padding: '10px 12px', fontSize: 13, color: '#27352e' }}>
                {loop.prompt}
              </div>

              <div>
                <strong style={{ display: 'block', fontSize: 12, color: '#647069', marginBottom: 6 }}>
                  HISTÓRICO DE EXECUÇÃO ({loop.runs.length})
                </strong>
                {loop.runs.length === 0 ? (
                  <small style={{ color: '#647069' }}>Nenhuma execução realizada ainda.</small>
                ) : (
                  <div className="floating-panel__list">
                    {loop.runs.slice(0, 4).map((run) => (
                      <div key={run.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 10, border: '1px solid #e7ebe5', flexWrap: 'wrap' }}>
                        <div>
                          <span className={`allyo-status-tag allyo-status-tag--${run.status}`}>
                            {STATUS_LABELS[run.status] || run.status}
                          </span>
                          <span style={{ marginLeft: 10, fontSize: 13 }}>{run.summary}</span>
                          {run.errorMessage && <div style={{ fontSize: 12, color: '#991b1b', marginTop: 2 }}>{run.errorMessage}</div>}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          {run.status === 'sem_fonte' && (
                            <button type="button" className="secondary-button" onClick={() => navigate('/conta?tab=fontes')}>
                              Conectar fonte
                            </button>
                          )}
                          {run.status === 'executado' && (
                            <button type="button" className="secondary-button" onClick={() => navigate('/library')}>
                              Ver relatório
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {showModal && (
        <div className="account-modal" role="dialog" aria-modal="true" aria-labelledby="new-loop-title" onMouseDown={(e) => { if (e.target === e.currentTarget) setShowModal(false) }}>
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
              <button type="button" className="secondary-button" onClick={() => setShowModal(false)}>Cancelar</button>
              <button type="submit" className="primary-button">Criar Loop</button>
            </footer>
          </form>
        </div>
      )}
    </div>
  )
}

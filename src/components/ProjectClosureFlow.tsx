import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { CheckCircle2, Star, X } from 'lucide-react'
import { api, type ProjectClosureState } from '../services/api'

interface ProjectClosureCardProps {
  projectId: string
  projectName: string
  userName?: string
  refreshKey?: number | string
  externalSurveyOpen?: boolean
  surveyTaskId?: string | null
  surveyTaskTitle?: string | null
  onExternalSurveyClose?: () => void
  surveyOnly?: boolean
  onNotify?: (msg: string) => void
  onStatusChange?: (status: 'confirmed' | 'needs_more' | 'pending') => void
}

function formatClosureTimestamp(iso?: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

export function ProjectClosureCard({
  projectId,
  projectName,
  userName = 'Você',
  refreshKey,
  externalSurveyOpen = false,
  surveyTaskId = null,
  surveyTaskTitle = null,
  onExternalSurveyClose,
  surveyOnly = false,
  onNotify,
  onStatusChange,
}: ProjectClosureCardProps) {
  const [closure, setClosure] = useState<ProjectClosureState | null>(null)
  const [busy, setBusy] = useState(false)
  const [surveyOpen, setSurveyOpen] = useState(false)
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(1)
  const [nps, setNps] = useState<number | null>(null)
  const [quality, setQuality] = useState<number | null>(null)
  const [responsiveness, setResponsiveness] = useState<number | null>(null)
  const [valueForMoney, setValueForMoney] = useState<number | null>(null)
  const [hoveredStar, setHoveredStar] = useState(0)
  const [comment, setComment] = useState('')
  const [savingSurvey, setSavingSurvey] = useState(false)

  useEffect(() => {
    let active = true
    api.getProjectClosure(projectId).then((res) => {
      if (active) setClosure(res.closure)
    }).catch(() => {
      if (active) setClosure(null)
    })
    return () => { active = false }
  }, [projectId, refreshKey])

  useEffect(() => {
    if (!externalSurveyOpen) return
    if (!surveyTaskId && closure?.survey) {
      onExternalSurveyClose?.()
      return
    }
    setStep(1)
    setNps(null)
    setQuality(null)
    setResponsiveness(null)
    setValueForMoney(null)
    setComment('')
    setSurveyOpen(true)
  }, [closure?.survey, externalSurveyOpen, onExternalSurveyClose, surveyTaskId])

  const closeSurvey = () => {
    setSurveyOpen(false)
    onExternalSurveyClose?.()
  }

  if (surveyOnly && !surveyOpen) return null
  if (!surveyOnly && !closure && !surveyOpen) return null

  const firstName = (userName || 'Você').trim().split(/\s+/)[0]

  const handleAction = async (action: 'confirm' | 'needs_more' | 'undo') => {
    if (busy) return
    setBusy(true)
    try {
      const res = await api.respondProjectClosure(projectId, { action })
      setClosure(res.closure)
      if (res.closure?.status) {
        onStatusChange?.(res.closure.status)
      }
      if (action === 'confirm' && !res.closure?.survey) {
        setStep(1)
        setNps(null)
        setQuality(null)
        setResponsiveness(null)
        setValueForMoney(null)
        setComment('')
        setSurveyOpen(true)
      } else if (action === 'needs_more') {
        onNotify?.('Avisamos a equipe que você ainda precisa de ajustes.')
      }
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Não foi possível registrar sua resposta.')
    } finally {
      setBusy(false)
    }
  }

  const submitSurvey = async () => {
    if (savingSurvey) return
    setSavingSurvey(true)
    try {
      const res = await api.respondProjectClosure(projectId, {
        action: 'survey',
        taskId: surveyTaskId || undefined,
        survey: {
          nps: nps ?? undefined,
          quality: quality ?? undefined,
          responsiveness: responsiveness ?? undefined,
          valueForMoney: valueForMoney ?? undefined,
          comment: comment.trim() || undefined,
        },
      })
      if (res.closure) setClosure(res.closure)
      setStep(6)
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Não foi possível enviar o feedback.')
    } finally {
      setSavingSurvey(false)
    }
  }

  const renderStarStep = (
    title: string,
    description: string,
    midLabel: string,
    currentVal: number | null,
    onPick: (val: number) => void,
  ) => (
    <div style={{ textAlign: 'center', padding: '4px 0 8px' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', textAlign: 'left', marginBottom: 14 }}>
        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 500, color: '#1b1d1f' }}>{title}</h3>
        <button
          type="button"
          onClick={closeSurvey}
          aria-label="Fechar"
          style={{ border: 0, background: 'transparent', color: '#6b7280', cursor: 'pointer', padding: 2 }}
        >
          <X size={16} />
        </button>
      </div>
      <p style={{ margin: '0 0 18px', textAlign: 'left', fontSize: 13.5, lineHeight: 1.5, color: '#374151' }}>
        {description}
      </p>
      <div
        style={{ display: 'inline-flex', gap: 6, marginBottom: 8 }}
        onMouseLeave={() => setHoveredStar(0)}
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = (hoveredStar || currentVal || 0) >= star
          return (
            <button
              key={star}
              type="button"
              onMouseEnter={() => setHoveredStar(star)}
              onClick={() => {
                setHoveredStar(0)
                onPick(star)
              }}
              aria-label={`${star} estrela${star > 1 ? 's' : ''}`}
              style={{
                border: 0,
                background: 'transparent',
                padding: 2,
                cursor: 'pointer',
                color: filled ? '#1b382f' : '#9ca3af',
                transition: 'transform 0.12s ease',
              }}
            >
              <Star size={28} strokeWidth={1.5} fill={filled ? '#1b382f' : 'none'} />
            </button>
          )
        })}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', width: 176, margin: '0 auto', fontSize: 11, color: '#6b7280' }}>
        <span>Muito ruim</span>
        <span>{midLabel}</span>
        <span>Excelente</span>
      </div>
    </div>
  )

  return (
    <>
      {!surveyOnly && closure && (
      <div
        style={{
          margin: '14px 0 4px',
          padding: '16px 18px',
          borderRadius: 14,
          background: '#f5f6f5',
          border: '1px solid rgba(29, 30, 29, 0.06)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            fontSize: 11,
            letterSpacing: '0.04em',
            color: '#6b7280',
            marginBottom: 8,
          }}
        >
          <span>CONFIRMAÇÃO DE ENCERRAMENTO</span>
          <span>{formatClosureTimestamp(closure.requestedAt)}</span>
        </div>

        <p style={{ margin: '0 0 12px', fontSize: 14.5, fontWeight: 500, color: '#1b1d1f' }}>
          Você recebeu tudo o que solicitou?
        </p>

        {closure.status === 'pending' && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleAction('needs_more')}
              style={{
                height: 36,
                padding: '0 16px',
                borderRadius: 999,
                border: '1px solid #d1d5db',
                background: '#ffffff',
                color: '#1b1d1f',
                fontSize: 13,
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              Não, ainda preciso de algo
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleAction('confirm')}
              style={{
                height: 36,
                padding: '0 18px',
                borderRadius: 999,
                border: 0,
                background: '#1b382f',
                color: '#ffffff',
                fontSize: 13,
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              Sim, pode encerrar o projeto
            </button>
          </div>
        )}

        {closure.status === 'confirmed' && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              padding: '10px 14px',
              borderRadius: 10,
              background: '#dcfce7',
              color: '#14532d',
              fontSize: 13,
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
              <span>
                {closure.respondedBy || userName} marcou “Sim, pode encerrar o projeto”. Projeto concluído e entregas aprovadas.
              </span>
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleAction('undo')}
              style={{
                border: 0,
                background: 'transparent',
                color: '#14532d',
                fontSize: 12.5,
                fontWeight: 600,
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              Desfazer
            </button>
          </div>
        )}

        {closure.status === 'needs_more' && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              padding: '10px 14px',
              borderRadius: 10,
              background: '#ffffff',
              border: '1px solid #e5e7eb',
              color: '#374151',
              fontSize: 13,
            }}
          >
            <span>
              {closure.respondedBy || userName} marcou “Não, ainda preciso de algo”. Conte no chat o que gostaria de ajustar.
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleAction('undo')}
              style={{
                border: 0,
                background: 'transparent',
                color: '#1b382f',
                fontSize: 12.5,
                fontWeight: 600,
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              Desfazer
            </button>
          </div>
        )}
      </div>
      )}

      {surveyOpen && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 120,
            display: 'grid',
            placeItems: 'center',
            padding: 20,
            background: 'rgba(245, 246, 245, 0.55)',
            backdropFilter: 'blur(7px)',
          }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeSurvey()
          }}
        >
          <div
            style={{
              width: 'min(100%, 420px)',
              borderRadius: 16,
              background: '#ffffff',
              border: '1px solid rgba(29, 30, 29, 0.08)',
              boxShadow: '0 20px 50px rgba(0, 0, 0, 0.12)',
              padding: '22px 24px',
            }}
          >
            {step === 1 && (
              <div>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 18 }}>
                  <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.5, color: '#1b1d1f' }}>
                    {surveyTaskTitle ? (
                      <>Olá {firstName}! Parabéns por aprovar <strong>{surveyTaskTitle}</strong>. Com base nessa entrega, qual a probabilidade de nos recomendar a um amigo ou colega?</>
                    ) : (
                      <>Olá {firstName}! Parabéns por concluir o projeto <strong>{projectName}</strong>. Com base nessa experiência, qual a probabilidade de nos recomendar a um amigo ou colega?</>
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={closeSurvey}
                    aria-label="Fechar"
                    style={{ border: 0, background: 'transparent', color: '#6b7280', cursor: 'pointer', padding: 2 }}
                  >
                    <X size={16} />
                  </button>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 4 }}>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => {
                        setNps(num)
                        setStep(2)
                      }}
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 999,
                        border: '1px solid #e5e7eb',
                        background: nps === num ? '#1b382f' : '#ffffff',
                        color: nps === num ? '#ffffff' : '#1b1d1f',
                        fontSize: 12,
                        fontWeight: 500,
                        cursor: 'pointer',
                      }}
                    >
                      {num}
                    </button>
                  ))}
                </div>
                <div style={{ textAlign: 'right', marginTop: 6, fontSize: 11, color: '#6b7280' }}>
                  Muito provável
                </div>
              </div>
            )}

            {step === 2 && renderStarStep(
              'Qualidade das entregas criativas',
              `Como você avalia a qualidade geral das entregas da equipe Allyo no projeto ${projectName}?`,
              'Aceitável',
              quality,
              (val) => {
                setQuality(val)
                setStep(3)
              },
            )}

            {step === 3 && renderStarStep(
              'Agilidade e atendimento da equipe',
              `Como você avalia a agilidade e comunicação da equipe Allyo durante o projeto ${projectName}?`,
              'Aceitável',
              responsiveness,
              (val) => {
                setResponsiveness(val)
                setStep(4)
              },
            )}

            {step === 4 && renderStarStep(
              'Custo-benefício',
              `Pensando nos resultados obtidos em ${projectName}, como você avalia o custo-benefício deste projeto?`,
              'Justo',
              valueForMoney,
              (val) => {
                setValueForMoney(val)
                setStep(5)
              },
            )}

            {step === 5 && (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                  <h3 style={{ margin: 0, fontSize: 15.5, fontWeight: 500, color: '#1b1d1f' }}>
                    Algum comentário ou sugestão adicional?
                  </h3>
                  <button
                    type="button"
                    onClick={closeSurvey}
                    aria-label="Fechar"
                    style={{ border: 0, background: 'transparent', color: '#6b7280', cursor: 'pointer', padding: 2 }}
                  >
                    <X size={16} />
                  </button>
                </div>
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  rows={3}
                  placeholder="Compartilhe o que mais gostou ou o que podemos melhorar..."
                  style={{
                    width: '100%',
                    borderRadius: 10,
                    border: '1px solid #d1d5db',
                    padding: '10px 12px',
                    fontSize: 13.5,
                    fontFamily: 'inherit',
                    resize: 'vertical',
                    outline: 'none',
                  }}
                />
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}>
                  <button
                    type="button"
                    disabled={savingSurvey}
                    onClick={() => void submitSurvey()}
                    style={{
                      height: 36,
                      padding: '0 20px',
                      borderRadius: 999,
                      border: 0,
                      background: '#1b382f',
                      color: '#ffffff',
                      fontSize: 13,
                      fontWeight: 500,
                      cursor: 'pointer',
                    }}
                  >
                    {savingSurvey ? 'Enviando...' : 'Enviar'}
                  </button>
                </div>
              </div>
            )}

            {step === 6 && (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
                  <h3 style={{ margin: 0, fontSize: 15.5, fontWeight: 500, color: '#1b1d1f' }}>
                    Obrigado pelo seu feedback!
                  </h3>
                  <button
                    type="button"
                    onClick={closeSurvey}
                    aria-label="Fechar"
                    style={{ border: 0, background: 'transparent', color: '#6b7280', cursor: 'pointer', padding: 2 }}
                  >
                    <X size={16} />
                  </button>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    onClick={closeSurvey}
                    style={{
                      height: 36,
                      padding: '0 20px',
                      borderRadius: 999,
                      border: 0,
                      background: '#1b382f',
                      color: '#ffffff',
                      fontSize: 13,
                      fontWeight: 500,
                      cursor: 'pointer',
                    }}
                  >
                    Fechar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}

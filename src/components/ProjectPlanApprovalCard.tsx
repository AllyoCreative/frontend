import { useState } from 'react'
import { CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react'

interface ProjectPlanApprovalCardProps {
  projectId: string
  projectName: string
  description?: string | null
  scope?: string | null
  deliverables?: string[]
  objective?: string | null
  deadlineLabel: string
  estimatedCredits: number
  submittedAtLabel?: string
  approverName: string
  onReject: () => void
  onApprovedChange?: (approved: boolean) => void
}

export function ProjectPlanApprovalCard({
  projectId,
  projectName,
  description,
  scope,
  deliverables = [],
  objective,
  deadlineLabel,
  estimatedCredits,
  submittedAtLabel,
  approverName,
  onReject,
  onApprovedChange,
}: ProjectPlanApprovalCardProps) {
  const storageKey = `allyo-plan-approved:${projectId}`
  const [approved, setApproved] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(storageKey) === 'true'
    } catch {
      return false
    }
  })
  const [cardExpanded, setCardExpanded] = useState(true)
  const [briefExpanded, setBriefExpanded] = useState(false)

  const toggleApproved = (next: boolean) => {
    setApproved(next)
    try {
      if (next) window.localStorage.setItem(storageKey, 'true')
      else window.localStorage.removeItem(storageKey)
    } catch {
      // ignore storage errors
    }
    onApprovedChange?.(next)
  }

  return (
    <div className="ss-plan-approval-wrap">
      <article className="ss-plan-approval-card">
        <header className="ss-plan-approval-head">
          <div className="ss-plan-approval-meta">
            <span>PLANO DO PROJETO</span>
            <span className="ss-plan-version-pill">Versão 1</span>
            {submittedAtLabel && <small>{submittedAtLabel}</small>}
          </div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            {!approved && <span className="inbox-pending-pill">Ação pendente</span>}
            <button
              type="button"
              className="ui-icon"
              aria-label={cardExpanded ? 'Recolher plano' : 'Expandir plano'}
              onClick={() => setCardExpanded((v) => !v)}
            >
              {cardExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>
          </div>
        </header>

        {cardExpanded && (
          <>
            <div className="ss-plan-approval-sec">
              <h3>Briefing</h3>
              <p><strong>{projectName}</strong></p>
              {description && <p>{description}</p>}

              {briefExpanded && (
                <>
                  {scope && scope !== description && (
                    <div style={{ marginTop: 10 }}>
                      <h4>Escopo</h4>
                      <p style={{ whiteSpace: 'pre-wrap' }}>{scope}</p>
                    </div>
                  )}
                  {deliverables.length > 0 && (
                    <div style={{ marginTop: 10 }}>
                      <h4>Entregáveis</h4>
                      <ul>
                        {deliverables.map((item) => <li key={item}>{item}</li>)}
                      </ul>
                    </div>
                  )}
                  {objective && (
                    <div style={{ marginTop: 10 }}>
                      <h4>Objetivo e estratégia</h4>
                      <p>{objective}</p>
                    </div>
                  )}
                </>
              )}

              <button
                type="button"
                className="ss-plan-toggle-more"
                onClick={() => setBriefExpanded((v) => !v)}
              >
                {briefExpanded ? 'Mostrar menos' : 'Mostrar mais'}
                {briefExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              </button>
            </div>

            <div className="ss-plan-approval-divider" />

            <div className="ss-plan-approval-sec">
              <h3>Cronograma</h3>
              <ul>
                <li>Prazo do projeto: <strong>{deadlineLabel}</strong></li>
              </ul>
            </div>

            <div className="ss-plan-approval-divider" />

            <div className="ss-plan-approval-sec">
              <h3>Estimativa</h3>
              <small>Custo estimado</small>
              <strong className="ss-plan-approval-price">{estimatedCredits} créditos</strong>
            </div>
          </>
        )}
      </article>

      <div className="ss-plan-approval-prompt">
        <p>Você aprova este plano de projeto?</p>
        {approved ? (
          <div className="ss-plan-approved-banner">
            <span>
              <CheckCircle2 size={15} strokeWidth={2} />
              {approverName} aprovou o plano do projeto.
            </span>
            <button type="button" onClick={() => toggleApproved(false)}>
              Desfazer
            </button>
          </div>
        ) : (
          <div className="ss-plan-approval-btns">
            <button type="button" className="ss-plan-btn-no" onClick={onReject}>
              Não
            </button>
            <button type="button" className="ui-button primary" onClick={() => toggleApproved(true)}>
              Sim, aprovar plano do projeto
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

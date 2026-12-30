import { createPortal } from 'react-dom'
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowUp,
  Bold,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileText,
  Info,
  Italic,
  Link2,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  Paperclip,
  RotateCcw,
  Share2,
  Sparkles,
  Underline,
  X,
} from 'lucide-react'
import { useApp } from '../AppContext'
import {
  BRIEF_FAMILY_TEMPLATES,
  detectBriefFamily,
  prefillFromPrompt,
} from '../config/briefTemplates'

const LETTERS = ['A', 'B', 'C', 'D']

const FAMILY_CREDITS: Record<string, number> = {
  social: 4,
  video: 8,
  web: 10,
  deck: 6,
  brand: 6,
}

interface ChatLogRound {
  id: string
  pairs: Array<{ question: string; answer: string }>
}

export function BriefAssistantView({
  threadKey = 'default',
  initialPrompt,
  initialFamily,
  embedded = false,
  defaultDraftOpen = true,
  leadingControls,
  onDraftOpenChange,
  onProjectCreated,
}: {
  threadKey?: string
  initialPrompt: string
  initialFamily?: string | null
  embedded?: boolean
  defaultDraftOpen?: boolean
  leadingControls?: ReactNode
  onDraftOpenChange?: (open: boolean) => void
  onProjectCreated?: (projectId: string) => void
}) {
  const navigate = useNavigate()
  const { workspace, currentUser, brands, projects, addProject, notify } = useApp()

  const storageKey = `allyo-brief-draft:${threadKey}`
  const savedDraft = useMemo(() => {
    try {
      const raw = window.localStorage.getItem(storageKey)
      return raw ? (JSON.parse(raw) as { answers?: Record<string, string>; skippedIds?: string[]; submittedRounds?: ChatLogRound[]; promptHistory?: string[]; submittedProjectId?: string }) : null
    } catch {
      return null
    }
  }, [storageKey])

  const familyId = detectBriefFamily(initialPrompt, initialFamily)
  const template = BRIEF_FAMILY_TEMPLATES[familyId]

  const [promptHistory, setPromptHistory] = useState<string[]>(() => savedDraft?.promptHistory?.length ? savedDraft.promptHistory : [initialPrompt])
  const [answers, setAnswers] = useState<Record<string, string>>(() => savedDraft?.answers ?? prefillFromPrompt(initialPrompt))
  const [skippedIds, setSkippedIds] = useState<string[]>(() => savedDraft?.skippedIds ?? [])
  const [submittedRounds, setSubmittedRounds] = useState<ChatLogRound[]>(() => savedDraft?.submittedRounds ?? [])
  const [currentIdx, setCurrentIdx] = useState(0)
  const [customDraft, setCustomDraft] = useState('')
  const [selectedChoice, setSelectedChoice] = useState('')
  const [chatInput, setChatInput] = useState('')
  const [showDraftPane, setShowDraftPane] = useState(defaultDraftOpen)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [showSubmitModal, setShowSubmitModal] = useState(false)
  const [deadlineMode, setDeadlineMode] = useState<'asap' | 'specific'>('asap')
  const [specificDate, setSpecificDate] = useState('')
  const [submittingProject, setSubmittingProject] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submittedProjectId, setSubmittedProjectId] = useState<string | null>(() => savedDraft?.submittedProjectId ?? null)
  const [lastSavedLabel, setLastSavedLabel] = useState('Salvo automaticamente')
  const editorRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify({ answers, skippedIds, submittedRounds, promptHistory, submittedProjectId }))
    } catch {
      // ignore quota errors
    }
  }, [storageKey, answers, skippedIds, submittedRounds, promptHistory, submittedProjectId])

  const onDraftOpenChangeRef = useRef(onDraftOpenChange)
  useEffect(() => {
    onDraftOpenChangeRef.current = onDraftOpenChange
  }, [onDraftOpenChange])

  useEffect(() => {
    onDraftOpenChangeRef.current?.(showDraftPane)
  }, [showDraftPane])

  const execFormat = (command: string) => {
    editorRef.current?.focus()
    document.execCommand(command)
    setLastSavedLabel('Editado agora')
  }

  const pendingQuestions = useMemo(
    () => template.questions.filter((q) => !answers[q.id] && !skippedIds.includes(q.id)),
    [template.questions, answers, skippedIds]
  )

  // Show at most 4 questions per round, just like Superside (1 of 4 -> next round 1 of 3)
  const roundQuestions = useMemo(() => pendingQuestions.slice(0, 4), [pendingQuestions])
  const safeIdx = Math.min(currentIdx, Math.max(0, roundQuestions.length - 1))
  const activeQuestion = roundQuestions[safeIdx] || null

  const openGapsCount = useMemo(
    () => template.questions.filter((q) => !answers[q.id]).length,
    [template.questions, answers]
  )

  const activeBrand = brands[0]
  const brandLabel = activeBrand?.name || workspace?.name || 'Sua marca'
  const briefTitle = useMemo(() => {
    const channelPrefix = answers.channel ? `${answers.channel.split(' ')[0]} · ` : ''
    return `${channelPrefix}${template.label}`
  }, [answers.channel, template.label])

  const commitAnswer = (questionId: string, questionText: string, value: string) => {
    const clean = value.trim()
    if (!clean) return
    setAnswers((curr) => ({ ...curr, [questionId]: clean }))
    setSubmittedRounds((curr) => {
      const last = curr[curr.length - 1]
      if (last && last.pairs.length < 4) {
        return [...curr.slice(0, -1), { ...last, pairs: [...last.pairs, { question: questionText, answer: clean }] }]
      }
      return [...curr, { id: `round-${curr.length + 1}`, pairs: [{ question: questionText, answer: clean }] }]
    })
    setSelectedChoice('')
    setCustomDraft('')
    setCurrentIdx(0)
  }

  const handleNextQuestion = () => {
    if (!activeQuestion) return
    const val = activeQuestion.kind === 'choice'
      ? (selectedChoice === '__custom__' ? customDraft : selectedChoice)
      : customDraft
    if (!val.trim()) {
      handleSkipQuestion()
      return
    }
    commitAnswer(activeQuestion.id, activeQuestion.question, val)
  }

  const handleSkipQuestion = () => {
    if (!activeQuestion) return
    setSkippedIds((curr) => (curr.includes(activeQuestion.id) ? curr : [...curr, activeQuestion.id]))
    setSelectedChoice('')
    setCustomDraft('')
    setCurrentIdx(0)
  }

  const handleChatSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!chatInput.trim()) return
    const text = chatInput.trim()
    setPromptHistory((curr) => [...curr, text])
    const detected = prefillFromPrompt(text)
    if (Object.keys(detected).length > 0) {
      setAnswers((curr) => ({ ...curr, ...detected }))
    } else if (activeQuestion) {
      commitAnswer(activeQuestion.id, activeQuestion.question, text)
    }
    setChatInput('')
  }

  const buildBriefMarkdown = () => {
    const lines = [
      `# ${briefTitle}`,
      '',
      `## Escopo`,
      `${promptHistory[0]}`,
      '',
      `## Entregáveis`,
      `- ${template.defaultDeliverable}`,
      ...template.questions
        .filter((q) => q.section === 'open' && answers[q.id])
        .map((q) => `- ${q.summaryPrefix}: ${answers[q.id]}`),
      '',
      `## Entrega técnica`,
      answers.exports || 'A confirmar',
      '',
      `## Referências`,
      answers.references || 'Seguir Brand Kit oficial',
      '',
      `## Objetivo e estratégia`,
      template.defaultObjective,
      '',
      `## Direção criativa`,
      `${template.defaultCreativeDirection}${answers.layout ? ` Layout: ${answers.layout}` : ''}`,
      '',
      `## Direção de copy`,
      answers.copy || 'Sem copy definida no momento',
    ]
    return lines.join('\n')
  }

  const estimatedCredits = FAMILY_CREDITS[familyId] ?? 4

  const handleSubmitBrief = async (asDraft = false) => {
    if (asDraft) {
      setShowSubmitModal(false)
      setLastSavedLabel('Rascunho salvo')
      notify('Rascunho salvo na sua Inbox.')
      return
    }
    setSubmittingProject(true)
    setSubmitError(null)
    try {
      const deadlineNote = deadlineMode === 'specific' && specificDate
        ? `Prazo solicitado: ${specificDate}`
        : 'Prazo: O mais rápido possível'
      // Usa o markdown limpo estruturado (evita copiar badges numéricos e chips de GAP do DOM)
      const cleanBriefText = buildBriefMarkdown()
      const created = await addProject({
        name: briefTitle,
        service: template.serviceName,
        description: `${promptHistory[0]} · ${deadlineNote}`,
        overview: `${cleanBriefText}\n\n${deadlineNote}`,
        objective: template.defaultObjective,
        audience: `Público-alvo de ${brandLabel}`,
        tone: 'Alinhado ao Brand Kit',
        creditsEstimated: estimatedCredits,
      } as Parameters<typeof addProject>[0])
      setShowSubmitModal(false)
      if (created?.id) setSubmittedProjectId(created.id)
      notify('Briefing enviado e projeto criado com sucesso!')
      if (created?.id) {
        if (onProjectCreated) {
          onProjectCreated(created.id)
        } else {
          navigate(`/projetos/${created.id}`)
        }
      } else {
        navigate('/projetos')
      }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Não foi possível criar o projeto agora. Tente novamente.'
      setSubmitError(msg)
      notify(msg)
    } finally {
      setSubmittingProject(false)
    }
  }

  const userInitials = currentUser?.avatarInitials || (currentUser?.name || 'VC').slice(0, 2).toUpperCase()
  const userName = currentUser?.name || 'Você'

  return (
    <div className={`brief-ai-shell${showDraftPane ? '' : ' is-single'}${embedded ? ' is-embedded' : ''}${isFullscreen ? ' is-fullscreen' : ''}`}>
      {/* LEFT PANE: CONVERSATION + STEP QUESTIONS */}
      {!isFullscreen && (
        <section className="brief-ai-chat">
          <header className="brief-ai-topbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {leadingControls}
              {!embedded && (
                <button type="button" className="ui-icon" aria-label="Voltar" onClick={() => navigate(-1)}>
                  <ChevronLeft size={16} />
                </button>
              )}
              <strong>{briefTitle}</strong>
            </div>
            {!showDraftPane && (
              <div className="ui-tools">
                <button type="button" className="ui-button compact" onClick={() => setShowDraftPane(true)}>
                  Abrir rascunho
                </button>
              </div>
            )}
          </header>

        <div className="brief-ai-scroll">
          <div className="brief-ai-thread">
            <div className="brief-ai-user-bubble">{promptHistory[0]}</div>

            <div className="brief-ai-status-line">
              <CheckCircle2 size={15} strokeWidth={1.8} />
              <strong>Abordagem pronta</strong>
            </div>

            <p className="brief-ai-prose">
              Estou montando o briefing de <strong>{template.label}</strong> para <strong>{brandLabel}</strong>. O Brand Brain já trouxe o contexto da marca e o rascunho está aberto ao lado para revisão ao vivo.
            </p>

            <div className="brief-ai-status-line">
              <CheckCircle2 size={15} strokeWidth={1.8} />
              <strong>Briefing iniciado</strong>
              <ChevronRight size={14} />
            </div>

            <button
              type="button"
              className="brief-ai-doc-pill"
              onClick={() => (submittedProjectId ? navigate(`/projetos/${submittedProjectId}`) : setShowDraftPane(true))}
            >
              <span className="brief-ai-doc-icon"><FileText size={16} /></span>
              <span>
                <strong>
                  {briefTitle}{' '}
                  <span className={`ui-badge${submittedProjectId ? ' ui-badge--green' : ''}`}>
                    {submittedProjectId ? 'Enviado' : 'Rascunho'}
                  </span>
                </strong>
                <small>
                  {submittedProjectId
                    ? 'PROJETO CRIADO · Clique para abrir o projeto'
                    : `BRIEFING · ${openGapsCount === 0 ? 'Completo' : `${openGapsCount} gap(s) em aberto`}`}
                </small>
              </span>
              <ChevronRight size={15} style={{ marginLeft: 'auto', color: 'var(--muted)' }} />
            </button>

            <p className="brief-ai-prose" style={{ color: 'var(--muted)', fontSize: 13 }}>
              {openGapsCount > 0
                ? 'O briefing vai sendo preenchido automaticamente enquanto coletamos os detalhes abaixo.'
                : 'Todos os pontos essenciais foram coletados! Revise o rascunho ao lado e clique em "Enviar briefing do projeto".'}
            </p>

            {submittedRounds.map((round) => (
              <div key={round.id} className="brief-ai-round-wrap">
                <div className="brief-ai-answers-bubble">
                  {round.pairs.map((pair, idx) => (
                    <div key={idx} className="brief-ai-answer-pair">
                      <small>{pair.question}</small>
                      <strong>{pair.answer}</strong>
                    </div>
                  ))}
                </div>
                <div className="brief-ai-status-line" style={{ marginTop: 10 }}>
                  <CheckCircle2 size={14} strokeWidth={1.8} />
                  <span>Respostas aplicadas no briefing</span>
                </div>
              </div>
            ))}

            {activeQuestion && (
              <div className="brief-ai-qcard">
                <div className="brief-ai-qcard__head">
                  <span>Perguntas sobre seu briefing</span>
                  <span className="brief-ai-qcard__pager">
                    <button
                      type="button"
                      className="ui-icon"
                      disabled={safeIdx === 0}
                      onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                      aria-label="Pergunta anterior"
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <span>{safeIdx + 1} de {roundQuestions.length}</span>
                    <button
                      type="button"
                      className="ui-icon"
                      disabled={safeIdx >= roundQuestions.length - 1}
                      onClick={() => setCurrentIdx((i) => Math.min(roundQuestions.length - 1, i + 1))}
                      aria-label="Próxima pergunta"
                    >
                      <ChevronRight size={14} />
                    </button>
                  </span>
                </div>

                <h3>{activeQuestion.question}</h3>

                {activeQuestion.kind === 'choice' && activeQuestion.options ? (
                  <div className="brief-ai-options">
                    {activeQuestion.options.map((opt, idx) => (
                      <button
                        key={opt}
                        type="button"
                        className={`brief-ai-opt${selectedChoice === opt ? ' is-selected' : ''}`}
                        onClick={() => {
                          setSelectedChoice(opt)
                          setCustomDraft('')
                        }}
                      >
                        <span className="brief-ai-opt__key">{LETTERS[idx]}</span>
                        <span>{opt}</span>
                      </button>
                    ))}
                    <div
                      className={`brief-ai-opt brief-ai-opt--input${selectedChoice === '__custom__' ? ' is-selected' : ''}`}
                      onClick={() => setSelectedChoice('__custom__')}
                    >
                      <span className="brief-ai-opt__key">{LETTERS[activeQuestion.options.length] || 'D'}</span>
                      <input
                        value={customDraft}
                        onFocus={() => setSelectedChoice('__custom__')}
                        onChange={(e) => {
                          setSelectedChoice('__custom__')
                          setCustomDraft(e.target.value)
                        }}
                        placeholder="Digite sua resposta"
                      />
                    </div>
                  </div>
                ) : (
                  <textarea
                    className="brief-ai-textarea"
                    rows={3}
                    value={customDraft}
                    onChange={(e) => setCustomDraft(e.target.value)}
                    placeholder={activeQuestion.placeholder || 'Digite sua resposta'}
                  />
                )}

                <div className="brief-ai-qcard__foot">
                  <button type="button" className="brief-ai-skip" onClick={handleSkipQuestion}>
                    Pular
                  </button>
                  <button type="button" className="ui-button primary" onClick={handleNextQuestion}>
                    {safeIdx === roundQuestions.length - 1 ? 'Continuar' : 'Próxima'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <form className="brief-ai-composer-wrap" onSubmit={handleChatSubmit}>
          <div className="brief-ai-composer">
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Digite um ajuste ou detalhe extra para o briefing..."
            />
            <button type="submit" className="brief-ai-send" disabled={!chatInput.trim()} aria-label="Enviar">
              <ArrowUp size={15} />
            </button>
          </div>
          <small>A IA preenche os gaps automaticamente. Revise o rascunho antes de enviar.</small>
        </form>
      </section>
      )}

      {/* RIGHT PANE: EDITABLE BRIEF DRAFT WITH RED GAP TAGS */}
      {showDraftPane && (
        <aside className="brief-ai-draft" aria-label="Rascunho do briefing">
          <header className="brief-ai-draft__head">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <Sparkles size={15} strokeWidth={1.8} />
              <strong style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{briefTitle}</strong>
              <span className="ui-badge">Rascunho</span>
              <small style={{ color: 'var(--muted)', fontSize: 12, whiteSpace: 'nowrap' }}>{lastSavedLabel}</small>
            </div>
            <div className="ui-tools" style={{ gap: 6 }}>
              <span
                className="brief-ai-presence-avatar"
                title={`${userName} (online)`}
                aria-label={`${userName} (online)`}
              >
                {userInitials}
              </span>
              <button
                type="button"
                className="ui-icon"
                aria-label={isFullscreen ? 'Sair da tela cheia' : 'Abrir em tela cheia'}
                title={isFullscreen ? 'Sair da tela cheia' : 'Abrir em tela cheia'}
                onClick={() => setIsFullscreen((f) => !f)}
              >
                {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
              </button>
              <button
                type="button"
                className="ui-icon"
                aria-label="Fechar painel"
                onClick={() => {
                  setIsFullscreen(false)
                  setShowDraftPane(false)
                }}
              >
                <X size={16} />
              </button>
            </div>
          </header>

          <div className="brief-ai-toolbar">
            <div className="brief-ai-toolbar__icons">
              <button type="button" className="brief-ai-toolbtn" title="Desfazer" onClick={() => execFormat('undo')}><RotateCcw size={14} /></button>
              <button type="button" className="brief-ai-toolbtn" title="Negrito" onClick={() => execFormat('bold')}><Bold size={14} /></button>
              <button type="button" className="brief-ai-toolbtn" title="Itálico" onClick={() => execFormat('italic')}><Italic size={14} /></button>
              <button type="button" className="brief-ai-toolbtn" title="Sublinhado" onClick={() => execFormat('underline')}><Underline size={14} /></button>
              <button type="button" className="brief-ai-toolbtn" title="Lista" onClick={() => execFormat('insertUnorderedList')}><List size={14} /></button>
              <button type="button" className="brief-ai-toolbtn" title="Lista numerada" onClick={() => execFormat('insertOrderedList')}><ListOrdered size={14} /></button>
              <button type="button" className="brief-ai-toolbtn" title="Inserir link" onClick={() => notify('Selecione o texto ou cole o link diretamente no documento.')}><Link2 size={14} /></button>
              <button type="button" className="brief-ai-toolbtn" title="Anexar referência" onClick={() => notify('Cole links de referência diretamente na seção Ativos de referência.')}><Paperclip size={14} /></button>
            </div>
            {openGapsCount > 0 ? (
              <span className="brief-ai-gap-counter">
                <b>{openGapsCount}</b> Gaps
              </span>
            ) : (
              <span className="ui-badge ui-badge--green">✓ Sem gaps</span>
            )}
          </div>

          <div
            ref={editorRef}
            className="brief-ai-draft__body"
            contentEditable
            suppressContentEditableWarning
            spellCheck
            onInput={() => setLastSavedLabel('Editado agora')}
          >
            <h1>{template.label}</h1>

            <section>
              <h2>Escopo</h2>
              <p>
                {promptHistory[0]} <span className="brief-ai-cite">1</span>{' '}
                {projects.length > 0
                  ? `Com base nos ${projects.length} projeto(s) anteriores de ${brandLabel}, trata-se de uma nova criação.`
                  : `Nova criação alinhada às diretrizes de ${brandLabel}.`}{' '}
                <span className="brief-ai-cite">2</span>
              </p>
            </section>

            <section>
              <h2>Entregáveis</h2>
              <ul>
                <li>{template.defaultDeliverable}. <span className="brief-ai-cite">3</span></li>
              </ul>

              <h3 className="brief-ai-sub">Itens em aberto:</h3>
              <div className="brief-ai-gaps-stack">
                {template.questions
                  .filter((q) => q.section === 'open')
                  .map((q) =>
                    answers[q.id] ? (
                      <p key={q.id} className="brief-ai-filled">
                        <strong>{q.summaryPrefix}:</strong> {answers[q.id]}
                      </p>
                    ) : (
                      <div key={q.id} className="brief-ai-gap-tag">{q.gapLabel}</div>
                    )
                  )}
              </div>
            </section>

            <section>
              <h2>Entrega técnica</h2>
              {template.questions
                .filter((q) => q.section === 'technical')
                .map((q) =>
                  answers[q.id] ? (
                    <p key={q.id} className="brief-ai-filled">{answers[q.id]}</p>
                  ) : (
                    <div key={q.id} className="brief-ai-gap-tag">{q.gapLabel}</div>
                  )
                )}
            </section>

            <section>
              <h2>Ativos de referência</h2>
              {template.questions
                .filter((q) => q.section === 'reference')
                .map((q) =>
                  answers[q.id] ? (
                    <p key={q.id} className="brief-ai-filled">{answers[q.id]}</p>
                  ) : (
                    <div key={q.id} className="brief-ai-gap-tag">{q.gapLabel}</div>
                  )
                )}
            </section>

            <section>
              <h2>Briefing</h2>
              <h3 className="brief-ai-sub">Objetivo e estratégia</h3>
              <p>
                {template.defaultObjective} <span className="brief-ai-cite">4</span>
              </p>

              <h3 className="brief-ai-sub">Direção criativa</h3>
              <p>
                {template.defaultCreativeDirection} <span className="brief-ai-cite">5</span>
              </p>
              {template.questions
                .filter((q) => q.section === 'layout')
                .map((q) =>
                  answers[q.id] ? (
                    <p key={q.id} className="brief-ai-filled"><strong>Direção de layout:</strong> {answers[q.id]}</p>
                  ) : (
                    <div key={q.id} className="brief-ai-gap-tag">{q.gapLabel}</div>
                  )
                )}

              <h3 className="brief-ai-sub">Direção de copy</h3>
              {template.questions
                .filter((q) => q.section === 'copy')
                .map((q) =>
                  answers[q.id] ? (
                    <p key={q.id} className="brief-ai-filled">{answers[q.id]}</p>
                  ) : (
                    <div key={q.id} className="brief-ai-gap-tag">{q.gapLabel}</div>
                  )
                )}
            </section>
          </div>

          <footer className="brief-ai-draft__foot">
            <button
              type="button"
              className="ui-icon"
              aria-label="Copiar briefing"
              onClick={() => {
                void navigator.clipboard?.writeText(buildBriefMarkdown())
                notify('Rascunho do briefing copiado.')
              }}
            >
              <Copy size={15} />
            </button>
            <button
              type="button"
              className="ui-icon"
              aria-label="Baixar briefing"
              onClick={() => {
                const blob = new Blob([buildBriefMarkdown()], { type: 'text/markdown;charset=utf-8' })
                const a = document.createElement('a')
                a.href = URL.createObjectURL(blob)
                a.download = 'briefing-allyo.md'
                a.click()
                URL.revokeObjectURL(a.href)
              }}
            >
              <Download size={15} />
            </button>
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="ui-button"
                onClick={() => {
                  void navigator.clipboard?.writeText(window.location.href)
                  notify('Link do briefing copiado.')
                }}
              >
                <Share2 size={14} /> Compartilhar
              </button>
              <button
                type="button"
                className="ui-button primary"
                disabled={submittingProject}
                onClick={() => setShowSubmitModal(true)}
              >
                {submittingProject ? 'Enviando...' : 'Enviar briefing do projeto'}
              </button>
            </div>
          </footer>
        </aside>
      )}

      {showSubmitModal && createPortal(
        <div
          className="brief-submit-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="brief-submit-title"
          onMouseDown={(e) => { if (e.target === e.currentTarget) setShowSubmitModal(false) }}
        >
          <div className="brief-submit-modal">
            <header className="brief-submit-modal__head">
              <h2 id="brief-submit-title">Enviar briefing</h2>
              <button type="button" className="ui-icon" aria-label="Fechar" onClick={() => setShowSubmitModal(false)}>
                <X size={18} />
              </button>
            </header>

            <div className="brief-submit-section">
              <label className="brief-submit-label">Prazo *</label>
              <p className="brief-submit-sub">Quando você espera receber todos os ativos prontos para uso?</p>

              <div className="brief-submit-toggle" role="group" aria-label="Tipo de prazo">
                <button
                  type="button"
                  className={deadlineMode === 'asap' ? 'is-active' : ''}
                  onClick={() => setDeadlineMode('asap')}
                >
                  O mais rápido possível
                </button>
                <button
                  type="button"
                  className={deadlineMode === 'specific' ? 'is-active' : ''}
                  onClick={() => setDeadlineMode('specific')}
                >
                  Data específica
                </button>
              </div>

              {deadlineMode === 'specific' ? (
                <div className="acc-field" style={{ marginTop: 12 }}>
                  <input
                    type="date"
                    value={specificDate}
                    onChange={(e) => setSpecificDate(e.target.value)}
                  />
                </div>
              ) : (
                <div className="brief-submit-info">
                  <Info size={16} />
                  <span>Avisaremos assim que a entrega estiver pronta.</span>
                </div>
              )}
            </div>

            <div className="brief-submit-summary">
              <div className="brief-submit-row">
                <div>
                  <strong>{template.label} × 1</strong>
                  <small>
                    {[answers.channel, answers.dimensions].filter(Boolean).join(' · ') || template.defaultDeliverable}
                  </small>
                </div>
                <strong style={{ fontSize: 15 }}>{estimatedCredits} cr</strong>
              </div>
              <div className="brief-submit-divider" />
              <div className="brief-submit-row">
                <div>
                  <strong style={{ fontSize: 16 }}>Créditos estimados</strong>
                  <small>Valor fixo do seu plano, com duas rodadas de revisão inclusas.</small>
                </div>
                <strong style={{ fontSize: 22 }}>{estimatedCredits} cr</strong>
              </div>
            </div>

            {submitError && (
              <div style={{ margin: '12px 0 0', padding: '10px 12px', borderRadius: 8, background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', fontSize: 13 }}>
                {submitError}
              </div>
            )}

            <footer className="brief-submit-modal__foot">
              <button type="button" className="brief-ai-skip" onClick={() => setShowSubmitModal(false)}>
                Cancelar
              </button>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" className="ui-button" onClick={() => void handleSubmitBrief(true)}>
                  Salvar como rascunho
                </button>
                <button
                  type="button"
                  className="ui-button primary"
                  disabled={submittingProject}
                  onClick={() => void handleSubmitBrief(false)}
                >
                  {submittingProject ? 'Enviando...' : 'Enviar briefing'}
                </button>
              </div>
            </footer>
          </div>
        </div>,
        document.body
      )}
    </div>
  )
}

export function BriefAssistantPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  useEffect(() => {
    const prompt = searchParams.get('prompt')?.trim() || 'Crie um briefing para um pacote de 6 posts sociais.'
    const familia = searchParams.get('familia')
    const qs = new URLSearchParams({ briefPrompt: prompt })
    if (familia) qs.set('familia', familia)
    navigate(`/inbox?${qs.toString()}`, { replace: true })
  }, [navigate, searchParams])

  return null
}

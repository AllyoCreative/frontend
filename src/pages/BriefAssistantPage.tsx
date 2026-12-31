import { createPortal } from 'react-dom'
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { projectPath } from '../utils/projectSlug'
import {
  ArrowUp,
  Bold,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  FileText,
  Info,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Maximize2,
  Minimize2,
  Paperclip,
  RotateCcw,
  Share2,
  Sparkles,
  Square,
  Underline,
  Waves,
  X,
} from 'lucide-react'
import { useApp } from '../AppContext'
import {
  api,
  type BriefAssistantMessage,
  type BriefAssistantResponse,
  type BriefDocumentState,
  type BriefQuestionItem,
  type MatchedCatalogRule,
} from '../services/api'

const LETTERS = ['A', 'B', 'C', 'D']

const TIME_SLOTS = ['09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00', '18:00']
const WEEKDAYS_PT = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const MONTHS_PT = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]

function toIsoDate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function formatPtDateLabel(iso: string): string {
  if (!iso) return 'Selecionar data'
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  const shortMonth = MONTHS_PT[m - 1]?.slice(0, 3).toLowerCase() || ''
  return `${String(d).padStart(2, '0')} ${shortMonth} ${y}`
}

function isBusinessDay(date: Date): boolean {
  const day = date.getDay()
  return day !== 0 && day !== 6
}

function nextBusinessMorning(date: Date): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + 1)
  next.setHours(9, 0, 0, 0)
  while (!isBusinessDay(next)) {
    next.setDate(next.getDate() + 1)
  }
  return next
}

function normalizeBusinessStart(from: Date): Date {
  const d = new Date(from)
  if (!isBusinessDay(d)) return nextBusinessMorning(d)
  const h = d.getHours() + d.getMinutes() / 60
  if (h < 9) {
    d.setHours(9, 0, 0, 0)
    return d
  }
  if (h >= 16) return nextBusinessMorning(d)
  return d
}

function addBusinessHours(from: Date, hours: number): Date {
  let cursor = normalizeBusinessStart(from)
  let remainingMinutes = Math.max(0, Math.round(hours * 60))
  while (remainingMinutes > 0) {
    const endOfDay = new Date(cursor)
    endOfDay.setHours(18, 0, 0, 0)
    const availMinutes = Math.max(0, Math.round((endOfDay.getTime() - cursor.getTime()) / 60_000))
    if (remainingMinutes <= availMinutes) {
      cursor = new Date(cursor.getTime() + remainingMinutes * 60_000)
      remainingMinutes = 0
    } else {
      remainingMinutes -= availMinutes
      cursor = nextBusinessMorning(cursor)
    }
  }
  return cursor
}

function businessHoursBetween(from: Date, target: Date): number {
  let cursor = normalizeBusinessStart(from)
  if (target.getTime() <= cursor.getTime()) return 0
  let totalMinutes = 0
  let guard = 0
  while (cursor.getTime() < target.getTime() && guard < 180) {
    guard += 1
    const endOfDay = new Date(cursor)
    endOfDay.setHours(18, 0, 0, 0)
    const limit = target.getTime() < endOfDay.getTime() ? target : endOfDay
    if (limit.getTime() > cursor.getTime()) {
      totalMinutes += Math.round((limit.getTime() - cursor.getTime()) / 60_000)
    }
    if (target.getTime() <= endOfDay.getTime()) break
    cursor = nextBusinessMorning(cursor)
  }
  return totalMinutes / 60
}

function formatPtDateTime(d: Date): string {
  const shortMonth = MONTHS_PT[d.getMonth()]?.slice(0, 3).toLowerCase() || ''
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${String(d.getDate()).padStart(2, '0')} ${shortMonth}, ${hh}:${mm}`
}

function buildCalendarCells(year: number, month: number) {
  const firstDay = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const cells: Array<{ date: Date; iso: string; inMonth: boolean }> = []
  for (let i = firstDay - 1; i >= 0; i -= 1) {
    const d = new Date(year, month, -i)
    cells.push({ date: d, iso: toIsoDate(d), inMonth: false })
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const d = new Date(year, month, day)
    cells.push({ date: d, iso: toIsoDate(d), inMonth: true })
  }
  while (cells.length % 7 !== 0) {
    const nextDay = cells.length - firstDay - daysInMonth + 1
    const d = new Date(year, month + 1, nextDay)
    cells.push({ date: d, iso: toIsoDate(d), inMonth: false })
  }
  return cells
}

interface SavedBriefSession {
  messages: BriefAssistantMessage[]
  brief: BriefDocumentState | null
  questions: BriefQuestionItem[]
  matchedProduct: MatchedCatalogRule | null
  selectedBrandName: string | null
  estimatedCredits: number
  submittedProjectId: string | null
}

export function BriefAssistantView({
  threadKey = 'default',
  initialPrompt,
  initialServiceName,
  embedded = false,
  defaultDraftOpen = true,
  leadingControls,
  onDraftOpenChange,
  onProjectCreated,
}: {
  threadKey?: string
  initialPrompt: string
  initialFamily?: string | null
  initialServiceName?: string | null
  embedded?: boolean
  defaultDraftOpen?: boolean
  leadingControls?: ReactNode
  onDraftOpenChange?: (open: boolean) => void
  onProjectCreated?: (projectId: string) => void
}) {
  const navigate = useNavigate()
  const { workspace, currentUser, brands, addProject, notify } = useApp()

  const storageKey = `allyo-brief-ai-v2:${threadKey}`
  const savedSession = useMemo<SavedBriefSession | null>(() => {
    try {
      const raw = window.localStorage.getItem(storageKey)
      return raw ? (JSON.parse(raw) as SavedBriefSession) : null
    } catch {
      return null
    }
  }, [storageKey])

  const [messages, setMessages] = useState<BriefAssistantMessage[]>(() =>
    savedSession?.messages?.length ? savedSession.messages : [{ role: 'user', text: initialPrompt }],
  )
  const [brief, setBrief] = useState<BriefDocumentState | null>(() => savedSession?.brief ?? null)
  const [questions, setQuestions] = useState<BriefQuestionItem[]>(() => savedSession?.questions ?? [])
  const [matchedProduct, setMatchedProduct] = useState<MatchedCatalogRule | null>(() => savedSession?.matchedProduct ?? null)
  const [selectedBrandName, setSelectedBrandName] = useState<string | null>(() => savedSession?.selectedBrandName ?? null)
  const [estimatedCredits, setEstimatedCredits] = useState<number>(() => savedSession?.estimatedCredits ?? 4)
  const [estimatedSlaHours, setEstimatedSlaHours] = useState<number | null>(null)
  const [submittedProjectId, setSubmittedProjectId] = useState<string | null>(() => savedSession?.submittedProjectId ?? null)

  const [aiThinking, setAiThinking] = useState(false)
  const [thinkingPhase, setThinkingPhase] = useState<{ title: string; subtitle: string }>({
    title: 'Analisando solicitação',
    subtitle: 'Lendo seu pedido e consultando o Brand Brain e o catálogo Allyo...',
  })
  const [draftAnswers, setDraftAnswers] = useState<Record<string, string>>({})
  const [customInputs, setCustomInputs] = useState<Record<string, string>>({})
  const [currentIdx, setCurrentIdx] = useState(0)
  const [chatInput, setChatInput] = useState('')
  const [showDraftPane, setShowDraftPane] = useState(defaultDraftOpen)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [showSubmitModal, setShowSubmitModal] = useState(false)
  const [deadlineMode, setDeadlineMode] = useState<'asap' | 'specific'>('asap')
  const [specificDate, setSpecificDate] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() + 2)
    return toIsoDate(d)
  })
  const [specificTime, setSpecificTime] = useState('18:00')
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [calView, setCalView] = useState(() => {
    const now = new Date()
    return { year: now.getFullYear(), month: now.getMonth() }
  })
  const [submittingProject, setSubmittingProject] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [lastSavedLabel, setLastSavedLabel] = useState('Salvo automaticamente')
  const editorRef = useRef<HTMLDivElement>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const qScrollRef = useRef<HTMLDivElement>(null)
  const programmaticScrollUntilRef = useRef(0)
  const bootCalledRef = useRef(false)
  const aiRunSeqRef = useRef(0)
  const phaseTimerRef = useRef<number | null>(null)

  useEffect(() => {
    try {
      const payload: SavedBriefSession = {
        messages,
        brief,
        questions,
        matchedProduct,
        selectedBrandName,
        estimatedCredits,
        submittedProjectId,
      }
      window.localStorage.setItem(storageKey, JSON.stringify(payload))
    } catch {
      // ignore quota errors
    }
  }, [storageKey, messages, brief, questions, matchedProduct, selectedBrandName, estimatedCredits, submittedProjectId])

  const onDraftOpenChangeRef = useRef(onDraftOpenChange)
  useEffect(() => {
    onDraftOpenChangeRef.current = onDraftOpenChange
  }, [onDraftOpenChange])

  useEffect(() => {
    onDraftOpenChangeRef.current?.(showDraftPane)
  }, [showDraftPane])

  useEffect(() => {
    const el = scrollContainerRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [messages.length, aiThinking, questions.length])

  const handleStopAi = useCallback(() => {
    aiRunSeqRef.current += 1
    if (phaseTimerRef.current !== null) {
      window.clearTimeout(phaseTimerRef.current)
      phaseTimerRef.current = null
    }
    setAiThinking(false)
    notify('Geração interrompida. Você pode ajustar sua instrução e enviar novamente.')
  }, [notify])

  const invokeAi = useCallback(
    async (
      nextMessages: BriefAssistantMessage[],
      currentBriefSnapshot: BriefDocumentState | null,
      phase: { title: string; subtitle: string },
    ) => {
      const runSeq = ++aiRunSeqRef.current
      if (phaseTimerRef.current !== null) {
        window.clearTimeout(phaseTimerRef.current)
      }
      setAiThinking(true)
      setThinkingPhase(phase)
      phaseTimerRef.current = window.setTimeout(() => {
        if (aiRunSeqRef.current !== runSeq) return
        setThinkingPhase({
          title: currentBriefSnapshot ? 'Atualizando seu briefing' : 'Iniciando seu briefing',
          subtitle: 'Aplicando o que já sabemos da marca e as regras do catálogo...',
        })
      }, 1400)
      try {
        const res: BriefAssistantResponse = await api.runBriefAssistant({
          messages: nextMessages,
          catalogCode: matchedProduct?.code,
          serviceName: initialServiceName || matchedProduct?.name || undefined,
          currentBrief: currentBriefSnapshot,
        })
        if (aiRunSeqRef.current !== runSeq) return
        setBrief(res.brief)
        if (!currentBriefSnapshot && res.brief) {
          setShowDraftPane(true)
        }
        setQuestions(res.questions || [])
        if (res.matchedProduct) setMatchedProduct(res.matchedProduct)
        if (res.selectedBrandName) setSelectedBrandName(res.selectedBrandName)
        if (typeof res.estimatedCredits === 'number') setEstimatedCredits(res.estimatedCredits)
        if (typeof res.estimatedSlaHours === 'number' && res.estimatedSlaHours > 0) {
          setEstimatedSlaHours(res.estimatedSlaHours)
        }
        setMessages([...nextMessages, { role: 'assistant', text: res.assistantReply }])
        setDraftAnswers({})
        setCustomInputs({})
        setCurrentIdx(0)
        if (qScrollRef.current) qScrollRef.current.scrollTop = 0
        setLastSavedLabel('Atualizado pela IA')
      } catch (err) {
        if (aiRunSeqRef.current !== runSeq) return
        notify(err instanceof Error ? err.message : 'Não foi possível consultar a IA agora.')
      } finally {
        if (phaseTimerRef.current !== null) {
          window.clearTimeout(phaseTimerRef.current)
          phaseTimerRef.current = null
        }
        if (aiRunSeqRef.current === runSeq) {
          setAiThinking(false)
        }
      }
    },
    [initialServiceName, matchedProduct?.code, matchedProduct?.name, notify],
  )

  // First turn: automatically call real Gemini Brief Assistant if not yet initialized
  useEffect(() => {
    if (bootCalledRef.current) return
    if (brief && messages.some((m) => m.role === 'assistant')) return
    bootCalledRef.current = true
    void invokeAi([{ role: 'user', text: initialPrompt }], null, {
      title: 'Analisando solicitação',
      subtitle: 'Lendo seu pedido e consultando o Brand Brain e o catálogo Allyo...',
    })
  }, [brief, initialPrompt, invokeAi, messages])

  const execFormat = (command: string) => {
    editorRef.current?.focus()
    document.execCommand(command)
    setLastSavedLabel('Editado agora')
  }

  const safeIdx = Math.min(currentIdx, Math.max(0, questions.length - 1))
  const openGapsCount = brief?.gaps?.length ?? 0

  const brandLabel = selectedBrandName || brands[0]?.name || workspace?.name || 'Sua marca'
  const briefTitle = brief?.title || (initialServiceName ? `Briefing · ${initialServiceName}` : 'Novo Briefing')

  const scrollToQuestion = (targetIdx: number) => {
    const clamped = Math.max(0, Math.min(questions.length - 1, targetIdx))
    setCurrentIdx(clamped)
    const box = qScrollRef.current
    if (!box) return
    const slide = box.children[clamped] as HTMLElement | undefined
    if (slide) {
      programmaticScrollUntilRef.current = Date.now() + 450
      const targetTop = slide.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop
      box.scrollTo({ top: targetTop, behavior: 'smooth' })
    }
  }

  const submitAllDraftAnswers = () => {
    const batch: Array<{ question: string; answer: string }> = []
    for (const q of questions) {
      const raw = draftAnswers[q.id] === '__custom__' ? customInputs[q.id] : draftAnswers[q.id]
      const clean = (raw || '').trim()
      if (clean) batch.push({ question: q.question, answer: clean })
    }
    if (batch.length === 0) {
      setQuestions([])
      return
    }
    const summaryText = batch.map((p) => `${p.question}\nResposta: ${p.answer}`).join('\n\n')
    const nextMessages: BriefAssistantMessage[] = [...messages, { role: 'user', text: summaryText }]
    setMessages(nextMessages)
    setQuestions([])
    void invokeAi(nextMessages, brief, {
      title: 'Aplicando respostas',
      subtitle: 'Atualizando o rascunho e verificando se restou algum gap...',
    })
  }

  const handleNextQuestion = () => {
    if (safeIdx < questions.length - 1) {
      scrollToQuestion(safeIdx + 1)
    } else {
      submitAllDraftAnswers()
    }
  }

  const handleSkipQuestion = () => {
    if (safeIdx < questions.length - 1) {
      scrollToQuestion(safeIdx + 1)
    } else {
      submitAllDraftAnswers()
    }
  }

  const handleChatSubmit = (event: FormEvent) => {
    event.preventDefault()
    const text = chatInput.trim()
    if (!text || aiThinking) return
    setChatInput('')
    const nextMessages: BriefAssistantMessage[] = [...messages, { role: 'user', text }]
    setMessages(nextMessages)
    void invokeAi(nextMessages, brief, {
      title: 'Analisando seu ajuste',
      subtitle: 'Incorporando suas instruções no rascunho do briefing...',
    })
  }

  const buildBriefMarkdown = () => {
    if (!brief) return initialPrompt
    const lines = [
      `# ${brief.title}`,
      '',
      `## Serviço e Regras`,
      matchedProduct
        ? `${matchedProduct.name} (${matchedProduct.category}) · ${estimatedCredits} cr · ${matchedProduct.specialistRole}`
        : `Marca: ${brandLabel}`,
      '',
      `## Escopo`,
      brief.scope,
      '',
      `## Entregáveis`,
      ...brief.deliverables.map((d) => `- ${d}`),
      ...(brief.channels ? [`- Canais: ${brief.channels}`] : []),
      ...(brief.dimensions ? [`- Dimensões/Proporções: ${brief.dimensions}`] : []),
      ...(brief.editableFormat ? [`- Arquivo editável: ${brief.editableFormat}`] : []),
      '',
      `## Entrega técnica`,
      brief.finalFormat || matchedProduct?.formatsFinal?.join(', ') || 'A confirmar',
      '',
      `## Ativos de referência`,
      brief.references || `Seguir Brand Kit oficial de ${brandLabel}`,
      '',
      `## Objetivo e estratégia`,
      brief.objective,
      '',
      `## Público-alvo`,
      brief.audience,
      '',
      `## Direção criativa`,
      brief.creativeDirection,
      '',
      `## Direção de copy`,
      brief.copyDirection || 'Sem copy definida no momento',
    ]
    return lines.join('\n')
  }

  const stackAddons = brief?.stackAddons || []
  const needsConceptVisual = Boolean(brief?.needsConceptVisual)
  const addonTotalCredits = (addon: { credits?: number; totalCredits?: number; quantity?: number }) =>
    Math.round(
      (typeof addon.totalCredits === 'number'
        ? addon.totalCredits
        : (addon.credits || 0) * Math.max(1, addon.quantity || 1)) * 100,
    ) / 100
  const addonsCreditsSum = stackAddons.reduce((sum, a) => sum + addonTotalCredits(a), 0)
  const conceptVisualCredits = needsConceptVisual ? 3 : 0
  const primaryTaskCredits = Math.max(
    0.01,
    Math.round((estimatedCredits - addonsCreditsSum - conceptVisualCredits) * 100) / 100,
  )

  const standardSlaHours = estimatedSlaHours
    ? Math.max(4, estimatedSlaHours)
    : matchedProduct
      ? Math.max(4, Math.ceil(Math.max(0.01, estimatedCredits)) * Math.max(1, matchedProduct.slaHours))
      : 24
  const standardDeliveryDate = useMemo(
    () => addBusinessHours(new Date(), standardSlaHours),
    [standardSlaHours],
  )
  const boosterCalc = useMemo(() => {
    if (deadlineMode !== 'specific' || !specificDate) {
      return {
        boosters: 0,
        boosterCredits: 0,
        effectiveSlaHours: standardSlaHours,
        isTooShort: false,
      }
    }
    const [y, m, d] = specificDate.split('-').map(Number)
    const [hh, mm] = (specificTime || '18:00').split(':').map(Number)
    if (!y || !m || !d) {
      return { boosters: 0, boosterCredits: 0, effectiveSlaHours: standardSlaHours, isTooShort: false }
    }
    const target = new Date(y, m - 1, d, Number.isFinite(hh) ? hh : 18, Number.isFinite(mm) ? mm : 0, 0, 0)
    const availHours = businessHoursBetween(new Date(), target)
    if (availHours >= standardSlaHours) {
      return { boosters: 0, boosterCredits: 0, effectiveSlaHours: standardSlaHours, isTooShort: false }
    }
    const maxUseful = standardSlaHours > 4 ? Math.ceil((standardSlaHours - 4) / 24) : 0
    const needed = Math.ceil((standardSlaHours - Math.max(4, availHours)) / 24)
    const boosters = Math.min(Math.max(1, needed), maxUseful)
    return {
      boosters,
      boosterCredits: boosters,
      effectiveSlaHours: Math.max(4, standardSlaHours - boosters * 24),
      isTooShort: availHours < 4,
    }
  }, [deadlineMode, specificDate, specificTime, standardSlaHours])

  const totalSubmitCredits = Math.round((estimatedCredits + boosterCalc.boosterCredits) * 100) / 100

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
        ? `Prazo solicitado: ${formatPtDateLabel(specificDate)} às ${specificTime}${
            boosterCalc.boosters > 0
              ? ` · Booster (${boosterCalc.boosters}×): +${boosterCalc.boosterCredits} cr (separado dos ${estimatedCredits} cr da tarefa)`
              : ''
          }`
        : `Previsão de entrega: ${formatPtDateTime(standardDeliveryDate)}`
      const requestedDeadlineAt = deadlineMode === 'specific' && specificDate
        ? (() => {
            const [y, m, d] = specificDate.split('-').map(Number)
            const [hh, mm] = (specificTime || '18:00').split(':').map(Number)
            if (!y || !m || !d) return undefined
            return new Date(y, m - 1, d, Number.isFinite(hh) ? hh : 18, Number.isFinite(mm) ? mm : 0, 0, 0).toISOString()
          })()
        : undefined
      const cleanOverview = [
        brief?.scope || initialPrompt,
        brief?.copyDirection ? `Direção de copy: ${brief.copyDirection}` : '',
        brief?.references ? `Referências: ${brief.references}` : '',
        deadlineNote,
      ].filter(Boolean).join('\n\n')
      const resolvedQty = Math.max(1, brief?.quantity || matchedProduct?.includedQuantity || 1)
      const selectedFinalFormats = brief?.finalFormat
        ? brief.finalFormat
            .split(/[,;/+]|(?:\s+e\s+)/i)
            .map((v) => v.trim())
            .filter(Boolean)
        : []
      const structuredDeliverySchema = (() => {
        const copyText = (brief?.copyDirection || '').trim()
        if (!copyText || resolvedQty <= 1) return undefined
        const lowerName = (matchedProduct?.name || briefTitle).toLowerCase()
        const isCarousel = /carrossel/.test(lowerName)
        const isSlides = /slide|apresenta|ebook|e-book|cat[aá]logo/.test(lowerName)
        const isLanding = /landing|site|p[aá]gina/.test(lowerName)
        const itemLabel = isCarousel ? 'Card' : isSlides ? 'Slide' : isLanding ? 'Seção' : 'Peça'
        const structure = isCarousel ? 'cards' : isSlides ? 'slides' : isLanding ? 'sections' : 'items'
        const taskType = isCarousel ? 'carousel' : isSlides ? 'presentation' : isLanding ? 'landing_page' : 'social'

        // Extrai blocos completos entre cada "Card N / Slide N / Seção N / Peça N / Cena N" e o próximo
        const headerRegex = /(?:^|[\s.;,\n])(?:Card|Slide|Se[çc][ãa]o|Pe[çc]a|Cena)\s*(\d+)\s*(?:\(([^)]+)\))?\s*[:–—-]?\s*/gi
        const matches: Array<{ pos: number; labelInParens: string; contentStart: number; matchStart: number }> = []
        let m: RegExpExecArray | null
        while ((m = headerRegex.exec(copyText)) !== null) {
          const pos = Number(m[1])
          if (pos >= 1 && pos <= 50) {
            matches.push({
              pos,
              labelInParens: (m[2] || '').trim(),
              contentStart: m.index + m[0].length,
              matchStart: m.index,
            })
          }
        }
        if (matches.length === 0) return undefined

        const parsedByPos = new Map<number, { title: string; copy: string }>()
        for (let i = 0; i < matches.length; i += 1) {
          const curr = matches[i]
          const next = matches[i + 1]
          const rawBody = copyText.slice(curr.contentStart, next ? next.matchStart : copyText.length).trim()
          const cleanBody = rawBody.replace(/^[:–—-\s]+/, '').replace(/[;,\s]+$/, '').trim()
          let title = curr.labelInParens || `${itemLabel} ${curr.pos}`
          let body = cleanBody
          // Caso venha "Card 1 (Gancho: texto)" sem texto fora dos parênteses
          if (!body && curr.labelInParens.includes(':')) {
            const cIdx = curr.labelInParens.indexOf(':')
            title = curr.labelInParens.slice(0, cIdx).trim() || `${itemLabel} ${curr.pos}`
            body = curr.labelInParens.slice(cIdx + 1).trim()
          }
          parsedByPos.set(curr.pos, { title, copy: body || title })
        }

        const items = Array.from({ length: Math.min(resolvedQty, 30) }, (_, idx) => {
          const pos = idx + 1
          const parsed = parsedByPos.get(pos)
          return {
            id: `${structure}-${pos}`,
            position: pos,
            label: `${itemLabel} ${pos}`,
            title: parsed?.title || `${itemLabel} ${pos}`,
            copy: parsed?.copy || 'Conforme direção de copy do briefing',
            instructions: '',
            cta: '',
          }
        })
        return { version: 1, taskType, structure, itemLabel, items }
      })()

      const addonsRecord: Record<string, number> = {}
      for (const addon of stackAddons) {
        const key = addon.catalogCode || addon.code
        if (key) {
          addonsRecord[key] = Math.max(1, Math.round(addon.quantity || 1))
        }
      }

      const created = await addProject({
        name: briefTitle,
        service: matchedProduct?.name || initialServiceName || 'Projeto Criativo',
        catalogCode: matchedProduct?.code,
        catalogScope: matchedProduct
          ? {
              quantity: resolvedQty,
              taskRepeats: 1,
              resizeCount: 0,
              variationCount: 0,
              characterCount: 0,
              addons: addonsRecord,
              boosters: boosterCalc.boosters,
            }
          : undefined,
        creativePath: needsConceptVisual ? 'new-concept' : undefined,
        deliverables: brief?.deliverables || [],
        selectedFormats: selectedFinalFormats.length > 0 ? selectedFinalFormats : undefined,
        editableFormat: brief?.editableFormat || undefined,
        channels: brief?.channels || undefined,
        dimensions: brief?.dimensions || undefined,
        requestedDeadlineAt,
        deliverySchema: structuredDeliverySchema,
        creativeDirection: brief?.creativeDirection ? [brief.creativeDirection] : [],
        description: `${brief?.scope || initialPrompt} · ${deadlineNote}`,
        overview: cleanOverview,
        objective: brief?.objective || 'Gerar impacto visual alinhado ao Brand Kit.',
        audience: brief?.audience || `Público-alvo de ${brandLabel}`,
        tone: `Alinhado ao Brand Kit ${brandLabel}`,
        creditsEstimated: totalSubmitCredits,
      } as Parameters<typeof addProject>[0])
      setShowSubmitModal(false)
      if (created?.id) setSubmittedProjectId(created.id)
      notify('Briefing enviado e projeto criado com tarefas reais!')
      if (created?.id) {
        if (onProjectCreated) {
          onProjectCreated(created.id)
        } else {
          navigate(projectPath(created.id))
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

  const gapsBySection = (section: string) => (brief?.gaps || []).filter((g) => g.section === section)

  return (
    <div className={`brief-ai-shell${showDraftPane ? '' : ' is-single'}${embedded ? ' is-embedded' : ''}${isFullscreen ? ' is-fullscreen' : ''}`}>
      {/* LEFT PANE: REAL AI CONVERSATION + DYNAMIC STEP QUESTIONS */}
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

          <div className="brief-ai-scroll" ref={scrollContainerRef}>
            <div className="brief-ai-thread">
              {messages.map((msg, idx) =>
                msg.role === 'user' ? (
                  <div key={`msg-${idx}`} className="brief-ai-user-bubble" style={{ whiteSpace: 'pre-line' }}>
                    {msg.text}
                  </div>
                ) : (
                  <div key={`msg-${idx}`} className="brief-ai-round-wrap">
                    <div className="brief-ai-status-line">
                      <CheckCircle2 size={15} strokeWidth={1.8} />
                      <strong>{idx === 1 ? 'Abordagem pronta' : 'Briefing atualizado pela IA'}</strong>
                    </div>
                    <p className="brief-ai-prose" style={{ whiteSpace: 'pre-line' }}>{msg.text}</p>
                    {idx === 1 && brief && (
                      <button
                        type="button"
                        className="brief-ai-doc-pill"
                        onClick={() => (submittedProjectId ? navigate(projectPath(submittedProjectId)) : setShowDraftPane(true))}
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
                              : `${matchedProduct ? `${matchedProduct.name} · ${estimatedCredits} cr · ` : ''}${
                                  openGapsCount === 0 ? 'Completo' : `${openGapsCount} gap(s) em aberto`
                                }`}
                          </small>
                        </span>
                        <ChevronRight size={15} style={{ marginLeft: 'auto', color: 'var(--muted)' }} />
                      </button>
                    )}
                  </div>
                ),
              )}

              {aiThinking && (
                <div className="brief-ai-thinking" aria-live="polite">
                  <div className="brief-ai-thinking__row">
                    <Waves size={16} className="brief-ai-thinking__wave" />
                    <span className="brief-ai-shimmer">{thinkingPhase.title}</span>
                  </div>
                  <p className="brief-ai-thinking__sub">{thinkingPhase.subtitle}</p>
                </div>
              )}

              {!aiThinking && questions.length > 0 && !submittedProjectId && (
                <div className="brief-ai-qcard">
                  <div className="brief-ai-qcard__head">
                    <span>Perguntas sobre seu briefing</span>
                    <span className="brief-ai-qcard__pager">
                      <button
                        type="button"
                        className="ui-icon"
                        disabled={safeIdx === 0}
                        onClick={() => scrollToQuestion(safeIdx - 1)}
                        aria-label="Pergunta anterior"
                      >
                        <ChevronLeft size={14} />
                      </button>
                      <span>{safeIdx + 1} de {questions.length}</span>
                      <button
                        type="button"
                        className="ui-icon"
                        disabled={safeIdx >= questions.length - 1}
                        onClick={() => scrollToQuestion(safeIdx + 1)}
                        aria-label="Próxima pergunta"
                      >
                        <ChevronRight size={14} />
                      </button>
                    </span>
                  </div>

                  <div
                    className="brief-ai-qcard__scroll"
                    ref={qScrollRef}
                    onScroll={(e) => {
                      if (Date.now() < programmaticScrollUntilRef.current) return
                      const el = e.currentTarget
                      const scrollTop = el.scrollTop
                      let bestIdx = 0
                      let bestDist = Infinity
                      for (let i = 0; i < el.children.length; i += 1) {
                        const child = el.children[i] as HTMLElement
                        const childTop = child.getBoundingClientRect().top - el.getBoundingClientRect().top + scrollTop
                        const dist = Math.abs(childTop - scrollTop)
                        if (dist < bestDist) {
                          bestDist = dist
                          bestIdx = i
                        }
                      }
                      if (bestIdx !== currentIdx && bestIdx >= 0 && bestIdx < questions.length) {
                        setCurrentIdx(bestIdx)
                      }
                    }}
                  >
                    {questions.map((q) => {
                      const chosen = draftAnswers[q.id] || ''
                      const customVal = customInputs[q.id] || ''
                      return (
                        <div key={q.id} className="brief-ai-qcard__slide">
                          <h3>{q.question}</h3>
                          {q.kind === 'choice' && q.options && q.options.length > 0 ? (
                            <div className="brief-ai-options">
                              {q.options.map((opt, idx) => (
                                <button
                                  key={opt}
                                  type="button"
                                  className={`brief-ai-opt${chosen === opt ? ' is-selected' : ''}`}
                                  onClick={() => {
                                    setDraftAnswers((curr) => ({ ...curr, [q.id]: opt }))
                                  }}
                                >
                                  <span className="brief-ai-opt__key">{LETTERS[idx] || String(idx + 1)}</span>
                                  <span>{opt}</span>
                                </button>
                              ))}
                              <div
                                className={`brief-ai-opt brief-ai-opt--input${chosen === '__custom__' ? ' is-selected' : ''}`}
                                onClick={() => setDraftAnswers((curr) => ({ ...curr, [q.id]: '__custom__' }))}
                              >
                                <span className="brief-ai-opt__key">{LETTERS[q.options.length] || 'D'}</span>
                                <input
                                  value={customVal}
                                  onFocus={() => setDraftAnswers((curr) => ({ ...curr, [q.id]: '__custom__' }))}
                                  onChange={(e) => {
                                    const v = e.target.value
                                    setDraftAnswers((curr) => ({ ...curr, [q.id]: '__custom__' }))
                                    setCustomInputs((curr) => ({ ...curr, [q.id]: v }))
                                  }}
                                  placeholder="Digite outra resposta..."
                                />
                              </div>
                            </div>
                          ) : (
                            <textarea
                              className="brief-ai-textarea"
                              rows={3}
                              value={chosen === '__custom__' ? customVal : chosen}
                              onChange={(e) => {
                                const v = e.target.value
                                setDraftAnswers((curr) => ({ ...curr, [q.id]: v }))
                              }}
                              placeholder={q.placeholder || 'Digite sua resposta...'}
                            />
                          )}
                        </div>
                      )
                    })}
                  </div>

                  <div className="brief-ai-qcard__foot">
                    <button type="button" className="brief-ai-skip" onClick={handleSkipQuestion}>
                      Pular
                    </button>
                    <button type="button" className="brief-ai-next-btn" onClick={handleNextQuestion}>
                      {safeIdx === questions.length - 1 ? 'Aplicar no briefing' : 'Próxima'}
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
                disabled={aiThinking}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Converse com a IA para ajustar escopo, marca, quantidade ou copy..."
              />
              {aiThinking ? (
                <button
                  type="button"
                  className="brief-ai-send"
                  onClick={handleStopAi}
                  title="Parar geração da IA"
                  aria-label="Parar geração da IA"
                >
                  <Square size={11} fill="currentColor" />
                </button>
              ) : (
                <button
                  type="submit"
                  className="brief-ai-send"
                  disabled={!chatInput.trim()}
                  aria-label="Enviar"
                >
                  <ArrowUp size={15} />
                </button>
              )}
            </div>
            <small>IA conectada ao Brand Brain e às regras do Catálogo Allyo. Revise o rascunho antes de enviar.</small>
          </form>
        </section>
      )}

      {/* RIGHT PANE: LIVE AI-GENERATED EDITABLE BRIEF DRAFT */}
      {showDraftPane && (
        <aside className="brief-ai-draft" aria-label="Rascunho do briefing">
          <header className="brief-ai-draft__head">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <Sparkles size={15} strokeWidth={1.8} />
              <strong style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{briefTitle}</strong>
              <span className="ui-badge">{submittedProjectId ? 'Enviado' : 'Rascunho'}</span>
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
            {!brief ? (
              <div style={{ padding: '32px 0', color: 'var(--muted)', display: 'flex', alignItems: 'center', gap: 10 }}>
                <Loader2 size={16} className="is-spinning" />
                <span>A IA está estruturando seu briefing com as regras do catálogo e Brand Brain...</span>
              </div>
            ) : (
              <>
                <h1>{brief.title}</h1>

                {matchedProduct && (
                  <p style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: -6, marginBottom: 18 }}>
                    Serviço: <strong>{matchedProduct.name}</strong> ({matchedProduct.category}) ·{' '}
                    <strong>{estimatedCredits} cr</strong> · {matchedProduct.specialistRole}
                  </p>
                )}

                <section>
                  <h2>Escopo</h2>
                  <p>{brief.scope}</p>
                </section>

                <section>
                  <h2>Entregáveis</h2>
                  <ul>
                    {brief.deliverables.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>

                  <div className="brief-ai-gaps-stack">
                    {brief.channels && (
                      <p className="brief-ai-filled"><strong>Canais:</strong> {brief.channels}</p>
                    )}
                    {brief.dimensions && (
                      <p className="brief-ai-filled"><strong>Dimensões / Proporções:</strong> {brief.dimensions}</p>
                    )}
                    {brief.editableFormat && (
                      <p className="brief-ai-filled"><strong>Arquivo editável:</strong> {brief.editableFormat}</p>
                    )}
                    {gapsBySection('open').map((g) => (
                      <div key={g.id} className="brief-ai-gap-tag">{g.label}</div>
                    ))}
                  </div>
                </section>

                {(stackAddons.length > 0 || needsConceptVisual) && (
                  <section>
                    <h2>Stack do projeto ({1 + stackAddons.length + (needsConceptVisual ? 1 : 0)} tarefas)</h2>
                    <ul>
                      <li>
                        <strong>{matchedProduct?.name || brief.title}</strong> ({brief.quantity || 1}x) · {primaryTaskCredits} cr
                      </li>
                      {needsConceptVisual && (
                        <li>
                          <strong>Conceito visual</strong> · +3 cr (linha criativa prévia para aprovação)
                        </li>
                      )}
                      {stackAddons.map((addon) => (
                        <li key={addon.code}>
                          <strong>{addon.name}</strong>
                          {addon.unitLabel ? ` (${addon.unitLabel})` : addon.quantity > 1 ? ` (${addon.quantity}x)` : ''} · +{addonTotalCredits(addon)} cr
                          {addon.reason && !addon.unitLabel ? ` (${addon.reason})` : addon.specialistRole ? ` · ${addon.specialistRole}` : ''}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                <section>
                  <h2>Entrega técnica</h2>
                  {brief.finalFormat ? (
                    <p className="brief-ai-filled">{brief.finalFormat}</p>
                  ) : null}
                  {gapsBySection('technical').map((g) => (
                    <div key={g.id} className="brief-ai-gap-tag">{g.label}</div>
                  ))}
                </section>

                <section>
                  <h2>Ativos de referência</h2>
                  {brief.references ? (
                    <p className="brief-ai-filled">{brief.references}</p>
                  ) : null}
                  {gapsBySection('reference').map((g) => (
                    <div key={g.id} className="brief-ai-gap-tag">{g.label}</div>
                  ))}
                </section>

                <section>
                  <h2>Briefing</h2>
                  <h3 className="brief-ai-sub">Objetivo e estratégia</h3>
                  <p>{brief.objective}</p>

                  <h3 className="brief-ai-sub">Público-alvo</h3>
                  <p>{brief.audience}</p>

                  <h3 className="brief-ai-sub">Direção criativa</h3>
                  <p>{brief.creativeDirection}</p>
                  {gapsBySection('layout').map((g) => (
                    <div key={g.id} className="brief-ai-gap-tag">{g.label}</div>
                  ))}

                  <h3 className="brief-ai-sub">Direção de copy</h3>
                  {brief.copyDirection ? (
                    <p className="brief-ai-filled">{brief.copyDirection}</p>
                  ) : null}
                  {gapsBySection('copy').map((g) => (
                    <div key={g.id} className="brief-ai-gap-tag">{g.label}</div>
                  ))}
                </section>
              </>
            )}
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
                disabled={submittingProject || !brief || aiThinking}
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
                <div className="brief-dt-picker">
                  <div className="brief-dt-row">
                    <button
                      type="button"
                      className={`brief-dt-trigger${calendarOpen ? ' is-open' : ''}`}
                      onClick={() => setCalendarOpen((o) => !o)}
                    >
                      <Calendar size={15} />
                      <span>{formatPtDateLabel(specificDate)}</span>
                    </button>
                    <label className="brief-dt-time">
                      <Clock size={15} />
                      <select
                        value={specificTime}
                        onChange={(e) => setSpecificTime(e.target.value)}
                        aria-label="Horário de entrega"
                      >
                        {TIME_SLOTS.map((slot) => (
                          <option key={slot} value={slot}>{slot}</option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {calendarOpen && (() => {
                    const todayIso = toIsoDate(new Date())
                    const cells = buildCalendarCells(calView.year, calView.month)
                    const applyOffsetDays = (days: number) => {
                      const d = new Date()
                      d.setDate(d.getDate() + days)
                      setSpecificDate(toIsoDate(d))
                      setCalView({ year: d.getFullYear(), month: d.getMonth() })
                      setCalendarOpen(false)
                    }
                    return (
                      <div className="brief-cal-pop">
                        <div className="brief-cal-head">
                          <strong>{MONTHS_PT[calView.month]} {calView.year}</strong>
                          <div className="brief-cal-nav">
                            <button
                              type="button"
                              aria-label="Mês anterior"
                              onClick={() =>
                                setCalView((v) =>
                                  v.month === 0 ? { year: v.year - 1, month: 11 } : { year: v.year, month: v.month - 1 },
                                )
                              }
                            >
                              <ChevronLeft size={14} />
                            </button>
                            <button
                              type="button"
                              aria-label="Próximo mês"
                              onClick={() =>
                                setCalView((v) =>
                                  v.month === 11 ? { year: v.year + 1, month: 0 } : { year: v.year, month: v.month + 1 },
                                )
                              }
                            >
                              <ChevronRight size={14} />
                            </button>
                          </div>
                        </div>

                        <div className="brief-cal-weekdays">
                          {WEEKDAYS_PT.map((w, i) => <span key={i}>{w}</span>)}
                        </div>

                        <div className="brief-cal-grid">
                          {cells.map((cell) => {
                            const isPast = cell.iso < todayIso
                            const isSelected = cell.iso === specificDate
                            const isToday = cell.iso === todayIso
                            return (
                              <button
                                key={cell.iso}
                                type="button"
                                disabled={isPast}
                                className={`brief-cal-day${cell.inMonth ? '' : ' is-outside'}${isSelected ? ' is-selected' : ''}${isToday ? ' is-today' : ''}`}
                                onClick={() => {
                                  setSpecificDate(cell.iso)
                                  setCalendarOpen(false)
                                }}
                              >
                                {cell.date.getDate()}
                              </button>
                            )
                          })}
                        </div>

                        <div className="brief-cal-presets">
                          <button type="button" onClick={() => applyOffsetDays(1)}>Amanhã</button>
                          <button type="button" onClick={() => applyOffsetDays(3)}>+3 dias</button>
                          <button type="button" onClick={() => applyOffsetDays(7)}>+7 dias</button>
                        </div>
                      </div>
                    )
                  })()}
                </div>
              ) : (
                <div className="brief-submit-info">
                  <Info size={16} />
                  <span>
                    {matchedProduct
                      ? `Previsão de entrega: ${formatPtDateTime(standardDeliveryDate)}`
                      : 'Avisaremos assim que a entrega estiver pronta.'}
                  </span>
                </div>
              )}

              {deadlineMode === 'specific' && boosterCalc.isTooShort && (
                <div className="brief-submit-info" style={{ marginTop: 10 }}>
                  <Info size={16} />
                  <span>O prazo mínimo operacional é de 4h úteis a partir do envio.</span>
                </div>
              )}
            </div>

            <div className="brief-submit-summary">
              <div className="brief-submit-row">
                <div>
                  <strong>{matchedProduct?.name || briefTitle} × {brief?.quantity || 1}</strong>
                  <small>
                    {[brief?.channels, brief?.dimensions].filter(Boolean).join(' · ') || brief?.deliverables?.[0] || 'Entrega conforme catálogo'}
                  </small>
                </div>
                <strong style={{ fontSize: 15 }}>{primaryTaskCredits} cr</strong>
              </div>
              {needsConceptVisual && (
                <div className="brief-submit-row" style={{ marginTop: 8 }}>
                  <div>
                    <strong>Conceito visual</strong>
                    <small>Tarefa prévia na stack para aprovação da direção visual</small>
                  </div>
                  <strong style={{ fontSize: 15 }}>+3 cr</strong>
                </div>
              )}
              {stackAddons.map((addon) => {
                const addonTotal = addonTotalCredits(addon)
                return (
                  <div key={addon.code} className="brief-submit-row" style={{ marginTop: 8 }}>
                    <div>
                      <strong>
                        {addon.name}
                        {addon.unitLabel ? ` · ${addon.unitLabel}` : addon.quantity > 1 ? ` × ${addon.quantity}` : ''}
                      </strong>
                      <small>{addon.reason || 'Tarefa adicional na stack do projeto'}</small>
                    </div>
                    <strong style={{ fontSize: 15 }}>+{addonTotal} cr</strong>
                  </div>
                )
              })}
              {boosterCalc.boosters > 0 && (
                <div className="brief-submit-row" style={{ marginTop: 8 }}>
                  <div>
                    <strong className="brief-booster-label">
                      <span>{boosterCalc.boosters > 1 ? `Booster (${boosterCalc.boosters}×)` : 'Booster'}</span>
                      <span className="brief-booster-tip" tabIndex={0} aria-label="Sobre o Booster">
                        <Info size={13} />
                        <span className="brief-booster-popover" role="tooltip">
                          Antecipa a entrega em relação à previsão padrão ({formatPtDateTime(standardDeliveryDate)}). Consome +{boosterCalc.boosterCredits} crédito(s) do seu saldo especificamente para antecipação, sem alterar o escopo da tarefa.
                        </span>
                      </span>
                    </strong>
                    <small>Antecipação de entrega</small>
                  </div>
                  <strong style={{ fontSize: 15 }}>+{boosterCalc.boosterCredits} cr</strong>
                </div>
              )}
              <div className="brief-submit-divider" />
              <div className="brief-submit-row">
                <div>
                  <strong style={{ fontSize: 16 }}>
                    {boosterCalc.boosters > 0 ? 'Total para aprovação' : 'Créditos estimados'}
                  </strong>
                  <small>
                    {boosterCalc.boosters > 0
                      ? `${estimatedCredits} cr da tarefa + ${boosterCalc.boosterCredits} cr de Booster.`
                      : 'Calculado pelas regras oficiais do Catálogo Allyo.'}
                  </small>
                </div>
                <strong style={{ fontSize: 22 }}>{totalSubmitCredits} cr</strong>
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
        document.body,
      )}
    </div>
  )
}

export function BriefAssistantPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  useEffect(() => {
    const prompt = searchParams.get('prompt')?.trim() || 'Crie um briefing para um pacote de posts sociais.'
    const familia = searchParams.get('familia')
    const servicoNome = searchParams.get('servicoNome')
    const qs = new URLSearchParams({ briefPrompt: prompt })
    if (familia) qs.set('familia', familia)
    if (servicoNome) qs.set('servicoNome', servicoNome)
    navigate(`/inbox?${qs.toString()}`, { replace: true })
  }, [navigate, searchParams])

  return null
}

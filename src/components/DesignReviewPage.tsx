import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react'
import {
  AlignJustify,
  Bold,
  Italic,
  List,
  Smile,
  ArrowUp,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Delete,
  Ellipsis,
  ExternalLink,
  Link2,
  Minus,
  PanelRight,
  Plus,
  RotateCcw,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Download,
  FileText,
  LockKeyhole,
  MessageSquare,
  Redo2,
  Share2,
  Sparkles,
  Square,
  Star,
  Type,
  Undo2,
  X,
} from 'lucide-react'
import { figmaAsset } from '../assets/figma'
import { useApp } from '../AppContext'
import { designFavoriteKey, readDesignFavorite } from '../utils/designFavorites'
import { DesignReviewIcon } from './DesignReviewIcon'
import { api, type DesignSummary } from '../services/api'
import { parseCopyContent } from '../utils/copyContent'
import { PdfReviewCanvas, PdfPageThumb, type PDFDocumentProxy } from './PdfReviewCanvas'
import { SupersideVideoPlayer } from './SupersideVideoPlayer'

export function parseQuotedSnippet(rawText: string): { snippet: string | null; cleanText: string } {
  if (!rawText) return { snippet: null, cleanText: '' }
  const match = rawText.match(/\[Trecho(?: selecionado)?: "(.*?)"\]\s*/s)
  if (match) {
    return {
      snippet: match[1],
      cleanText: rawText.replace(match[0], '').trim(),
    }
  }
  return { snippet: null, cleanText: rawText }
}

export type ReviewCollectionItem = {
  label: string
  delivery: DesignSummary
  versions: DesignSummary[]
}

type ReviewPoint = { x: number; y: number }
type ReviewTool = 'point' | 'general' | 'pan' | 'draw' | 'arrow' | 'text' | 'rectangle' | 'erase'

type ReviewComment = {
  id: number
  author: string
  text: string
  time: string
  resolved: boolean
  version: number
  page?: number
  point?: ReviewPoint
  annotationId?: number
}

type StrokeAnnotation = {
  id: number
  type: 'draw'
  version: number
  page?: number
  color: string
  width: number
  points: ReviewPoint[]
}

type DragAnnotation = {
  id: number
  type: 'arrow' | 'rectangle'
  version: number
  page?: number
  color: string
  width: number
  start: ReviewPoint
  end: ReviewPoint
}

type TextAnnotation = {
  id: number
  type: 'text'
  version: number
  page?: number
  color: string
  point: ReviewPoint
  text: string
}

type ReviewAnnotation = StrokeAnnotation | DragAnnotation | TextAnnotation
type DraftAnnotation = StrokeAnnotation | DragAnnotation

type AnnotationHistory = { snapshots: ReviewAnnotation[][]; index: number }
type AnnotationAction =
  | { type: 'commit'; annotation: ReviewAnnotation }
  | { type: 'remove'; id: number }
  | { type: 'reset' }
  | { type: 'publish'; ids: Set<number> }
  | { type: 'undo' }
  | { type: 'redo' }

type DesignReviewPageProps = {
  delivery: DesignSummary
  versions?: DesignSummary[]
  previousDelivery?: DesignSummary
  nextDelivery?: DesignSummary
  projectFavorite?: boolean
  collectionTitle?: string
  collectionLabel?: string
  collectionItems?: ReviewCollectionItem[]
  approvedIds?: number[]
  isApproved?: boolean
  projectCompleted: boolean
  isAlteracao?: boolean
  taskStatus?: string
  onDeliveryChange: (delivery: DesignSummary) => void
  onApprovalChange: (approved: boolean, feedback?: { rating: number; comment?: string }, targetDeliveryId?: number, scope?: 'asset' | 'task') => Promise<void>
  onRequestChanges?: (deliveryId: number, notes?: string) => Promise<void>
  onClose: () => void
  onOpenProjectChat: () => void
  onOpenProjectDesigns: () => void
  notify: (message: string) => void
}

const annotationColors = [
  { name: 'Vermelho', value: '#bf422e' },
  { name: 'Amarelo', value: '#efbf21' },
  { name: 'Verde', value: '#007e60' },
  { name: 'Azul', value: '#2575c5' },
  { name: 'Preto', value: '#24232a' },
] as const
const strokeWidths = [2, 4, 8] as const

function fitZoom(stage: HTMLElement, width: number, height: number) {
  const styles = window.getComputedStyle(stage)
  const availableWidth = stage.clientWidth - parseFloat(styles.paddingLeft) - parseFloat(styles.paddingRight)
  const availableHeight = stage.clientHeight - parseFloat(styles.paddingTop) - parseFloat(styles.paddingBottom)
  return Math.max(1, Math.floor(Math.min(100, availableWidth / width * 100, availableHeight / height * 100)))
}

function annotationReducer(state: AnnotationHistory, action: AnnotationAction): AnnotationHistory {
  if (action.type === 'reset') return { snapshots: [[]], index: 0 }
  if (action.type === 'publish') {
    const remaining = state.snapshots[state.index].filter((annotation) => !action.ids.has(annotation.id))
    return remaining.length ? { snapshots: [[], remaining], index: 1 } : { snapshots: [[]], index: 0 }
  }
  if (action.type === 'undo') return state.index > 0 ? { ...state, index: state.index - 1 } : state
  if (action.type === 'redo') return state.index < state.snapshots.length - 1 ? { ...state, index: state.index + 1 } : state

  const current = state.snapshots[state.index]
  const next = action.type === 'remove' ? current.filter((annotation) => annotation.id !== action.id) : [...current, action.annotation]
  const snapshots = [...state.snapshots.slice(0, state.index + 1), next]
  return { snapshots, index: snapshots.length - 1 }
}

function annotationLabel(annotation?: ReviewAnnotation) {
  if (!annotation) return 'Anotação'
  if (annotation.type === 'draw') return 'Desenho livre'
  if (annotation.type === 'arrow') return 'Seta'
  if (annotation.type === 'rectangle') return 'Área destacada'
  return 'Texto na arte'
}

function contentKind(delivery: DesignSummary) {
  const type = delivery.contentType?.toLowerCase() || ''
  const source = `${delivery.name} ${delivery.fileKey || ''} ${delivery.fileUrl || ''} ${delivery.thumbnailUrl || ''}`.toLowerCase()
  if (delivery.textContent || type.startsWith('text/')) return 'copy' as const
  if (type === 'application/pdf' || /\.pdf(?:$|[?&\s])/.test(source)) return 'pdf' as const
  if (type.startsWith('video/') || /\.(mp4|webm|mov)(?:$|[?&\s])/i.test(source)) return 'video' as const
  if (type.startsWith('image/') || Boolean(delivery.thumbnailUrl) || /\.(png|jpe?g|webp|gif|svg)(?:$|[?&\s])/i.test(source)) return 'image' as const
  return 'file' as const
}

export function DesignReviewPage({
  delivery,
  versions = [delivery],
  previousDelivery,
  nextDelivery,
  projectFavorite,
  collectionTitle,
  collectionLabel = 'Coleção',
  collectionItems = [],
  approvedIds,
  isApproved: propIsApproved,
  projectCompleted,
  isAlteracao: propIsAlteracao,
  taskStatus,
  onDeliveryChange,
  onApprovalChange,
  onRequestChanges,
  onClose,
  onOpenProjectChat,
  onOpenProjectDesigns,
  notify,
}: DesignReviewPageProps) {
  const isAlteracaoActive = Boolean(
    propIsAlteracao ||
    taskStatus === 'Alteração' ||
    taskStatus === 'alteracao' ||
    (delivery as any).status === 'Alteração' ||
    (delivery as any).delivery === 'Em alteração'
  )
  const currentDelivery = delivery
  const { currentUser, workspace } = useApp()

  const parseVersionNum = (v?: string) => Number((v || '').replace(/\D/g, '')) || 1
  const collectionIndex = useMemo(() => collectionItems.findIndex((item) => item.versions.some((version) => version.id === currentDelivery.id)), [collectionItems, currentDelivery.id])
  const activeCollectionItem = collectionIndex >= 0 ? collectionItems[collectionIndex] : null
  const isCollection = collectionItems.length > 1
  const collectionName = collectionLabel.toLocaleLowerCase('pt-BR')
  const sortedVersions = useMemo(() => {
    const list = [...(activeCollectionItem?.versions || versions)]
    return list.sort((a, b) => parseVersionNum(b.version) - parseVersionNum(a.version) || b.id - a.id)
  }, [activeCollectionItem, versions])

  const isApproved = approvedIds ? approvedIds.includes(currentDelivery.id) : (currentDelivery.id === delivery.id ? Boolean(propIsApproved) : currentDelivery.approved)
  const collectionApproved = isCollection && collectionItems.every((item) => approvedIds ? approvedIds.includes(item.delivery.id) : item.delivery.approved)
  const approvedCollectionCount = isCollection ? collectionItems.filter((item) => approvedIds ? approvedIds.includes(item.delivery.id) : item.delivery.approved).length : 0

  const cleanName = (() => {
    try {
      return decodeURIComponent(currentDelivery.name)
    } catch {
      return currentDelivery.name
    }
  })()
  const activeVersion = parseVersionNum(currentDelivery.version)

  const detectedKind = contentKind(currentDelivery)
  const collectionExpectsImages = collectionItems.length > 0 && ['carrossel', 'storyboard', 'coleção de imagens'].includes(collectionName)
  const kind = collectionExpectsImages && detectedKind === 'file' && Boolean(currentDelivery.fileUrl || currentDelivery.thumbnailUrl) ? 'image' : detectedKind
  const supportsCanvas = kind === 'image' || kind === 'pdf'
  const [hoveredCommentId, setHoveredCommentId] = useState<number | null>(null)

  const scrollCommentIntoView = (commentId: number) => {
    setHoveredCommentId(commentId)
    const panel = commentsPanelRef.current
    const el = document.getElementById(`review-comment-${commentId}`)
    if (!panel || !el) return
    const panelRect = panel.getBoundingClientRect()
    const elRect = el.getBoundingClientRect()
    const filterOffset = 62
    if (elRect.top < panelRect.top + filterOffset) {
      panel.scrollTo({ top: Math.max(0, panel.scrollTop + (elRect.top - panelRect.top) - filterOffset), behavior: 'smooth' })
    } else if (elRect.bottom > panelRect.bottom - 12) {
      panel.scrollTo({ top: panel.scrollTop + (elRect.bottom - panelRect.bottom) + 16, behavior: 'smooth' })
    }
  }
  const [activeTextSelection, setActiveTextSelection] = useState<{ text: string; point: ReviewPoint } | null>(null)
  const [selectedSnippet, setSelectedSnippet] = useState<string | null>(null)
  const copyContainerRef = useRef<HTMLElement>(null)

  const handleCopyMouseUp = () => {
    const sel = window.getSelection()
    if (!sel || sel.isCollapsed) return
    const text = sel.toString().trim()
    if (text.length < 2) return
    try {
      const range = sel.getRangeAt(0)
      const rect = range.getBoundingClientRect()
      const container = copyContainerRef.current
      if (!container) return
      const cRect = container.getBoundingClientRect()
      const point = {
        x: Math.max(0, Math.min(100, ((rect.left + rect.width / 2 - cRect.left) / cRect.width) * 100)),
        y: Math.max(0, Math.min(100, ((rect.top - cRect.top) / cRect.height) * 100)),
      }
      setActiveTextSelection({ text, point })
    } catch {}
  }
  const [zoom, setZoom] = useState(supportsCanvas ? 50 : 100)
  const [fitToStage, setFitToStage] = useState(supportsCanvas)
  const [pdfPage, setPdfPage] = useState(1)
  const [pdfNumPages, setPdfNumPages] = useState(1)
  const hasRail = supportsCanvas || isCollection
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null)
  const [filter, setFilter] = useState<'all' | 'open' | 'resolved'>('all')
  const [comments, setComments] = useState<ReviewComment[]>([])
  const [selectedCommentId, setSelectedCommentId] = useState<number | null>(null)
  const [reviewLoading, setReviewLoading] = useState(true)
  const [commentSubmitting, setCommentSubmitting] = useState(false)
  const [fileLoadError, setFileLoadError] = useState(false)
  const [commentDraft, setCommentDraft] = useState('')
  const [changesConfirmOpen, setChangesConfirmOpen] = useState(false)
  const [submittingChanges, setSubmittingChanges] = useState(false)
  const [changeNotes, setChangeNotes] = useState('')
  const [changesError, setChangesError] = useState('')
  const [isAlteracao, setIsAlteracao] = useState(isAlteracaoActive)

  const [pendingPoint, setPendingPoint] = useState<ReviewPoint | null>(null)
  const nextDraftId = useRef(-1)
  const [annotationComposerOpen, setAnnotationComposerOpen] = useState(false)
  const [savedAnnotations, setSavedAnnotations] = useState<ReviewAnnotation[]>([])
  const [activeTool, setActiveTool] = useState<ReviewTool>('pan')
  const [brushOpen, setBrushOpen] = useState(false)
  const [favoriteChanges, setFavoriteChanges] = useState<Record<string, boolean>>({})
  const favoriteKey = designFavoriteKey(currentDelivery.id, workspace?.id, currentUser?.id)
  const favorite = favoriteKey
    ? favoriteChanges[favoriteKey] ?? readDesignFavorite(favoriteKey) ?? Boolean(projectFavorite || isApproved)
    : Boolean(projectFavorite || isApproved)
  const [openMenu, setOpenMenu] = useState<'color' | 'width' | 'actions' | 'emoji' | null>(null)
  const [commentsOpen, setCommentsOpen] = useState(!supportsCanvas)
  const [generalComposerOpen, setGeneralComposerOpen] = useState(false)
  const [pointComposerPosition, setPointComposerPosition] = useState<{ left: number; top: number } | null>(null)
  const [inkColor, setInkColor] = useState<string>(annotationColors[0].value)
  const [strokeWidth, setStrokeWidth] = useState<number>(4)
  const [draftAnnotation, setDraftAnnotation] = useState<DraftAnnotation | null>(null)
  const [textEditor, setTextEditor] = useState<{ point: ReviewPoint; value: string } | null>(null)
  const [annotationHistory, dispatchAnnotation] = useReducer(annotationReducer, { snapshots: [[]], index: 0 })
  useEffect(() => {
    setPdfPage(1)
    setPdfNumPages(1)
    setPdfDoc(null)
    setFitToStage(supportsCanvas)
  }, [currentDelivery.id, supportsCanvas])

  const [railVisible, setRailVisible] = useState(false)
  const [canvasSize, setCanvasSize] = useState(() => kind === 'copy' ? { width: 900, height: 1080 } : kind === 'video' ? { width: 1280, height: 720 } : { width: 1468, height: 920 })
  const [isPanning, setIsPanning] = useState(false)
  const [approvalFeedbackOpen, setApprovalFeedbackOpen] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('approve') === '1'
    } catch {
      return false
    }
  })
  const [approvalRating, setApprovalRating] = useState(0)
  const [hoveredRating, setHoveredRating] = useState(0)
  const [approvalComment, setApprovalComment] = useState('')
  const [approvalSubmitting, setApprovalSubmitting] = useState(false)
  const [approvalError, setApprovalError] = useState('')
  const effectiveTool: ReviewTool = (projectCompleted || isAlteracao) ? 'pan' : activeTool
  const reviewDeliveryId = useRef(currentDelivery.id)
  useLayoutEffect(() => { reviewDeliveryId.current = currentDelivery.id }, [currentDelivery.id])
  const reviewPageRef = useRef<HTMLElement>(null)
  const artStageRef = useRef<HTMLDivElement>(null)
  const artRef = useRef<HTMLDivElement>(null)
  const commentInputRef = useRef<HTMLTextAreaElement>(null)
  const inlineCommentInputRef = useRef<HTMLTextAreaElement>(null)
  const commentsPanelRef = useRef<HTMLElement>(null)
  const textInputRef = useRef<HTMLInputElement>(null)
  const panStartRef = useRef<{ clientX: number; clientY: number; scrollLeft: number; scrollTop: number } | null>(null)

  useLayoutEffect(() => {
    const stage = artStageRef.current
    if (!stage || !supportsCanvas || !fitToStage) return
    const fit = () => setZoom(fitZoom(stage, canvasSize.width, canvasSize.height))
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(stage)
    return () => observer.disconnect()
  }, [canvasSize.width, canvasSize.height, fitToStage, supportsCanvas])

  const annotations = savedAnnotations
  const draftAnnotations = annotationHistory.snapshots[annotationHistory.index]
  const pageAnnotations = draftAnnotations.filter((annotation) => annotation.page === (kind === 'pdf' ? pdfPage : 1))
  const canComment = !projectCompleted && !isAlteracao && !reviewLoading
  const visibleAnnotations = useMemo(() => annotations.filter((annotation) => {
    if (annotation.version !== activeVersion) return false
    if (kind === 'pdf' && annotation.page && annotation.page !== pdfPage) return false
    return true
  }), [activeVersion, annotations, kind, pdfPage])
  const visibleComments = useMemo(() => comments.filter((comment) => {
    if (comment.version !== activeVersion) return false
    if (filter === 'open') return !comment.resolved
    if (filter === 'resolved') return comment.resolved
    return true
  }), [activeVersion, comments, filter])
  const totalFeedbackCount = useMemo(() => {
    const versionCommentsCount = comments.filter((c) => c.version === activeVersion).length
    const versionAnnotationsCount = annotations.filter((a) => a.version === activeVersion).length
    return versionCommentsCount + versionAnnotationsCount
  }, [comments, annotations, activeVersion])

  const allVersionPointedComments = useMemo(() => comments
    .filter((comment) => comment.version === activeVersion && comment.point)
    .sort((left, right) => left.id - right.id), [activeVersion, comments])

  const pointedComments = useMemo(() => comments
    .filter((comment) => {
      if (comment.version !== activeVersion || !comment.point) return false
      if (kind === 'pdf' && comment.page && comment.page !== pdfPage) return false
      return true
    })
    .sort((left, right) => left.id - right.id), [activeVersion, comments, kind, pdfPage])

  const markerNumber = (commentId: number) => {
    const idx = allVersionPointedComments.findIndex((comment) => comment.id === commentId)
    return idx >= 0 ? idx + 1 : 0
  }

  const openPdfPage = (page: number) => {
    setPdfPage(page)
    setCommentDraft('')
    setPendingPoint(null)
    setSelectedSnippet(null)
    setDraftAnnotation(null)
    setTextEditor(null)
    setActiveTextSelection(null)
  }

  const selectComment = (comment: ReviewComment) => {
    if (!commentSubmitting && kind === 'pdf' && comment.page && comment.page !== pdfPage) {
      openPdfPage(comment.page)
    }
    setCommentsOpen(true)
    setSelectedCommentId(comment.id)
    setFilter(comment.resolved ? 'resolved' : 'open')
    requestAnimationFrame(() => {
      const panel = commentsPanelRef.current
      const target = document.getElementById(`review-comment-${comment.id}`)
      if (!panel || !target) return
      panel.scrollTo({ top: Math.max(0, target.offsetTop - 62), behavior: 'smooth' })
    })
  }

  useEffect(() => {
    let active = true
    setReviewLoading(true)
    setComments([])
    setSavedAnnotations([])
    dispatchAnnotation({ type: 'reset' })
    setCommentDraft('')
    setPendingPoint(null)
    setSelectedSnippet(null)
    setActiveTextSelection(null)
    setGeneralComposerOpen(false)
    setAnnotationComposerOpen(false)
    setDraftAnnotation(null)
    setTextEditor(null)
    setOpenMenu(null)
    setCommentSubmitting(false)
    setIsAlteracao(isAlteracaoActive)
    setSelectedCommentId(null)
    setFileLoadError(false)
    api.getDesignReview(currentDelivery.id).then((review) => {
      if (!active) return
      if ((review as any).taskStatus === 'Alteração' || (review as any).taskStatus === 'alteracao') {
        setIsAlteracao(true)
      }
      const mappedComments = ((review.comments as any[]) || []).map((comm) => ({
        ...comm,
        page: comm.page ?? comm.payload?.page ?? 1,
      }))
      const mappedAnnotations = ((review.annotations as any[]) || []).map((ann) => ({
        ...ann,
        page: ann.page ?? ann.payload?.page ?? 1,
      }))
      setComments(mappedComments as ReviewComment[])
      setSavedAnnotations(mappedAnnotations as ReviewAnnotation[])
    }).catch((error: unknown) => {
      if (active) notify(error instanceof Error ? error.message : 'Não foi possível carregar os comentários')
    }).finally(() => {
      if (active) setReviewLoading(false)
    })
    return () => { active = false }
  }, [currentDelivery.id, isAlteracaoActive, notify])

  useLayoutEffect(() => {
    reviewPageRef.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    if (commentSubmitting || approvalFeedbackOpen || changesConfirmOpen) return
    const navigateFiles = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (!reviewPageRef.current?.contains(target) || target?.closest('input, textarea, select, [contenteditable]')) return
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || openMenu) return
      const next = event.key === 'ArrowLeft' ? previousDelivery : event.key === 'ArrowRight' ? nextDelivery : undefined
      if (!next) return
      event.preventDefault()
      onDeliveryChange(next)
    }
    window.addEventListener('keydown', navigateFiles)
    return () => window.removeEventListener('keydown', navigateFiles)
  }, [approvalFeedbackOpen, changesConfirmOpen, commentSubmitting, nextDelivery, onDeliveryChange, openMenu, previousDelivery])

  const approveDirectly = async () => {
    if (projectCompleted) {
      notify('O projeto já foi concluído')
      return
    }
    if (approvalSubmitting) return
    setApprovalSubmitting(true)
    try {
      await onApprovalChange(true, undefined, currentDelivery.id, isCollection ? 'task' : 'asset')
      notify(isCollection ? `${collectionName} (${collectionItems.length} itens) aprovado!` : 'Entrega aprovada!')
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Não foi possível aprovar a entrega')
    } finally {
      setApprovalSubmitting(false)
    }
  }

  const submitApprovalFeedback = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!approvalRating || approvalSubmitting) return
    setApprovalSubmitting(true)
    setApprovalError('')
    try {
      await onApprovalChange(true, { rating: approvalRating, comment: approvalComment.trim() || undefined }, currentDelivery.id, isCollection ? 'task' : 'asset')
      setApprovalFeedbackOpen(false)
      notify(`${isCollection ? 'Conjunto aprovado' : 'Tarefa aprovada'} e avaliação enviada. Obrigado pelo feedback!`)
    } catch (error: unknown) {
      setApprovalError(error instanceof Error ? error.message : 'Não foi possível enviar a avaliação')
    } finally {
      setApprovalSubmitting(false)
    }
  }

  const submitChangesRequest = async (event: React.FormEvent) => {
    event.preventDefault()
    if (submittingChanges || projectCompleted) return
    setSubmittingChanges(true)
    setChangesError('')
    try {
      if (onRequestChanges) {
        await onRequestChanges(currentDelivery.id, changeNotes.trim() || undefined)
      } else {
        await api.requestChanges(currentDelivery.id, { notes: changeNotes.trim() || undefined })
      }
      setIsAlteracao(true)
      setChangesConfirmOpen(false)
      setChangeNotes('')
      notify(`Anotações enviadas com sucesso! A tarefa mudou para o status "Alteração" e avançou para a Versão ${activeVersion + 1}.`)
    } catch (err: unknown) {
      setChangesError(err instanceof Error ? err.message : 'Falha ao solicitar alterações')
    } finally {
      setSubmittingChanges(false)
    }
  }

  const revokeApproval = async () => {
    if (projectCompleted) {
      notify('O projeto foi concluído e não pode mais ser reaberto para alterações')
      return
    }
    if (approvalSubmitting) return
    setApprovalSubmitting(true)
    try {
      await onApprovalChange(false, undefined, currentDelivery.id, isCollection ? 'task' : 'asset')
      notify('Aprovação removida')
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Não foi possível remover a aprovação')
    } finally {
      setApprovalSubmitting(false)
    }
  }

  const chooseTool = (tool: ReviewTool) => {
    if (commentSubmitting || (!canComment && tool !== 'pan')) return
    if (!supportsCanvas && tool !== 'general' && tool !== 'pan') return
    setActiveTool(tool)
    setDraftAnnotation(null)
    setTextEditor(null)
    setOpenMenu(null)
    if (tool === 'point' || tool === 'general' || tool === 'pan') {
      setPendingPoint(null)
      setSelectedSnippet(null)
      if (activeTool !== tool) setCommentDraft('')
      setAnnotationComposerOpen(false)
      setBrushOpen(false)
    }
    setGeneralComposerOpen(tool === 'general')
    if (tool === 'general') requestAnimationFrame(() => commentInputRef.current?.focus())
  }

  const toggleBrushTools = () => {
    if (!canComment || commentSubmitting) return
    if (brushOpen) {
      chooseTool('pan')
      return
    }
    setPendingPoint(null)
    setSelectedSnippet(null)
    setCommentDraft('')
    setBrushOpen(true)
    setAnnotationComposerOpen(pageAnnotations.length > 0)
    chooseTool('draw')
  }

  const closeComposer = () => {
    setPendingPoint(null)
    setSelectedSnippet(null)
    setGeneralComposerOpen(false)
    setAnnotationComposerOpen(false)
    setCommentDraft('')
    setOpenMenu(null)
  }

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (!reviewPageRef.current?.contains(target)) return
      if (event.key === 'Escape') {
        if (approvalFeedbackOpen) setApprovalFeedbackOpen(false)
        else if (changesConfirmOpen) setChangesConfirmOpen(false)
        else if (openMenu) setOpenMenu(null)
        else if (commentSubmitting) return
        else if (textEditor) setTextEditor(null)
        else if (pendingPoint || generalComposerOpen || annotationComposerOpen) closeComposer()
        else if (brushOpen) chooseTool('pan')
        else onClose()
        return
      }
      if (!canComment || commentSubmitting || approvalFeedbackOpen || changesConfirmOpen || target?.closest('input, textarea, select, [contenteditable]')) return
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z' && brushOpen) {
        event.preventDefault()
        dispatchAnnotation({ type: event.shiftKey ? 'redo' : 'undo' })
        setAnnotationComposerOpen(true)
      } else if (!event.metaKey && !event.ctrlKey && !event.altKey && event.key.toLowerCase() === 'c' && supportsCanvas) {
        chooseTool('point')
        artRef.current?.focus({ preventScroll: true })
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  })

  useLayoutEffect(() => {
    const stage = artStageRef.current
    if (!pendingPoint || !stage) return
    const updatePosition = () => {
      const art = artRef.current?.getBoundingClientRect()
      const shell = stage.parentElement?.getBoundingClientRect()
      if (!art || !shell) return
      const x = art.left - shell.left + art.width * pendingPoint.x / 100
      const y = art.top - shell.top + art.height * pendingPoint.y / 100
      const width = Math.min(320, shell.width - 24)
      setPointComposerPosition({
        left: Math.max(12, Math.min(x + width + 32 > shell.width ? x - width - 20 : x + 20, shell.width - width - 12)),
        top: Math.max(68, Math.min(y - 18, shell.height - 178)),
      })
    }
    updatePosition()
    stage.addEventListener('scroll', updatePosition, { passive: true })
    const observer = new ResizeObserver(updatePosition)
    observer.observe(stage)
    return () => {
      stage.removeEventListener('scroll', updatePosition)
      observer.disconnect()
    }
  }, [pendingPoint, zoom])

  const insertCommentText = (transform: (text: string) => string) => {
    const input = pendingPoint ? inlineCommentInputRef.current : commentInputRef.current
    if (!input) return
    const { selectionStart, selectionEnd } = input
    const inserted = transform(commentDraft.slice(selectionStart, selectionEnd))
    setCommentDraft(commentDraft.slice(0, selectionStart) + inserted + commentDraft.slice(selectionEnd))
    requestAnimationFrame(() => {
      input.focus({ preventScroll: true })
      input.setSelectionRange(selectionStart, selectionStart + inserted.length)
    })
  }

  const getPoint = (clientX: number, clientY: number): ReviewPoint => {
    const bounds = artRef.current?.getBoundingClientRect()
    if (!bounds) return { x: 50, y: 50 }
    return {
      x: Math.min(100, Math.max(0, ((clientX - bounds.left) / bounds.width) * 100)),
      y: Math.min(100, Math.max(0, ((clientY - bounds.top) / bounds.height) * 100)),
    }
  }

  const beginArtInteraction = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!supportsCanvas || event.button !== 0 || !event.isPrimary) return
    const point = getPoint(event.clientX, event.clientY)

    if (effectiveTool !== 'pan' && (!canComment || commentSubmitting)) return
    if (effectiveTool === 'general' || effectiveTool === 'erase') return
    if (effectiveTool === 'point') {
      if (pendingPoint) return
      setPendingPoint(point)
      requestAnimationFrame(() => inlineCommentInputRef.current?.focus())
      return
    }
    if (effectiveTool === 'text') {
      setPendingPoint(null)
      setTextEditor({ point, value: '' })
      requestAnimationFrame(() => textInputRef.current?.focus())
      return
    }
    if (effectiveTool === 'pan') {
      const stage = artStageRef.current
      if (!stage) return
      event.currentTarget.setPointerCapture(event.pointerId)
      panStartRef.current = { clientX: event.clientX, clientY: event.clientY, scrollLeft: stage.scrollLeft, scrollTop: stage.scrollTop }
      setIsPanning(true)
      return
    }

    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    const base = { id: nextDraftId.current--, version: activeVersion, page: kind === 'pdf' ? pdfPage : 1, color: inkColor, width: strokeWidth }
    if (effectiveTool === 'draw') setDraftAnnotation({ ...base, type: 'draw', points: [point] })
    else setDraftAnnotation({ ...base, type: effectiveTool, start: point, end: point })
  }

  const continueArtInteraction = (event: React.PointerEvent<HTMLDivElement>) => {
    if (panStartRef.current && effectiveTool === 'pan') {
      const stage = artStageRef.current
      if (!stage) return
      stage.scrollLeft = panStartRef.current.scrollLeft - (event.clientX - panStartRef.current.clientX)
      stage.scrollTop = panStartRef.current.scrollTop - (event.clientY - panStartRef.current.clientY)
      return
    }
    if (!draftAnnotation) return
    const point = getPoint(event.clientX, event.clientY)
    if (draftAnnotation.type === 'draw') {
      const previous = draftAnnotation.points[draftAnnotation.points.length - 1]
      if (Math.hypot(point.x - previous.x, point.y - previous.y) < .15) return
      setDraftAnnotation({ ...draftAnnotation, points: [...draftAnnotation.points, point] })
    } else setDraftAnnotation({ ...draftAnnotation, end: point })
  }

  const finishArtInteraction = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    if (panStartRef.current) {
      panStartRef.current = null
      setIsPanning(false)
      return
    }
    if (!draftAnnotation) return
    const isUsable = draftAnnotation.type === 'draw'
      ? draftAnnotation.points.length > 1
      : Math.hypot(draftAnnotation.end.x - draftAnnotation.start.x, draftAnnotation.end.y - draftAnnotation.start.y) > .5
    if (isUsable && pageAnnotations.length < 50) {
      dispatchAnnotation({ type: 'commit', annotation: draftAnnotation })
      setAnnotationComposerOpen(true)
      requestAnimationFrame(() => commentInputRef.current?.focus({ preventScroll: true }))
    }
    setDraftAnnotation(null)
  }

  const annotationPayload = (annotation: ReviewAnnotation | DraftAnnotation): Record<string, unknown> => {
    const page = annotation.page ?? (kind === 'pdf' ? pdfPage : 1)
    if (annotation.type === 'draw') return { points: annotation.points, page }
    if (annotation.type === 'text') return { point: annotation.point, text: annotation.text, page }
    return { start: annotation.start, end: annotation.end, page }
  }

  const submitTextAnnotation = (event: React.FormEvent) => {
    event.preventDefault()
    if (!textEditor?.value.trim() || !canComment || commentSubmitting || pageAnnotations.length >= 50) return
    const annotation: TextAnnotation = {
      id: nextDraftId.current--,
      type: 'text',
      version: activeVersion,
      page: kind === 'pdf' ? pdfPage : 1,
      color: inkColor,
      point: textEditor.point,
      text: textEditor.value.trim(),
    }
    dispatchAnnotation({ type: 'commit', annotation })
    setTextEditor(null)
    setAnnotationComposerOpen(true)
    requestAnimationFrame(() => commentInputRef.current?.focus({ preventScroll: true }))
  }

  const addComment = async (event: React.FormEvent) => {
    event.preventDefault()
    if (projectCompleted) {
      notify('A revisão foi encerrada porque todas as tarefas do projeto foram concluídas')
      return
    }
    if (!canComment || !commentDraft.trim() || commentSubmitting) return
    setCommentSubmitting(true)
    const fullText = selectedSnippet
      ? `[Trecho selecionado: "${selectedSnippet}"]\n${commentDraft.trim()}`
      : commentDraft.trim()

    try {
      const created = await api.addComment(currentDelivery.id, {
        text: fullText,
        version: activeVersion,
        page: kind === 'pdf' ? pdfPage : 1,
        point: pendingPoint ?? undefined,
        annotations: annotationComposerOpen && pageAnnotations.length > 0 ? pageAnnotations.map((annotation) => ({
          type: annotation.type,
          color: annotation.color,
          width: 'width' in annotation ? annotation.width : 3,
          payload: annotationPayload(annotation),
        })) : undefined,
      })
      const withPage: ReviewComment = {
        ...(created as ReviewComment),
        page: (created as any)?.page ?? (kind === 'pdf' ? pdfPage : 1),
      }
      if (reviewDeliveryId.current !== currentDelivery.id) return
      setComments((current) => [...current, withPage])
      if (created.annotations?.length) {
        setSavedAnnotations((current) => [...current, ...created.annotations as ReviewAnnotation[]])
        dispatchAnnotation({ type: 'publish', ids: new Set(pageAnnotations.map((annotation) => annotation.id)) })
      }
      setGeneralComposerOpen(false)
      setAnnotationComposerOpen(false)
      setCommentsOpen(true)
      setFilter('all')
      if (!brushOpen) setActiveTool('pan')
      setSelectedCommentId(created.id)
      setCommentDraft('')
      setSelectedSnippet(null)
      setPendingPoint(null)
      notify('Comentário adicionado à entrega')
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Não foi possível adicionar o comentário')
    } finally {
      if (reviewDeliveryId.current === currentDelivery.id) setCommentSubmitting(false)
    }
  }

  const toggleResolved = async (id: number) => {
    if (projectCompleted || isAlteracao) return
    const comment = comments.find((item) => item.id === id)
    if (!comment) return
    try {
      const updated = await api.setCommentResolved(currentDelivery.id, id, !comment.resolved)
      setComments((current) => current.map((item) => item.id === id ? { ...item, resolved: updated.resolved } : item))
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Não foi possível atualizar o comentário')
    }
  }


  const renderAnnotation = (annotation: ReviewAnnotation | DraftAnnotation) => {
    if (annotation.type === 'text') return (
      <span className={`file-review-art-text${effectiveTool === 'erase' && !commentSubmitting && pageAnnotations.includes(annotation) ? ' review-erasable' : ''}`} onPointerDown={(event) => {
        if (!event.currentTarget.classList.contains('review-erasable')) return
        event.stopPropagation()
        dispatchAnnotation({ type: 'remove', id: annotation.id })
      }} style={{ left: `${annotation.point.x}%`, top: `${annotation.point.y}%`, color: annotation.color }} key={annotation.id}>{annotation.text}</span>
    )
    if (annotation.type === 'draw') {
      return <polyline key={annotation.id} points={annotation.points.map((point) => `${point.x},${point.y}`).join(' ')} fill="none" stroke={annotation.color} strokeWidth={annotation.width} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    }
    const start = annotation.start
    const end = annotation.end
    if (annotation.type === 'arrow') {
      const scaleX = canvasSize.width * zoom / 10000
      const scaleY = canvasSize.height * zoom / 10000
      const angle = Math.atan2((end.y - start.y) * scaleY, (end.x - start.x) * scaleX)
      const wing = Math.max(8, annotation.width * 3)
      const points = [-Math.PI / 6, Math.PI / 6].map((offset) => ({
        x: end.x - Math.cos(angle + offset) * wing / scaleX,
        y: end.y - Math.sin(angle + offset) * wing / scaleY,
      }))
      return <g key={annotation.id} fill="none" stroke={annotation.color} strokeWidth={annotation.width} strokeLinecap="round" strokeLinejoin="round">
        <line x1={start.x} y1={start.y} x2={end.x} y2={end.y} />
        <polyline points={`${points[0].x},${points[0].y} ${end.x},${end.y} ${points[1].x},${points[1].y}`} />
      </g>
    }
    return <rect key={annotation.id} x={Math.min(start.x, end.x)} y={Math.min(start.y, end.y)} width={Math.abs(end.x - start.x)} height={Math.abs(end.y - start.y)} rx=".6" fill="none" stroke={annotation.color} strokeWidth={annotation.width} vectorEffect="non-scaling-stroke" />
  }

  const fileUrl = currentDelivery.fileUrl || currentDelivery.thumbnailUrl || null
  const fileMime = /^(?:data:)([^;,]+)/.exec(fileUrl || '')?.[1] || currentDelivery.contentType?.split(';')[0]
  const mimeFormat = fileMime?.split('/')[1]?.split('+')[0]
  const fileFormat = (/\.([a-z\d]{1,8})$/i.exec(cleanName)?.[1] || (fileMime !== 'application/octet-stream' ? mimeFormat : undefined))?.toUpperCase()

  const copyFileLink = async () => {
    setOpenMenu(null)
    try {
      await navigator.clipboard.writeText(window.location.href)
      notify('Link do arquivo copiado')
    } catch {
      notify('Não foi possível copiar o link. Você pode copiá-lo na barra de endereços.')
    }
  }

  const shareFileLink = async () => {
    setOpenMenu(null)
    if (!navigator.share) {
      await copyFileLink()
      return
    }
    try {
      await navigator.share({ title: cleanName, url: window.location.href })
    } catch (error: unknown) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) await copyFileLink()
    }
  }

  const toggleFileFavorite = () => {
    if (!favoriteKey) return
    setOpenMenu(null)
    try {
      const next = !favorite
      localStorage.setItem(favoriteKey, String(next))
      setFavoriteChanges((current) => ({ ...current, [favoriteKey]: next }))
      notify(next ? 'Arquivo adicionado aos favoritos' : 'Arquivo removido dos favoritos')
    } catch {
      notify('Não foi possível atualizar os favoritos')
    }
  }

  const downloadFile = async (event: React.MouseEvent<HTMLAnchorElement>) => {
    const url = event.currentTarget.href
    if (new URL(url).origin === window.location.origin || /^(blob:|data:)/.test(url)) {
      setOpenMenu(null)
      return
    }
    event.preventDefault()
    setOpenMenu(null)
    try {
      const response = await fetch(url)
      if (!response.ok) throw new Error('Falha ao baixar arquivo')
      const objectUrl = URL.createObjectURL(await response.blob())
      const download = document.createElement('a')
      download.href = objectUrl
      download.download = cleanName
      download.click()
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
    } catch {
      notify('Não foi possível baixar o arquivo. Tente abri-lo em uma nova aba.')
    }
  }

  const typeLabel = kind === 'copy' ? 'Copy' : kind === 'pdf' ? 'PDF' : kind === 'video' ? 'Vídeo' : kind === 'image' ? 'Imagem' : 'Arquivo'
  const copyContent = parseCopyContent(currentDelivery.textContent)
  const copyText = copyContent.plainText || 'O conteúdo desta entrega ainda não foi informado.'
  const copyWordCount = copyContent.wordCount
  const loadImageDimensions = (event: React.SyntheticEvent<HTMLImageElement>) => {
    const image = event.currentTarget
    if (!image.naturalWidth || !image.naturalHeight) return
    setFileLoadError(false)
    const size = { width: image.naturalWidth, height: image.naturalHeight }
    setCanvasSize(size)
  }

  const deliveryContent = kind === 'image' && fileUrl && !fileLoadError ? (
    <img src={fileUrl} onLoad={loadImageDimensions} onError={() => setFileLoadError(true)} alt={cleanName} />
  ) : kind === 'image' ? (
    <div className="file-review-file-fallback"><FileText size={54} /><h2>Não foi possível carregar a imagem</h2><p>O link pode ter expirado. Feche e abra novamente; se continuar, peça um novo envio ao time.</p>{fileUrl && <a href={fileUrl} target="_blank" rel="noreferrer"><Download size={17} /> Abrir arquivo original</a>}</div>
  ) : kind === 'pdf' && fileUrl ? (
    <PdfReviewCanvas
      url={fileUrl}
      altName={cleanName}
      currentPage={pdfPage}
      zoom={zoom}
      onDimensions={({ width, height }) => setCanvasSize((size) => size.width === width && size.height === height ? size : { width, height })}
      onNumPages={(num) => {
        setPdfNumPages(num)
      }}
      onDocLoaded={setPdfDoc}
      onTextSelect={(sel) => {
        if (sel) {
          setActiveTextSelection({ text: sel.text, point: sel.point })
        } else {
          setActiveTextSelection(null)
        }
      }}
    />
  ) : kind === 'video' && fileUrl ? (
    <SupersideVideoPlayer
      src={fileUrl}
      title={cleanName}
      poster={currentDelivery.thumbnailUrl || undefined}
      onDimensions={(width, height) => setCanvasSize({ width, height })}
    />
  ) : kind === 'copy' ? (
    <article
      ref={copyContainerRef}
      onMouseUp={handleCopyMouseUp}
      className="file-review-copy"
      style={{ position: 'relative', userSelect: 'text' }}
    >
      <header className="file-review-copy__header">
        <span>Copy para aprovação</span>
        <small>{currentDelivery.version || 'v1'}{copyWordCount ? ` · ${copyWordCount} ${copyWordCount === 1 ? 'palavra' : 'palavras'}` : ''}</small>
      </header>
      <h1>{cleanName}</h1>
      <div className="file-review-copy__content" style={{ userSelect: 'text' }}>
        {copyContent.fields.length > 0 ? copyContent.fields.map((field) => (
          <section className="file-review-copy__field" key={field.key}>
            <small>{field.label}</small>
            <div
              className="file-review-copy__rich"
              dangerouslySetInnerHTML={{ __html: field.html }}
            />
          </section>
        )) : (
          <div
            className="file-review-copy__rich"
            dangerouslySetInnerHTML={{ __html: copyContent.html || copyText }}
          />
        )}
      </div>

      {activeTextSelection && (
        <div
          className="file-review-selection-pill"
          style={{ left: `${activeTextSelection.point.x}%`, top: `${activeTextSelection.point.y}%` }}
        >
          <button
            type="button"
            onClick={() => {
              setSelectedSnippet(activeTextSelection.text)
              setPendingPoint(activeTextSelection.point)
              setActiveTextSelection(null)
              setCommentDraft('')
              requestAnimationFrame(() => inlineCommentInputRef.current?.focus())
            }}
          >
            <MessageSquare size={13} />
            Comentar este trecho
          </button>
        </div>
      )}

      {pointedComments.map((comment) => (
        <button
          key={comment.id}
          type="button"
          className={`file-review-pin${comment.resolved ? ' is-resolved' : ''}${selectedCommentId === comment.id ? ' is-selected' : ''}${hoveredCommentId === comment.id ? ' is-hovered' : ''}`}
          style={{ left: `${comment.point?.x}%`, top: `${comment.point?.y}%` }}
          onClick={(event) => { event.stopPropagation(); selectComment(comment) }}
          onMouseEnter={() => scrollCommentIntoView(comment.id)}
          onMouseLeave={() => setHoveredCommentId(null)}
          aria-label={`Comentário ${markerNumber(comment.id)}: ${comment.text}`}
        >
          <span>{markerNumber(comment.id)}</span>
        </button>
      ))}
    </article>
  ) : (
    <div className="file-review-file-fallback"><FileText size={54} /><h2>{cleanName}</h2><p>Este formato não possui visualização no navegador.</p>{fileUrl && <a href={fileUrl} target="_blank" rel="noreferrer"><Download size={17} /> Baixar arquivo para revisar</a>}</div>
  )

  return (
    <section ref={reviewPageRef} className="file-review-page" tabIndex={-1} aria-label="Revisão de entrega">
      <div className="file-review-shell" onPointerDown={(event) => {
        if (openMenu && !(event.target as Element).closest('.review-menu-anchor')) setOpenMenu(null)
      }}>
        <header className="file-review-topbar">
          <div className="file-review-topline">
            <div className="file-review-breadcrumbs">
              <strong title={isCollection ? `${collectionTitle} · ${cleanName}` : cleanName}>{isCollection ? collectionTitle : cleanName}</strong>
              <span className={`file-review-status${(isCollection ? collectionApproved : isApproved) ? ' is-approved' : isAlteracao ? ' is-alteracao' : ''}`}>{(isCollection ? collectionApproved : isApproved) ? 'Aprovado' : isAlteracao ? 'Em alteração' : 'Em revisão'}</span>
              {sortedVersions.length > 1 ? (
                <label className="file-review-select file-review-version">
                  <select
                    disabled={commentSubmitting}
                    value={currentDelivery.id}
                    onChange={(e) => {
                      const next = sortedVersions.find((item) => item.id === Number(e.target.value))
                      if (next) onDeliveryChange(next)
                    }}
                    aria-label="Versão do material"
                  >
                    {sortedVersions.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.version || `Versão ${parseVersionNum(item.version)}`}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <span className="file-review-current-version">{currentDelivery.version || `Versão ${activeVersion}`}</span>
              )}
              {currentDelivery.aiGenerated && (
                <span
                  className="file-review-ai-badge"
                  title="Contém material gerado por IA"
                  aria-label="Contém material gerado por IA"
                >
                  <Sparkles size={11} /> IA
                </span>
              )}

            </div>
            <div className="file-review-topline-actions">
              {!isAlteracao && !isApproved && totalFeedbackCount > 0 && (
                <button
                  type="button"
                  className="review-icon review-approve-action"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    whiteSpace: 'nowrap',
                    border: 0,
                    background: '#fef3c7',
                    color: '#92400e',
                  }}
                  disabled={submittingChanges || projectCompleted || commentSubmitting}
                  onClick={() => setChangesConfirmOpen(true)}
                  title="Enviar marcações e solicitar alterações para a equipe"
                >
                  <RotateCcw size={15} />
                  <span>Enviar para alteração ({totalFeedbackCount})</span>
                </button>
              )}
              {!isAlteracao && (
                <button
                  type="button"
                  className="review-icon review-approve-action"
                  disabled={approvalSubmitting || projectCompleted || commentSubmitting}
                  onClick={() => {
                    if (isCollection ? collectionApproved : isApproved) void revokeApproval()
                    else void approveDirectly()
                  }}
                  aria-label={(isCollection ? collectionApproved : isApproved) ? 'Aprovado' : projectCompleted ? 'Revisão encerrada' : isCollection ? `Aprovar ${collectionName}` : 'Marcar como aprovado'}
                  title={(isCollection ? collectionApproved : isApproved) ? 'Aprovado' : 'Aprovar entrega'}
                >
                  <CircleCheck size={17} />
                  <span>{(isCollection ? collectionApproved : isApproved) ? 'Aprovado' : 'Aprovar'}</span>
                </button>
              )}
              {(previousDelivery || nextDelivery) && (
                <div className="review-file-navigation" role="group" aria-label="Navegação entre arquivos">
                  <button className="review-icon" type="button" disabled={commentSubmitting || !previousDelivery} onClick={() => previousDelivery && onDeliveryChange(previousDelivery)} aria-label="Arquivo anterior" title="Arquivo anterior"><ArrowLeft size={17} /></button>
                  <button className="review-icon" type="button" disabled={commentSubmitting || !nextDelivery} onClick={() => nextDelivery && onDeliveryChange(nextDelivery)} aria-label="Próximo arquivo" title="Próximo arquivo"><ArrowRight size={17} /></button>
                </div>
              )}
              <button className="review-icon review-header-shortcut" type="button" onClick={onOpenProjectDesigns} disabled={commentSubmitting} aria-label="Abrir galeria de designs" title="Designs"><DesignReviewIcon name="designs" size={19} /><span>Designs</span></button>
              <button className="review-icon review-header-shortcut" type="button" onClick={onOpenProjectChat} disabled={commentSubmitting} aria-label="Abrir chat do projeto" title="Mensagens"><DesignReviewIcon name="messages" size={19} /><span>Mensagens</span></button>
              <span className="review-header-divider" />
              <div className="review-menu-anchor">
                <button className="review-icon" type="button" aria-expanded={openMenu === 'actions'} onClick={() => setOpenMenu(openMenu === 'actions' ? null : 'actions')} aria-label="Opções do arquivo" title="Opções do arquivo"><Ellipsis size={19} /></button>
                {openMenu === 'actions' && (
                  <div className="review-menu review-menu--actions">
                    {fileUrl && <>
                      <a href={fileUrl} download={cleanName} onClick={downloadFile}><Download size={15} /> Baixar {fileFormat && <small>{fileFormat}</small>}</a>
                      <a href={fileUrl} target="_blank" rel="noreferrer" onClick={() => setOpenMenu(null)}><ExternalLink size={15} /> Abrir em nova aba</a>
                    </>}
                    <button type="button" onClick={() => void shareFileLink()}><Share2 size={15} /> Compartilhar</button>
                    <button type="button" onClick={() => void copyFileLink()}><Link2 size={15} /> Copiar link</button>
                    <button type="button" disabled={!favoriteKey} onClick={toggleFileFavorite}><Bookmark size={15} fill={favorite ? 'currentColor' : 'none'} /> {favorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}</button>
                    <span className="review-action-divider" />
                    <button type="button" onClick={() => { setCommentsOpen((value) => !value); setOpenMenu(null) }}>
                      <PanelRight size={15} /> {commentsOpen ? 'Ocultar comentários' : 'Mostrar comentários'}
                    </button>
                    {!isAlteracao && !isApproved && totalFeedbackCount > 0 && (
                      <button type="button" disabled={submittingChanges || projectCompleted || commentSubmitting} onClick={() => { setOpenMenu(null); setChangesConfirmOpen(true) }}>
                        <RotateCcw size={15} /> Enviar para alteração
                      </button>
                    )}
                  </div>
                )}
              </div>
              <button type="button" onClick={onClose} className="review-icon" aria-label="Fechar revisão" title="Fechar revisão (Esc)"><X size={19} /></button>
            </div>
          </div>
          <div className="review-secondary">
            {hasRail && (
              <button className="review-icon review-thumbnails-toggle" type="button" aria-pressed={railVisible} onClick={() => setRailVisible((value) => !value)} title="Miniaturas" aria-label="Alternar miniaturas">
                <DesignReviewIcon name="pages" />
              </button>
            )}
              {isCollection && activeCollectionItem && (
                <div className="file-review-collection-nav" role="group" aria-label={`Navegação ${collectionName === 'carrossel' ? 'do' : 'da'} ${collectionName}`}>
                  <span title={cleanName}><strong>{activeCollectionItem.label}</strong><small>{collectionIndex + 1} de {collectionItems.length} · {approvedCollectionCount} aprovados</small></span>
                </div>
              )}

              {!isCollection && kind === 'pdf' && pdfNumPages > 1 && (
                <div className="file-review-pdf-page-controls" role="group" aria-label="Navegação do PDF">
                  <button type="button" onClick={() => openPdfPage(pdfPage - 1)} disabled={commentSubmitting || pdfPage <= 1} aria-label="Página anterior"><ChevronLeft size={16} /></button>
                  <span className="file-review-pdf-page-label">Pág. <b>{pdfPage}</b> / {pdfNumPages}</span>
                  <button type="button" onClick={() => openPdfPage(pdfPage + 1)} disabled={commentSubmitting || pdfPage >= pdfNumPages} aria-label="Próxima página"><ChevronRight size={16} /></button>
                </div>
              )}
          </div>
        </header>

        {hasRail && railVisible && (
          <aside className="file-review-rail" aria-label={isCollection ? 'Miniaturas da coleção' : 'Miniaturas do arquivo'}>
            <div className="file-review-rail-list">
              {isCollection ? collectionItems.map((item, index) => (
                <button type="button" key={item.delivery.id} disabled={commentSubmitting} className={`file-review-rail-page${index === collectionIndex ? ' active' : ''}`} aria-current={index === collectionIndex ? 'true' : undefined} onClick={() => onDeliveryChange(item.delivery)} title={item.label}>
                  {(item.delivery.thumbnailUrl || item.delivery.fileUrl) ? <img src={item.delivery.thumbnailUrl || item.delivery.fileUrl || ''} alt="" /> : <FileText size={24} />}
                  <span>{item.label}</span>
                </button>
              )) : kind === 'pdf' ? Array.from({ length: pdfNumPages }, (_, index) => index + 1).map((pageNum) => (
                <button type="button" key={pageNum} disabled={commentSubmitting} className={`file-review-rail-page${pageNum === pdfPage ? ' active' : ''}`} aria-current={pageNum === pdfPage ? 'page' : undefined} onClick={() => openPdfPage(pageNum)} title={`Página ${pageNum}`}>
                  <PdfPageThumb pdfDoc={pdfDoc} pageNum={pageNum} />
                  <span>Página {pageNum}</span>
                </button>
              )) : (
                <div className="file-review-rail-page active">{fileUrl && !fileLoadError ? <img src={fileUrl} alt="" /> : <FileText size={24} />}<span>1</span></div>
              )}
            </div>
          </aside>
        )}

        <div ref={artStageRef} className={`file-review-art-stage${isCollection || (kind === 'pdf' && pdfNumPages > 1) ? ' has-page-nav' : ''}${railVisible && hasRail ? ' has-rail' : ''}${commentsOpen ? ' has-comments' : ''} is-${effectiveTool}${isPanning ? ' is-panning' : ''}`}>
          <div
            className={`file-review-art file-review-art--v${activeVersion}`}
            ref={artRef}
            style={{ width: canvasSize.width * zoom / 100, height: canvasSize.height * zoom / 100 }}
            onPointerDown={supportsCanvas ? beginArtInteraction : undefined}
            onPointerMove={supportsCanvas ? continueArtInteraction : undefined}
            onPointerUp={supportsCanvas ? finishArtInteraction : undefined}
            onPointerCancel={() => {
              panStartRef.current = null
              setIsPanning(false)
              setDraftAnnotation(null)
            }}
            onKeyDown={(event) => {
              if (event.target !== event.currentTarget) return
              if (event.key !== 'Enter' || !canComment || commentSubmitting) return
              if (effectiveTool === 'point') {
                event.preventDefault()
                setPendingPoint({ x: 50, y: 50 })
                requestAnimationFrame(() => inlineCommentInputRef.current?.focus())
              } else if (effectiveTool === 'text') {
                event.preventDefault()
                setTextEditor({ point: { x: 50, y: 50 }, value: '' })
                requestAnimationFrame(() => textInputRef.current?.focus())
              }
            }}
            role={supportsCanvas ? 'application' : 'document'}
            tabIndex={0}
            aria-label={supportsCanvas ? 'Imagem em revisão. Use a barra de ferramentas para comentar ou desenhar.' : `${typeLabel} em revisão`}
            title={currentDelivery.name}
          >
            {deliveryContent}
            {supportsCanvas && <svg className="file-review-annotation-layer" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              {visibleAnnotations.filter((annotation) => annotation.type !== 'text').map(renderAnnotation)}
              {pageAnnotations.filter((annotation) => annotation.type !== 'text').map((annotation) => (
                <g key={annotation.id} className={effectiveTool === 'erase' && !commentSubmitting ? 'review-erasable' : undefined} onPointerDown={(event) => {
                  if (effectiveTool !== 'erase' || commentSubmitting) return
                  event.stopPropagation()
                  dispatchAnnotation({ type: 'remove', id: annotation.id })
                }}>{renderAnnotation(annotation)}</g>
              ))}
              {draftAnnotation && renderAnnotation(draftAnnotation)}
            </svg>}
            {supportsCanvas && [...visibleAnnotations, ...pageAnnotations].filter((annotation): annotation is TextAnnotation => annotation.type === 'text').map(renderAnnotation)}
            {supportsCanvas && pointedComments.map((comment) => (
              <button
                type="button"
                className={`file-review-pin${comment.resolved ? ' is-resolved' : ''}${selectedCommentId === comment.id ? ' is-selected' : ''}${hoveredCommentId === comment.id ? ' is-hovered' : ''}`}
                style={{ left: `${comment.point?.x}%`, top: `${comment.point?.y}%` }}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => { event.stopPropagation(); selectComment(comment) }}
                onMouseEnter={() => scrollCommentIntoView(comment.id)}
                onMouseLeave={() => setHoveredCommentId(null)}
                aria-label={`Comentário ${markerNumber(comment.id)}: ${comment.text}`}
                key={comment.id}
              >
                <span>{markerNumber(comment.id)}</span>
              </button>
            ))}
            {supportsCanvas && activeTextSelection && (
              <div
                className="file-review-selection-pill"
                style={{ left: `${activeTextSelection.point.x}%`, top: `${activeTextSelection.point.y}%` }}
              >
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation()
                    if (!canComment || commentSubmitting) return
                    chooseTool('point')
                    setSelectedSnippet(activeTextSelection.text)
                    setPendingPoint(activeTextSelection.point)
                    setActiveTextSelection(null)
                    setCommentDraft('')
                    requestAnimationFrame(() => inlineCommentInputRef.current?.focus())
                  }}
                >
                  <MessageSquare size={13} />
                  Comentar este trecho
                </button>
              </div>
            )}
            {supportsCanvas && !projectCompleted && pendingPoint && <span className="file-review-pin is-pending" style={{ left: `${pendingPoint.x}%`, top: `${pendingPoint.y}%` }}><span>{allVersionPointedComments.length + 1}</span></span>}

            {!projectCompleted && textEditor && <form className={`file-review-text-editor${textEditor.point.x > 72 ? ' is-left' : ''}`} style={{ left: `${textEditor.point.x}%`, top: `${textEditor.point.y}%`, color: inkColor }} onPointerDown={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()} onSubmit={submitTextAnnotation}>
              <input ref={textInputRef} value={textEditor.value} onChange={(event) => setTextEditor({ ...textEditor, value: event.target.value })} placeholder="Digite a orientação" aria-label="Texto na arte" />
              <button type="submit" disabled={!textEditor.value.trim()}>Adicionar</button>
              <button type="button" onClick={() => setTextEditor(null)} aria-label="Cancelar texto"><X size={17} /></button>
            </form>}
          </div>


        </div>

        {supportsCanvas && (
          <div className="review-zoom-dock" role="group" aria-label="Zoom">
            <button className="review-icon" type="button" disabled={zoom <= 1} onClick={() => { setFitToStage(false); setZoom(Math.max(1, Math.min(zoom - 1, Math.round(zoom / 1.25)))) }} aria-label="Reduzir zoom" title="Reduzir zoom"><Minus size={16} /></button>
            <button className="review-zoom-value" type="button" onClick={() => { setFitToStage(true); artStageRef.current?.scrollTo(0, 0) }} aria-label={`Ajustar à tela, zoom atual ${zoom}%`} title="Ajustar à tela">{zoom}%</button>
            <button className="review-icon" type="button" disabled={zoom >= 400} onClick={() => { setFitToStage(false); setZoom(Math.min(400, Math.max(zoom + 1, Math.round(zoom * 1.25)))) }} aria-label="Aumentar zoom" title="Aumentar zoom"><Plus size={16} /></button>
          </div>
        )}

        <div className={`review-dock${commentsOpen ? ' has-comments' : ''}`}>
          {canComment && (pendingPoint || generalComposerOpen || (annotationComposerOpen && pageAnnotations.length > 0)) && (
            <form className={`review-composer${pendingPoint ? ' review-composer--point' : ''}`} style={pendingPoint && pointComposerPosition ? pointComposerPosition : undefined} onSubmit={addComment}>
              {selectedSnippet && <blockquote>{selectedSnippet}</blockquote>}
              <textarea
                ref={pendingPoint ? inlineCommentInputRef : commentInputRef}
                value={commentDraft}
                onChange={(event) => setCommentDraft(event.target.value)}
                placeholder={pendingPoint ? 'Comente neste ponto…' : annotationComposerOpen ? 'O que deve mudar aqui?' : 'Comente sobre o arquivo…'}
                aria-label={pendingPoint ? 'Comentário neste ponto' : 'Novo comentário'}
                readOnly={commentSubmitting}
              />
              <button className="review-icon review-composer-close" type="button" onClick={closeComposer} disabled={commentSubmitting} aria-label="Cancelar comentário" title="Cancelar comentário"><X size={15} /></button>
              <footer>
                <div className="review-composer-format" role="group" aria-label="Formatar comentário">
                  <button className="review-icon" type="button" disabled={commentSubmitting} onClick={() => insertCommentText((text) => `**${text || 'texto'}**`)} aria-label="Negrito" title="Negrito"><Bold size={15} /></button>
                  <button className="review-icon" type="button" disabled={commentSubmitting} onClick={() => insertCommentText((text) => `*${text || 'texto'}*`)} aria-label="Itálico" title="Itálico"><Italic size={15} /></button>
                  <button className="review-icon" type="button" disabled={commentSubmitting} onClick={() => insertCommentText((text) => (text || 'Item').split('\n').map((line) => `• ${line}`).join('\n'))} aria-label="Lista" title="Lista"><List size={16} /></button>
                  <div className="review-menu-anchor">
                    <button className="review-icon" type="button" disabled={commentSubmitting} aria-expanded={openMenu === 'emoji'} onClick={() => setOpenMenu(openMenu === 'emoji' ? null : 'emoji')} aria-label="Inserir emoji" title="Inserir emoji"><Smile size={16} /></button>
                    {openMenu === 'emoji' && <div className="review-menu review-menu--emoji">{['👍', '👏', '🙌', '✨', '❤️'].map((emoji) => <button type="button" key={emoji} onClick={() => { insertCommentText((text) => text + emoji); setOpenMenu(null) }}>{emoji}</button>)}</div>}
                  </div>
                </div>
                <button type="submit" disabled={!commentDraft.trim() || commentSubmitting} aria-label="Enviar comentário" title="Enviar comentário"><ArrowUp size={17} /></button>
              </footer>
            </form>
          )}

          {canComment && brushOpen && (
            <div className="review-tool-dock review-tool-dock--markup" role="toolbar" aria-label="Opções de marcação">
              <div className="review-menu-anchor">
                <button className="review-icon" type="button" aria-expanded={openMenu === 'color'} onClick={() => setOpenMenu(openMenu === 'color' ? null : 'color')} aria-label="Cor da anotação" title="Cor da anotação"><i className="review-swatch" style={{ background: inkColor }} /></button>
                {openMenu === 'color' && <div className="review-menu" role="group" aria-label="Cores da anotação">{annotationColors.map((color) => <button type="button" key={color.value} aria-pressed={inkColor === color.value} onClick={() => { setInkColor(color.value); setOpenMenu(null) }}><i className="review-swatch" style={{ background: color.value }} />{color.name}</button>)}</div>}
              </div>
              <div className="review-menu-anchor">
                <button className="review-icon" type="button" aria-expanded={openMenu === 'width'} onClick={() => setOpenMenu(openMenu === 'width' ? null : 'width')} aria-label={`Espessura ${strokeWidth} pixels`} title="Espessura da linha"><AlignJustify size={17} /></button>
                {openMenu === 'width' && <div className="review-menu" role="group" aria-label="Espessuras da linha">{strokeWidths.map((width) => <button type="button" key={width} aria-pressed={strokeWidth === width} onClick={() => { setStrokeWidth(width); setOpenMenu(null) }}><i style={{ height: width }} />{width} px</button>)}</div>}
              </div>
              <span className="review-tool-divider" />
              <button className="review-icon" type="button" onClick={() => chooseTool('draw')} aria-pressed={activeTool === 'draw'} aria-label="Desenho livre" title="Desenho livre"><DesignReviewIcon name="pencil" size={17} /></button>
              <button className="review-icon" type="button" onClick={() => chooseTool('erase')} aria-pressed={activeTool === 'erase'} aria-label="Apagar marcação do rascunho" title="Apagar marcação do rascunho"><Delete size={17} /></button>
              <button className="review-icon" type="button" onClick={() => chooseTool('rectangle')} aria-pressed={activeTool === 'rectangle'} aria-label="Destacar área" title="Destacar área"><Square size={17} /></button>
              <button className="review-icon" type="button" onClick={() => chooseTool('arrow')} aria-pressed={activeTool === 'arrow'} aria-label="Adicionar seta" title="Adicionar seta"><ArrowUpRight size={18} /></button>
              <button className="review-icon" type="button" onClick={() => chooseTool('text')} aria-pressed={activeTool === 'text'} aria-label="Adicionar texto" title="Adicionar texto"><Type size={17} /></button>
              <span className="review-tool-divider" />
              <button className="review-icon" type="button" onClick={() => { dispatchAnnotation({ type: 'undo' }); setAnnotationComposerOpen(true) }} disabled={commentSubmitting || annotationHistory.index === 0} aria-label="Desfazer anotação" title="Desfazer"><Undo2 size={17} /></button>
              <button className="review-icon" type="button" onClick={() => { dispatchAnnotation({ type: 'redo' }); setAnnotationComposerOpen(true) }} disabled={commentSubmitting || annotationHistory.index === annotationHistory.snapshots.length - 1} aria-label="Refazer anotação" title="Refazer"><Redo2 size={17} /></button>
            </div>
          )}

          {canComment ? (
            <div className="review-tool-dock" role="toolbar" aria-label="Ferramentas de anotação">
              {supportsCanvas && <>
                <button className="review-icon" type="button" onClick={() => chooseTool('pan')} aria-pressed={effectiveTool === 'pan'} aria-label="Mover arquivo" title="Mover arquivo"><DesignReviewIcon name="hand" /></button>
                <span className="review-tool-divider" />
                <button className="review-icon" type="button" onClick={() => chooseTool('point')} aria-pressed={effectiveTool === 'point'} aria-label="Comentário pontual" title="Fixar comentário (C)"><DesignReviewIcon name="pointComment" size={19} /></button>
              </>}
              <button className="review-icon" type="button" onClick={() => chooseTool('general')} aria-pressed={generalComposerOpen} aria-label={supportsCanvas ? 'Comentário geral' : 'Comentar entrega'} title="Comentar o arquivo"><DesignReviewIcon name="fileComment" /></button>
              {supportsCanvas && <button className="review-icon" type="button" onClick={toggleBrushTools} aria-expanded={brushOpen} aria-pressed={brushOpen} aria-label="Ferramentas de marcação" title="Desenhar e marcar"><DesignReviewIcon name="pencil" /></button>}
            </div>
          ) : projectCompleted && <div className="file-review-review-closed" role="status"><LockKeyhole size={16} /> Projeto concluído · revisão encerrada</div>}
        </div>

        <aside className="file-review-comments" ref={commentsPanelRef} hidden={!commentsOpen} aria-label="Comentários da entrega">
          <div className="file-review-filters"><button type="button" className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>Todos</button><button type="button" className={filter === 'open' ? 'active' : ''} onClick={() => setFilter('open')}>Aberto</button><button type="button" className={filter === 'resolved' ? 'active' : ''} onClick={() => setFilter('resolved')}>Resolvido</button></div>
          <div className="file-review-comment-list">
            {reviewLoading && <p className="file-review-comments-empty">Carregando comentários...</p>}
            {!reviewLoading && visibleComments.map((comment) => {
              const annotation = comment.annotationId ? annotations.find((item) => item.id === comment.annotationId) : undefined
              const number = comment.point ? markerNumber(comment.id) : 0
              const parsed = parseQuotedSnippet(comment.text)
              const isHovered = hoveredCommentId === comment.id
              return (
                <article
                  id={`review-comment-${comment.id}`}
                  className={`${comment.resolved ? 'is-resolved ' : ''}${selectedCommentId === comment.id ? 'is-selected ' : ''}${isHovered ? 'is-hovered' : ''}`}
                  key={comment.id}
                  onClick={() => selectComment(comment)}
                  onMouseEnter={() => setHoveredCommentId(comment.id)}
                  onMouseLeave={() => setHoveredCommentId(null)}
                >
                  <header>
                    <span>
                      {number > 0 && <b className="file-review-comment-number">{number}</b>}
                      <img src={figmaAsset('design_review.imgEllipse24')} alt="" />
                      <strong>{comment.author}</strong>
                    </span>
                    {!projectCompleted && !isAlteracao && (
                      <span>
                        <button type="button" onClick={() => void toggleResolved(comment.id)} aria-label={comment.resolved ? 'Reabrir comentário' : 'Resolver comentário'}><img src={figmaAsset('design_review.imgGroup2')} alt="" /></button>
                      </span>
                    )}
                  </header>
                  <time>{comment.time}</time>
                  {(comment.point || annotation || (kind === 'pdf' && comment.page)) && (
                    <span className="file-review-comment-kind">
                      {comment.point
                        ? `Marcação ${number}${kind === 'pdf' && comment.page ? ` · Pág. ${comment.page}` : ''}`
                        : annotation
                        ? `${annotationLabel(annotation)}${kind === 'pdf' && (comment.page || annotation?.page) ? ` · Pág. ${comment.page || annotation?.page}` : ''}`
                        : `Pág. ${comment.page}`}
                    </span>
                  )}
                  {parsed.snippet && (
                    <div className="file-review-comment-snippet">
                      <span>“{parsed.snippet}”</span>
                    </div>
                  )}
                  <p>{parsed.cleanText.split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*)/).map((part, index) => (
                    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? <strong key={index}>{part.slice(2, -2)}</strong>
                      : part.startsWith('*') && part.endsWith('*') && part.length > 2 ? <em key={index}>{part.slice(1, -1)}</em> : part
                  ))}</p>
                </article>
              )
            })}
            {!reviewLoading && visibleComments.length === 0 && <p className="file-review-comments-empty">Nenhum comentário nesta versão.</p>}
          </div>

        </aside>
      </div>
      {changesConfirmOpen && (
        <div className="file-review-feedback-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !submittingChanges) setChangesConfirmOpen(false) }}>
          <form className="file-review-feedback" role="dialog" aria-modal="true" aria-labelledby="changes-feedback-title" onSubmit={submitChangesRequest}>
            <header>
              <div>
                <span style={{ color: '#d9651a' }}>Solicitar alterações</span>
                <h2 id="changes-feedback-title">Enviar anotações para o criativo?</h2>
                <p>
                  {visibleComments.length + visibleAnnotations.length > 0
                    ? `Você fez ${visibleComments.length + visibleAnnotations.length} apontamentos nesta versão (${currentDelivery.version || `Versão ${activeVersion}`}).`
                    : `Solicitar revisão para a entrega atual (${currentDelivery.version || `Versão ${activeVersion}`}).`}
                </p>
              </div>
              <button type="button" disabled={submittingChanges} onClick={() => setChangesConfirmOpen(false)} aria-label="Fechar"><X size={20} /></button>
            </header>

            <div style={{ background: '#fff9f5', border: '1px solid #ffd6b3', borderRadius: 10, padding: '12px 16px', fontSize: 13, color: '#993f10', lineHeight: '18px' }}>
              <strong>O que acontecerá:</strong>
              <ul style={{ margin: '6px 0 0 16px', padding: 0 }}>
                <li>A tarefa mudará para o status <b>Alteração</b>.</li>
                <li>Subirá automaticamente uma nova versão sem limite (<b>Versão {activeVersion + 1}</b>).</li>
                <li>O time criativo receberá suas anotações para ajustar os materiais.</li>
              </ul>
            </div>

            <label>
              <span>Instruções adicionais ou resumo dos ajustes <small>Opcional</small></span>
              <textarea
                value={changeNotes}
                maxLength={2000}
                onChange={(event) => setChangeNotes(event.target.value)}
                placeholder="Conte detalhadamente o que precisa ser ajustado..."
              />
              <small>{changeNotes.length}/2000</small>
            </label>

            {changesError && <p className="file-review-feedback__error">{changesError}</p>}

            <footer>
              <button type="button" className="secondary-button" disabled={submittingChanges} onClick={() => setChangesConfirmOpen(false)}>
                Continuar revisando
              </button>
              <button type="submit" className="primary-button" style={{ background: '#ff7a45', borderColor: '#ff7a45' }} disabled={submittingChanges}>
                {submittingChanges ? 'Enviando anotações...' : 'Confirmar e enviar alterações'}
              </button>
            </footer>
          </form>
        </div>
      )}
      {approvalFeedbackOpen && <div className="file-review-feedback-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !approvalSubmitting) setApprovalFeedbackOpen(false) }}>
        <form className="file-review-feedback" role="dialog" aria-modal="true" aria-labelledby="approval-feedback-title" onSubmit={submitApprovalFeedback}>
          <header><div><span>{isCollection ? `Aprovar ${collectionName}` : 'Aprovar tarefa'}</span><h2 id="approval-feedback-title">Como você avalia esta entrega?</h2><p>{isCollection ? `A aprovação vale para os ${collectionItems.length} itens deste conjunto.` : 'Sua nota ajuda o time a entender o que funcionou e a melhorar as próximas entregas.'}</p></div><button type="button" disabled={approvalSubmitting} onClick={() => setApprovalFeedbackOpen(false)} aria-label="Fechar avaliação"><X size={20} /></button></header>
          <fieldset><legend>Nota da entrega <b>Obrigatório</b></legend><div className="file-review-feedback__stars" onMouseLeave={() => setHoveredRating(0)}>{[1, 2, 3, 4, 5].map((rating) => <button type="button" key={rating} className={rating <= (hoveredRating || approvalRating) ? 'active' : ''} onMouseEnter={() => setHoveredRating(rating)} onFocus={() => setHoveredRating(rating)} onBlur={() => setHoveredRating(0)} onClick={() => { setApprovalRating(rating); setApprovalError('') }} aria-label={`${rating} ${rating === 1 ? 'estrela' : 'estrelas'}`} aria-pressed={approvalRating === rating}><Star size={30} fill="currentColor" /></button>)}</div><p>{approvalRating ? ['', 'Muito abaixo do esperado', 'Abaixo do esperado', 'Atendeu ao esperado', 'Muito boa', 'Excelente entrega'][approvalRating] : 'Selecione de 1 a 5 estrelas'}</p></fieldset>
          <label><span>Comentário <small>Opcional</small></span><textarea value={approvalComment} maxLength={2000} onChange={(event) => setApprovalComment(event.target.value)} placeholder="Conte o que mais gostou ou o que podemos melhorar nas próximas entregas..." /><small>{approvalComment.length}/2000</small></label>
          {approvalError && <p className="file-review-feedback__error">{approvalError}</p>}
          <footer><button type="button" className="secondary-button" disabled={approvalSubmitting} onClick={() => setApprovalFeedbackOpen(false)}>Voltar</button><button type="submit" className="primary-button" disabled={!approvalRating || approvalSubmitting}>{approvalSubmitting ? 'Enviando...' : 'Aprovar e enviar avaliação'}</button></footer>
        </form>
      </div>}
    </section>
  )
}

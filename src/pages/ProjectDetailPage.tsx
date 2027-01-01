import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowUp,
  Ellipsis,
  FolderPlus,
  Share2,
  Upload,
  X,
  Bookmark,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  ChevronRight,
  Circle,
  CircleDot,
  Download,
  ExternalLink,
  Eye,
  FileText,
  FileVideo,
  Flag,
  Hash,
  Image as ImageIcon,
  Link2,
  MessageSquareText,
  Mic,
  PanelRight,
  Play,
  Plus,
  Rocket,
  RotateCcw,
  Send,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react'
import { useApp } from '../AppContext'
import { figmaAsset } from '../assets/figma'
import { DesignReviewPage, type ReviewCollectionItem } from '../components/DesignReviewPage'
import { FilePreviewModal, type PreviewableFile } from '../components/FilePreviewModal'
import { ProjectPlanApprovalCard } from '../components/ProjectPlanApprovalCard'
import { ProjectDialog, ProjectInvite, ProjectMenu } from '../components/ProjectControls'
import { ProjectClosureCard } from '../components/ProjectClosureFlow'
import { useSpeechToText } from '../components/briefStudio/useSpeechToText'
import { projectPath, toSixDigitProjectId } from '../utils/projectSlug'
import { statusToneFor } from '../components/StatusPill'
import { api, resolveStorageUrl, type BrandKitFolder, type DesignSummary, type ProjectBriefingSummary, type ProjectFileSummary } from '../services/api'
import { socket, type SocketEventPayload } from '../services/socket'
import type { Project, ProjectTask, TaskBriefing } from '../types'
import { designFavoriteKey, readDesignFavorite } from '../utils/designFavorites'
import { downloadProjectArchive, downloadProjectFile, type ProjectDownload } from '../utils/projectDownloads'
import { parseCopyContent } from '../utils/copyContent'

void 0; const _unusedMessageTools = [
  { asset: 'messages.imgOcticonBold16' as const, label: 'Negrito' },
  { asset: 'messages.imgTablerItalic' as const, label: 'Itálico' },
  { asset: 'messages.imgMaterialSymbolsListRounded' as const, label: 'Lista' },
  { asset: 'messages.imgLineMdLink' as const, label: 'Adicionar link' },
  { asset: 'messages.imgGroup2' as const, label: 'Emoji' },
  { asset: 'messages.imgIconamoonAttachmentFill' as const, label: 'Anexar arquivo' },
  { asset: 'messages.imgGroup3' as const, label: 'Mencionar pessoa' },
]

const getBaseMaterialName = (rawName?: string | null): string => {
  if (!rawName) return ''
  let name = cleanDecodedText(rawName).toLowerCase().trim()
  const dotIndex = name.lastIndexOf('.')
  const ext = dotIndex > 0 ? name.slice(dotIndex) : ''
  const stem = dotIndex > 0 ? name.slice(0, dotIndex) : name
  const cleanStem = stem
    .replace(/[\s\-_]+(?:\d+\s*[\-_]\s*)*(?:v|vers[aã]o)\s*\d+$/i, '')
    .replace(/\s*[\(\[](?:v|vers[aã]o)\s*\d+[\)\]]$/i, '')
    .trim()
  return cleanStem + ext
}

const cleanDecodedText = (text?: string | null): string => {
  if (!text) return ''
  try {
    return decodeURIComponent(text)
  } catch {
    return text
  }
}

const formatProjectDeadline = (value?: string | null): string => {
  if (!value || value === 'A definir') return 'Prazo a definir'
  if (value.toLowerCase() === 'hoje') return 'Hoje'
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value)
  if (!Number.isNaN(date.getTime()) && (value.includes('-') || value.includes('T'))) {
    const today = new Date()
    const isSameDay = date.getDate() === today.getDate() && date.getMonth() === today.getMonth() && date.getFullYear() === today.getFullYear()
    const dateLabel = isSameDay ? 'Hoje' : new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' }).format(date).replace('.', '')
    const timeLabel = value.includes('T') ? `, ${new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(date)}` : ''
    return `${dateLabel}${timeLabel}`
  }
  return value
}

const validDate = (value?: string) => {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function OverviewTimeline({ project, tasks, designs }: { project: Project; tasks: ProjectTask[]; designs: DesignSummary[] }) {
  const [dayOffset, setDayOffset] = useState(0)
  const createdAt = validDate(project.createdAt) || new Date()
  const parsedDeadline = validDate(project.deadline) || new Date(createdAt.getTime() + 14 * 24 * 60 * 60 * 1000)

  const formatTimeShort = (d: Date) =>
    d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

  const formatMonthUpper = (d: Date) =>
    d.toLocaleDateString('pt-BR', { month: 'long' }).toUpperCase()

  const formatWeekday = (d: Date) => {
    const raw = d.toLocaleDateString('pt-BR', { weekday: 'long' }).split('-')[0]
    return raw.charAt(0).toUpperCase() + raw.slice(1)
  }

  const windowDays = useMemo(() => {
    return Array.from({ length: 4 }, (_, i) => {
      const d = new Date(createdAt)
      d.setHours(0, 0, 0, 0)
      d.setDate(d.getDate() + dayOffset + i)
      return d
    })
  }, [createdAt, dayOffset])

  const startMilestones = useMemo(() => {
    const list: Array<{ time: string; label: string }> = [
      { time: formatTimeShort(createdAt), label: 'Projeto criado' },
      { time: formatTimeShort(new Date(createdAt.getTime() + 2 * 60 * 1000)), label: 'Briefing enviado' },
    ]
    if (project.status !== 'Rascunho') {
      list.push({
        time: formatTimeShort(new Date(createdAt.getTime() + 30 * 60 * 1000)),
        label: 'Projeto iniciado',
      })
    }
    return list
  }, [createdAt, project.status])

  const totalTasks = tasks.length
  const doneTasks = tasks.filter((t) => t.status === 'Concluído').length
  const progressPct = project.status === 'Concluído'
    ? 100
    : Math.max(18, Math.min(88, totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : (project.progress || 22)))

  const deliveryCount = designs.length

  return (
    <section className="ss-timeline" aria-label="Cronograma do projeto">
      <h2 className="ss-timeline__heading">Cronograma</h2>

      <div className="ss-timeline__grid">
        {/* Left 4-day scrollable window */}
        <div className="ss-timeline__days">
          <div className="ss-timeline__day-headers">
            {windowDays.map((day, idx) => {
              const showMonth = idx === 0 || day.getDate() === 1
              return (
                <div key={day.toISOString()} className="ss-timeline__day-col">
                  <span className="ss-timeline__month">{showMonth ? formatMonthUpper(day) : '\u00A0'}</span>
                  <div className="ss-timeline__day-label">
                    <strong>{day.getDate()}</strong>
                    <span>{formatWeekday(day)}</span>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Track line with Flag node + active dark-green progress bar + thin sage line */}
          <div className="ss-timeline__track">
            {dayOffset === 0 && (
              <span className="ss-timeline__node" title="Início do projeto">
                <Flag size={12} strokeWidth={2.2} />
              </span>
            )}
            <div className="ss-timeline__bar-rail">
              <div
                className="ss-timeline__bar-fill"
                style={{ width: `${dayOffset === 0 ? Math.min(progressPct, 36) : 0}%` }}
              />
            </div>
          </div>

          {/* Milestone Event Cards stacked under Day 1 */}
          <div className="ss-timeline__events-row">
            {dayOffset === 0 ? (
              <div className="ss-timeline__event-stack">
                {startMilestones.map((ev) => (
                  <div key={ev.label} className="ss-timeline__event-card">
                    <strong>{ev.time}</strong>
                    <span>{ev.label}</span>
                  </div>
                ))}
                {deliveryCount > 0 && (
                  <div className="ss-timeline__event-card">
                    <strong>{deliveryCount} arq.</strong>
                    <span>Designs entregues</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="ss-timeline__event-stack" />
            )}
          </div>
        </div>

        {/* Middle Scroll-Right Chevron */}
        <div className="ss-timeline__chevron-col">
          <button
            type="button"
            className="ss-timeline__chevron-btn"
            title={dayOffset > 0 ? 'Voltar ao início do cronograma' : 'Avançar dias no cronograma'}
            aria-label="Navegar no cronograma"
            onClick={() => setDayOffset((d) => (d >= 4 ? 0 : d + 2))}
          >
            <ChevronRight size={16} strokeWidth={1.8} />
          </button>
        </div>

        {/* Right Pinned Deadline Column */}
        <div className="ss-timeline__deadline">
          <div className="ss-timeline__day-col">
            <span className="ss-timeline__month">{formatMonthUpper(parsedDeadline)}</span>
            <div className="ss-timeline__day-label">
              <strong>{parsedDeadline.getDate()}</strong>
              <span>{formatWeekday(parsedDeadline)}</span>
            </div>
          </div>

          <div className="ss-timeline__track ss-timeline__track--deadline">
            <div className="ss-timeline__bar-rail is-short" />
            <span className="ss-timeline__node" title="Prazo do projeto">
              <Rocket size={12} strokeWidth={2.2} />
            </span>
          </div>

          <div className="ss-timeline__events-row">
            <div className="ss-timeline__event-stack">
              <div className="ss-timeline__event-card">
                <strong>{formatTimeShort(parsedDeadline)}</strong>
                <span>Prazo do projeto</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function ProjectBriefing({
  project,
  briefing,
  files,
  onDuplicate,
  onPreviewFile,
}: {
  project: Project
  briefing: ProjectBriefingSummary | null
  files: ProjectFileSummary[]
  onDuplicate: () => void
  onPreviewFile?: (file: ProjectFileSummary) => void
}) {
  if (!briefing) return <article className="project-briefing-card project-briefing-card--empty"><header><div><h2>Briefing do projeto</h2><p>O briefing ainda não foi disponibilizado.</p></div></header></article>
  const links = (briefing.creativeDirection || []).filter((item) => item.startsWith('Referência: ')).map((item) => item.replace('Referência: ', ''))
  const directions = (briefing.creativeDirection || []).filter((item) => !item.startsWith('Referência: '))
  const briefingFiles = files.filter((file) => file.category === 'briefing')
  return (
    <article className="project-briefing-card">
      <header>
        <div>
          <h2>Briefing do projeto</h2>
          <p>{formatProjectDeadline(briefing.deliveryDate || project.deadline)} <b>•</b> {briefing.creditsEstimated} créditos estimados <b>•</b> {briefing.estimatedHours} horas úteis</p>
        </div>
        <button onClick={onDuplicate}>Duplicar briefing</button>
      </header>
      <img className="project-briefing-divider" src={figmaAsset('overview.imgLine29')} alt="" />
      <section>
        <h3>Visão geral do projeto</h3>
        <p style={{ whiteSpace: 'pre-line', lineHeight: 1.65 }}>{briefing.overview || project.description}</p>
      </section>
      <section><h3>Pedido</h3><p>{briefing.objective}</p>{briefing.audience && <p><strong>Público:</strong> {briefing.audience}</p>}{briefing.tone && <p><strong>Tom:</strong> {briefing.tone}</p>}</section>
      {briefing.deliverables?.length > 0 && <section><h3>Entregáveis</h3><ol>{briefing.deliverables.map((item) => <li key={item}>{item}</li>)}</ol></section>}
      {briefing.formats?.length > 0 && <section><h3>Formatos</h3><ol>{briefing.formats.map((item) => <li key={item}>{item}</li>)}</ol></section>}
      {directions.length > 0 && <section><h3>Direção criativa</h3><ol>{directions.map((item) => <li key={item}>{item}</li>)}</ol></section>}
      {(links.length > 0 || briefingFiles.length > 0) && (
        <section className="project-briefing-references">
          <h3>Referências</h3>
          {links.length > 0 && (
            <div className="project-briefing-links">
              {links.map((link) => (
                <a href={link} target="_blank" rel="noreferrer" key={link} className="project-briefing-link-pill" title={link}>
                  <ExternalLink size={13} />
                  <span>{link}</span>
                </a>
              ))}
            </div>
          )}
          {briefingFiles.length > 0 && (
            <div className="project-briefing-files-grid">
              {briefingFiles.map((file) => {
                const isImage = file.contentType.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg)$/i.test(file.name)
                const ext = file.name.split('.').pop()?.toUpperCase() || 'ARQ'
                const resolvedUrl = resolveStorageUrl(file.fileUrl)
                return (
                  <div key={file.id} className="project-briefing-file-item">
                    <div
                      className="project-briefing-file-thumb"
                      onClick={() => onPreviewFile?.(file)}
                      role="button"
                      tabIndex={0}
                      title={`Visualizar ${file.name}`}
                    >
                      {isImage ? (
                        <img src={resolvedUrl} alt={file.name} />
                      ) : (
                        <span className="project-briefing-file-badge">{ext}</span>
                      )}
                      <div className="project-briefing-file-thumb-overlay">
                        <Eye size={14} />
                      </div>
                    </div>
                    <div className="project-briefing-file-info" onClick={() => onPreviewFile?.(file)} role="button" tabIndex={0}>
                      <span className="project-briefing-file-name" title={file.name}>{cleanDecodedText(file.name)}</span>
                      <small>{Math.max(1, Math.round(file.sizeBytes / 1024))} KB</small>
                    </div>
                    <div className="project-briefing-file-actions">
                      <button
                        type="button"
                        className="project-briefing-file-btn"
                        onClick={() => onPreviewFile?.(file)}
                        title="Abrir visualização"
                        aria-label={`Visualizar ${file.name}`}
                      >
                        <Eye size={14} />
                      </button>
                      <a
                        href={resolvedUrl}
                        target="_blank"
                        rel="noreferrer"
                        download={file.name}
                        className="project-briefing-file-btn"
                        title="Baixar arquivo"
                        aria-label={`Baixar ${file.name}`}
                      >
                        <Download size={14} />
                      </a>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      )}
    </article>
  )
}

interface ChatMessage {
  id: number
  person: string
  role: string
  initials: string
  text: string
  time: string
  mine?: boolean
  deliveryId?: number | null
}

type DeliveryKind = 'image' | 'pdf' | 'copy' | 'video' | 'file'

type DeliveryMaterial = {
  key: string
  latest: DesignSummary
  versions: DesignSummary[]
}

type DeliveryGalleryGroup = {
  key: string
  title: string
  collectionType: string | null
  materials: DeliveryMaterial[]
}

function deliveryKind(delivery: DesignSummary): DeliveryKind {
  const type = delivery.contentType?.toLowerCase() || ''
  const source = `${delivery.name} ${delivery.fileKey || ''} ${delivery.fileUrl || ''} ${delivery.thumbnailUrl || ''}`.toLowerCase()
  if (delivery.textContent || type.startsWith('text/')) return 'copy'
  if (type === 'application/pdf' || /\.pdf(?:$|[?&\s])/.test(source)) return 'pdf'
  if (type.startsWith('video/')) return 'video'
  if (delivery.fileUrl?.startsWith('data:image/') || type.startsWith('image/') || Boolean(delivery.thumbnailUrl) || /\.(png|jpe?g|webp|gif|svg)(?:$|[?&\s])/i.test(source)) return 'image'
  if (/\.(mp4|webm|mov)(?:$|[?&\s])/i.test(source)) return 'video'
  return 'file'
}

function _deliveryTypeLabel(kind: DeliveryKind) {
  return { image: 'Imagem', pdf: 'PDF', copy: 'Copy', video: 'Vídeo', file: 'Arquivo' }[kind]
}

function collectionTypeLabel(type: string | null) {
  return ({ carousel: 'Carrossel', presentation: 'Apresentação', storyboard: 'Storyboard', 'image-set': 'Coleção de imagens' } as Record<string, string>)[type || ''] || 'Coleção'
}

function _CollectionPreview({ materials, imageCollection = false }: { materials: DeliveryMaterial[]; imageCollection?: boolean }) {
  return <span className="project-delivery-collection-preview" aria-hidden="true">
    <span className="project-delivery-collection-stack">
      {materials.slice(0, 3).map((material, index) => {
        const url = resolveStorageUrl(material.latest.thumbnailUrl || material.latest.fileUrl)
        return <span className="project-delivery-collection-sheet" style={{ '--sheet-index': index } as React.CSSProperties} key={material.key}>
          {url && (imageCollection || deliveryKind(material.latest) === 'image') ? <img src={url} alt="" /> : <ImageIcon size={34} />}
        </span>
      })}
    </span>
    <strong>{materials.length} {materials.length === 1 ? 'card' : 'cards'}</strong>
    <small>Abra uma vez e revise em sequência</small>
  </span>
}

function stripTrailingVersion(title: string) {
  return title.replace(/\s*\(vers[aã]o\s*\d+\)\s*$/i, '').trim()
}

function cleanDocumentSnippet(html?: string | null, maxLen = 84) {
  if (!html) return ''
  const { plainText } = parseCopyContent(html)
  const compact = plainText.replace(/\s+/g, ' ').trim()
  if (!compact) return ''
  return compact.length > maxLen ? `${compact.slice(0, maxLen).trim()}…` : compact
}

function DeliveryPreview({ delivery }: { delivery: DesignSummary }) {
  const kind = deliveryKind(delivery)
  const previewUrl = resolveStorageUrl(delivery.thumbnailUrl || delivery.fileUrl)
  const [previewFailed, setPreviewFailed] = useState(false)
  if (kind === 'image' && previewUrl && !previewFailed) return <img src={previewUrl} alt={delivery.name} onError={() => setPreviewFailed(true)} />
  if (kind === 'image') return <span className="project-delivery-file"><ImageIcon size={38} /><strong>Imagem</strong><small>Não foi possível carregar a prévia. Abra a entrega para tentar novamente.</small></span>
  if (kind === 'copy' || kind === 'pdf') {
    const title = stripTrailingVersion(cleanDecodedText(delivery.name) || (kind === 'pdf' ? 'PDF' : 'Documento'))
    const snippet = kind === 'copy' ? cleanDocumentSnippet(delivery.textContent, 92) : ''
    return (
      <div className="ss-doc-card-preview">
        <span className="ss-rail-doc-tile__icon">
          <FileText size={18} strokeWidth={1.8} />
        </span>
        <strong className="ss-rail-doc-tile__title">{title}</strong>
        {snippet ? (
          <span className="ss-rail-doc-tile__snippet">{snippet}</span>
        ) : (
          <span className="ss-rail-doc-tile__lines" aria-hidden="true">
            <i />
            <i />
          </span>
        )}
        <span className="ss-rail-doc-tile__version">{delivery.version || 'Versão 1'}</span>
      </div>
    )
  }
  if (kind === 'video') return <span className="project-delivery-file project-delivery-file--video"><Play size={38} /><strong>Vídeo</strong><small>Abra para reproduzir</small></span>
  return <span className="project-delivery-file"><FileText size={38} /><strong>Arquivo</strong><small>Prévia indisponível</small></span>
}

export function ProjectDetailPage() {
  const { id = '', tab: rawTab = 'visao-geral' } = useParams()
  const tab = rawTab === 'chat'
    ? 'mensagens'
    : (['visao-geral', 'mensagens', 'entregas', 'designs', 'arquivos', 'briefing'].includes(rawTab) ? rawTab : 'visao-geral')
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { projects, currentUser, workspace, members, allyoTeam, notify, toggleProjectFavorite, setProjectGroup, isLoading } = useApp()
  const project = useMemo(
    () => projects.find((item) => item.id === id || toSixDigitProjectId(item.id) === id),
    [id, projects],
  )

  useEffect(() => {
    if (!project) return
    const canonicalSlug = toSixDigitProjectId(project.id)
    if (canonicalSlug && id !== canonicalSlug) {
      const targetPath = rawTab && rawTab !== 'visao-geral'
        ? `/projetos/${canonicalSlug}/${rawTab}`
        : (window.location.pathname.endsWith('/visao-geral') ? `/projetos/${canonicalSlug}/visao-geral` : `/projetos/${canonicalSlug}`)
      navigate({ pathname: targetPath, search: window.location.search }, { replace: true })
    }
  }, [id, navigate, project, rawTab])
  const [messageList, setMessageList] = useState<ChatMessage[]>([])
  const [designList, setDesignList] = useState<DesignSummary[]>([])
  const [projectFiles, setProjectFiles] = useState<ProjectFileSummary[]>([])
  const [requestedBy, setRequestedBy] = useState<{ projectId: string; name?: string | null } | null>(null)
  const [briefing, setBriefing] = useState<ProjectBriefingSummary | null>(null)
  const [projectTasks, setProjectTasks] = useState<ProjectTask[]>(() => project?.tasksList || [])
  const [loadedAssetsFor, setLoadedAssetsFor] = useState<string | null>(null)
  const [uploadingFile, setUploadingFile] = useState(false)
  const [draft, setDraft] = useState('')
  const speechBaseDraftRef = useRef('')
  const { isListening: isChatListening, toggleListening: toggleChatMic } = useSpeechToText({
    onTranscript: (text) => {
      const base = speechBaseDraftRef.current
      setDraft(base ? `${base} ${text}` : text)
    },
    onError: (msg) => notify(msg),
  })
  const [approved, setApproved] = useState<number[]>([])
  const [surveyTarget, setSurveyTarget] = useState<{ taskId?: string; taskTitle?: string } | null>(null)
  const [surveyedTaskKeys, setSurveyedTaskKeys] = useState<string[]>([])
  const reviewFileParam = searchParams.get('file')
  const reviewing = reviewFileParam && /^\d+$/.test(reviewFileParam) ? Number(reviewFileParam) : null
  const [filePreview, setFilePreview] = useState<PreviewableFile | null>(null)

  const parseVersionNum = (v?: string) => Number((v || '').replace(/\D/g, '')) || 1

  const deliveryGroups = useMemo<DeliveryGalleryGroup[]>(() => {
    const groups: Record<string, DesignSummary[]> = {}
    for (const design of designList) {
      const baseMaterial = getBaseMaterialName(design.name) || cleanDecodedText(design.name).toLowerCase().trim()
      const key = design.taskId ? `task-${design.taskId}-${baseMaterial}` : `name-${baseMaterial}`
      if (!groups[key]) groups[key] = []
      groups[key].push(design)
    }
    const materials = Object.entries(groups).map(([key, versions]) => {
      versions.sort((a: DesignSummary, b: DesignSummary) => parseVersionNum(b.version) - parseVersionNum(a.version) || b.id - a.id)
      return {
        key,
        latest: versions[0],
        all: versions,
      }
    })
    const collectionTaskTypes = new Set(['carousel', 'presentation', 'storyboard', 'image-set'])
    const collections = new Map<string, DeliveryGalleryGroup>()
    const result: DeliveryGalleryGroup[] = []

    materials.forEach((material) => {
      const task = material.latest.taskId ? projectTasks.find((item) => item.id === material.latest.taskId) : undefined
      const inferredTaskType = task && /carrossel|carousel/i.test(`${task.title} ${task.briefing?.deliverables?.join(' ') || ''}`) ? 'carousel' : null
      const taskType = task?.briefing?.deliverySchema?.taskType || inferredTaskType
      if (task && taskType && collectionTaskTypes.has(taskType)) {
        const existing = collections.get(task.id)
        const normalized: DeliveryMaterial = { key: material.key, latest: material.latest, versions: material.all }
        if (existing) existing.materials.push(normalized)
        else {
          const collection = { key: `collection-${task.id}`, title: task.title, collectionType: taskType, materials: [normalized] }
          collections.set(task.id, collection)
          result.push(collection)
        }
        return
      }
      result.push({
        key: material.key,
        title: cleanDecodedText(material.latest.name),
        collectionType: null,
        materials: [{ key: material.key, latest: material.latest, versions: material.all }],
      })
    })

    for (const collection of collections.values()) {
      collection.materials.sort((left, right) => left.latest.id - right.latest.id)
      const taskId = collection.materials[0]?.latest.taskId
      const task = taskId ? projectTasks.find((item) => item.id === taskId) : undefined
      const expectedItemCount = task?.briefing?.deliverySchema?.items?.length || 0
      if (expectedItemCount > 0 && collection.materials.length > expectedItemCount) {
        collection.materials = collection.materials.slice(-expectedItemCount)
      }
    }
    return result
  }, [designList, projectTasks])
  const projectFileInputRef = useRef<HTMLInputElement>(null)

  const requestedTaskId = searchParams.get('task')
  const expandedTaskId = requestedTaskId
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null)
  const [taskBriefingDraft, setTaskBriefingDraft] = useState<TaskBriefing | null>(null)
  const [savingTaskBriefing, setSavingTaskBriefing] = useState(false)

  const selectTask = (taskId: string | null) => {
    if (editingTaskId && editingTaskId !== taskId) {
      setEditingTaskId(null)
      setTaskBriefingDraft(null)
    }
    const nextSearchParams = new URLSearchParams(searchParams)
    if (taskId) nextSearchParams.set('task', taskId)
    else nextSearchParams.delete('task')
    setSearchParams(nextSearchParams, { replace: true })
  }

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      document.querySelectorAll<HTMLElement>('.project-task-stack, .overview-timeline-viewport').forEach((el) => {
        // Força invalidação de tiles GPU dos scrollers horizontais ao recolher/expandir o painel de escopo
        void el.offsetHeight
      })
      if (expandedTaskId) {
        document.querySelector<HTMLElement>(`[data-project-task-id="${CSS.escape(expandedTaskId)}"]`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })
      }
    })
    return () => window.cancelAnimationFrame(raf)
  }, [expandedTaskId])
  const projectAssignees = useMemo(() => {
    const taskAssignees = projectTasks.flatMap((task) => task.members?.map((member) => member.name) || [task.assigneeName || task.assignee]).filter((name): name is string => Boolean(name))
    const raw = taskAssignees.length > 0 ? taskAssignees : project?.team || []
    return Array.from(new Set(raw.map((n) => n.trim()).filter(Boolean)))
  }, [project?.team, projectTasks])
  const [teamPopoverOpen, setTeamPopoverOpen] = useState(false)
  const [groupModalOpen, setGroupModalOpen] = useState(false)
  const [groupDraft, setGroupDraft] = useState('')
  const [savingGroup, setSavingGroup] = useState(false)
  const workspaceGroups = useMemo(() => {
    const counts = new Map<string, number>()
    for (const p of projects) {
      const g = p.groupName?.trim()
      if (g) counts.set(g, (counts.get(g) || 0) + 1)
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  }, [projects])

  useEffect(() => {
    if (!project) return
    let isMounted = true

    Promise.allSettled([
      api.getProject(project.id),
      api.getMessages(project.id),
      api.getDesigns(project.id),
      api.getProjectFiles(project.id),
    ]).then(([projectResult, messagesResult, designsResult, filesResult]) => {
      if (!isMounted) return
      if (projectResult.status === 'fulfilled') {
        setRequestedBy({ projectId: project.id, name: projectResult.value.requestedBy })
        setBriefing(projectResult.value.briefing)
        setProjectTasks(projectResult.value.tasksList || [])
      }
      if (messagesResult.status === 'fulfilled') setMessageList(messagesResult.value)
      if (designsResult.status === 'fulfilled') {
        setDesignList(designsResult.value)
        setApproved(designsResult.value.filter((item) => item.approved).map((item) => item.id))
      }
      if (filesResult.status === 'fulfilled') setProjectFiles(filesResult.value)
    }).finally(() => {
      if (isMounted) setLoadedAssetsFor(project.id)
    })

    const handleNewMessage = (event: SocketEventPayload) => {
      if (event.projectId === project.id && event.data?.message) {
        const msg = event.data.message as ChatMessage
        setMessageList((current) => {
          if (current.some((m) => m.id === msg.id)) return current
          const optimisticIndex = current.findIndex(
            (m) => m.id >= 1_000_000_000_000 && m.mine && m.text.trim() === String(msg.text || '').trim(),
          )
          if (optimisticIndex >= 0) {
            return current.map((m, idx) => (idx === optimisticIndex ? { ...m, id: msg.id, time: msg.time || m.time } : m))
          }
          return [...current, {
            id: msg.id,
            person: msg.person,
            role: msg.role,
            initials: msg.initials,
            text: msg.text,
            time: msg.time,
            mine: msg.mine ?? false,
            deliveryId: typeof msg.deliveryId === 'number' ? msg.deliveryId : null,
          }]
        })
      }
    }

    const handleDesignUploaded = (payload: SocketEventPayload) => {
      if (payload.projectId !== project.id) return
      const newDesign = payload.data?.design as DesignSummary | undefined
      if (!newDesign) return
      setDesignList((current) => {
        const withoutDuplicate = current.filter((design) => design.id !== newDesign.id)
        return [newDesign, ...withoutDuplicate]
      })
      if (newDesign.approved) {
        setApproved((current) => Array.from(new Set([...current, newDesign.id])))
      }
    }

    const handleTaskStatusUpdated = (payload: SocketEventPayload) => {
      if (payload.projectId !== project.id) return
      const data = payload.data as {
        task?: ProjectTask
        taskId?: string
        status?: ProjectTask['status']
        delivery?: ProjectTask['delivery']
      } | undefined
      if (!data) return

      const updatedTask = data.task
      if (updatedTask?.id) {
        setProjectTasks((current) => current.map((task) => task.id === updatedTask.id ? { ...task, ...updatedTask } : task))
        return
      }
      if (!data.taskId || !data.status) return
      setProjectTasks((current) => current.map((task) => task.id === data.taskId ? {
        ...task,
        status: data.status!,
        delivery: data.delivery ?? task.delivery,
      } : task))
    }

    socket.on('MESSAGE_SENT', handleNewMessage)
    socket.on('DESIGN_REVISION_UPLOADED', handleDesignUploaded)
    socket.on('TASK_STATUS_UPDATED', handleTaskStatusUpdated)
    socket.on('TASK_UPDATED', handleTaskStatusUpdated)
    return () => {
      isMounted = false
      socket.off('MESSAGE_SENT', handleNewMessage)
      socket.off('DESIGN_REVISION_UPLOADED', handleDesignUploaded)
      socket.off('TASK_STATUS_UPDATED', handleTaskStatusUpdated)
      socket.off('TASK_UPDATED', handleTaskStatusUpdated)
    }
  }, [project])

  const _startEditingTaskBriefing = (task: ProjectTask) => {
    selectTask(task.id)
    setEditingTaskId(task.id)
    setTaskBriefingDraft({
      inheritedFromProject: false,
      catalogCode: task.briefing?.catalogCode,
      overview: task.briefing?.overview || briefing?.overview || project?.description || '',
      objective: task.briefing?.objective || briefing?.objective || '',
      audience: task.briefing?.audience || briefing?.audience || '',
      tone: task.briefing?.tone || briefing?.tone || '',
      deliverables: task.briefing?.deliverables || [],
      formats: task.briefing?.formats || [],
      creativeDirection: task.briefing?.creativeDirection || [],
      projectDeliverables: task.briefing?.projectDeliverables,
    })
  }

  const _saveTaskBriefing = async (task: ProjectTask) => {
    if (!project || !taskBriefingDraft || savingTaskBriefing) return
    setSavingTaskBriefing(true)
    try {
      const updatedTask = await api.updateTask(project.id, task.id, { briefing: taskBriefingDraft })
      setProjectTasks((current) => current.map((item) => item.id === updatedTask.id ? updatedTask : item))
      setEditingTaskId(null)
      setTaskBriefingDraft(null)
      notify(`Briefing da tarefa #${updatedTask.publicId} atualizado`)
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Não foi possível atualizar o briefing da tarefa')
    } finally {
      setSavingTaskBriefing(false)
    }
  }

  const sendMessage = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!project || !draft.trim()) return
    const text = draft
    setDraft('')
    const tempId = Date.now()
    const deliveryId = chatDesign?.id
    const senderName = currentUser?.name || 'Cliente'
    const senderInitials = currentUser?.avatarInitials || 'LC'

    setMessageList((current) => [
      ...current,
      { id: tempId, person: senderName, role: 'Cliente', initials: senderInitials, text, time: 'Agora', mine: true, deliveryId }
    ])
    try {
      const saved = await api.sendMessage(project.id, text, deliveryId)
      notify('Mensagem enviada')
      setMessageList((current) => {
        const alreadyHasSaved = current.some((m) => m.id === saved.id)
        if (alreadyHasSaved) {
          return current.filter((m) => m.id !== tempId)
        }
        return current.map((m) => m.id === tempId ? { ...m, id: saved.id } : m)
      })
    } catch (error: unknown) {
      setMessageList((current) => current.filter((message) => message.id !== tempId))
      setDraft((current) => current || text)
      notify(error instanceof Error ? error.message : 'Não foi possível enviar a mensagem')
    }
  }

  const handleRequestChanges = async (designId: number, notes?: string) => {
    const result = await api.requestChanges(designId, { notes })
    setApproved((current) => current.filter((item) => item !== designId))
    if (result.taskId) {
      setProjectTasks((current) => current.map((task) => task.id === result.taskId ? {
        ...task,
        status: 'Alteração',
        delivery: 'Em alteração',
      } : task))
    }
  }

  const handleApprovalChange = async (designId: number, nextApproved: boolean, feedback?: { rating: number; comment?: string }, scope: 'asset' | 'task' = 'asset') => {
    const result = await api.setDesignApproval(designId, nextApproved, feedback, scope)
    const affectedIds = result.approvedDesignIds?.length ? result.approvedDesignIds : [designId]
    setApproved((current) => nextApproved
      ? Array.from(new Set([...current, ...affectedIds]))
      : current.filter((item) => !affectedIds.includes(item)))
    const designItem = designList.find((d) => d.id === designId)
    const resolvedTaskId = result.taskId || designItem?.taskId || undefined
    const relatedTask = resolvedTaskId ? projectTasks.find((task) => task.id === resolvedTaskId) : undefined
    if (resolvedTaskId) {
      setProjectTasks((current) => current.map((task) => task.id === resolvedTaskId ? {
        ...task,
        status: (nextApproved ? 'Concluído' : 'Em revisão') as ProjectTask['status'],
        delivery: (nextApproved ? 'Aprovado' : 'Aguardando aprovação') as ProjectTask['delivery'],
      } : task))
    }
    if (nextApproved) {
      const surveyKey = resolvedTaskId || `design-${designId}`
      if (!surveyedTaskKeys.includes(surveyKey)) {
        setSurveyedTaskKeys((prev) => [...prev, surveyKey])
        setSurveyTarget({
          taskId: resolvedTaskId,
          taskTitle: relatedTask?.title || (designItem ? cleanDecodedText(designItem.name) : project?.name),
        })
      }
    }
  }

  const openReview = (designId: number, autoApprove = false) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.set('file', String(designId))
      if (autoApprove) next.set('approve', '1')
      else next.delete('approve')
      return next
    }, { replace: reviewing !== null })
  }

  const closeReview = () => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.delete('file')
      return next
    }, { replace: true })
  }

  const uploadProjectFiles = async (files: File[]) => {
    if (!project || uploadingFile || files.length === 0) return
    setUploadingFile(true)
    const results = await Promise.allSettled(files.map(async (file) => {
      const uploaded = await api.uploadFile(file, 'project-files')
      return api.addProjectFile(project.id, {
        name: file.name,
        fileKey: uploaded.fileKey,
        contentType: uploaded.contentType,
        sizeBytes: uploaded.sizeBytes,
        category: 'arquivo',
      })
    }))
    const saved = results.flatMap((result) => result.status === 'fulfilled' ? [result.value] : [])
    setProjectFiles((current) => [...saved, ...current])
    const failures = results.flatMap((result, index) => result.status === 'rejected' ? [files[index].name] : [])
    if (failures.length) notify(`Não foi possível enviar: ${failures.join(', ')}${saved.length ? `. Arquivos enviados: ${saved.length}.` : ''}`)
    else notify(saved.length === 1 ? `${saved[0].name} enviado com sucesso` : `${saved.length} arquivos enviados`)
    setUploadingFile(false)
    if (projectFileInputRef.current) projectFileInputRef.current.value = ''
  }

  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 810px)').matches)
  const [detailsOpen, setDetailsOpen] = useState<boolean | null>(null)
  const showRightRail = detailsOpen ?? !narrow
  const [favoritePending, setFavoritePending] = useState(false)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [resourceLink, setResourceLink] = useState<{ name: string; url: string } | null>(null)
  const [savingResource, setSavingResource] = useState(false)
  const [folderPicker, setFolderPicker] = useState<{ design: DesignSummary; folders: BrandKitFolder[] | null } | null>(null)
  const [destinationFolder, setDestinationFolder] = useState('')
  const [bulkDownload, setBulkDownload] = useState(false)
  const [savingFolder, setSavingFolder] = useState(false)
  const [designFavoriteChanges, setDesignFavoriteChanges] = useState<Record<string, boolean>>({})
  const chatDesign = tab === 'mensagens'
    ? designList.find((design) => String(design.id) === searchParams.get('design'))
    : undefined

  useEffect(() => {
    const media = window.matchMedia('(max-width: 810px)')
    const update = () => { setNarrow(media.matches); setDetailsOpen(null) }
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  const saveResourceLink = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!project || !resourceLink || !resourceLink.name.trim() || !/^https?:\/\//i.test(resourceLink.url.trim()) || savingResource) return
    setSavingResource(true)
    try {
      const saved = await api.addProjectResourceLink(project.id, { name: resourceLink.name.trim(), url: resourceLink.url.trim() })
      setProjectFiles((current) => [saved, ...current])
      setResourceLink(null)
      notify('Link adicionado aos recursos')
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Não foi possível adicionar o link')
    } finally {
      setSavingResource(false)
    }
  }

  const copyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url)
      notify('Link copiado')
    } catch {
      notify('Não foi possível copiar o link')
    }
  }

  const shareDesign = async (design: DesignSummary, url: string) => {
    if (!navigator.share) return copyLink(url)
    try {
      await navigator.share({ title: cleanDecodedText(design.name), url })
    } catch (error: unknown) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) await copyLink(url)
    }
  }

  const openFolderPicker = async (design: DesignSummary) => {
    setDestinationFolder('')
    setFolderPicker({ design, folders: null })
    try {
      const folders = await api.getBrandKit()
      setFolderPicker((current) => current?.design.id === design.id ? { design, folders } : current)
    } catch (error: unknown) {
      setFolderPicker((current) => current?.design.id === design.id ? null : current)
      notify(error instanceof Error ? error.message : 'Não foi possível carregar as pastas')
    }
  }

  const addDesignToFolder = async (event: React.FormEvent) => {
    event.preventDefault()
    const design = folderPicker?.design
    if (!design || !destinationFolder || savingFolder) return
    setSavingFolder(true)
    try {
      const name = cleanDecodedText(design.name)
      let blob: Blob
      if (design.fileUrl) {
        const response = await fetch(resolveStorageUrl(design.fileUrl))
        if (!response.ok) throw new Error('Não foi possível obter o arquivo original')
        blob = await response.blob()
      } else if (design.textContent) {
        blob = new Blob([design.textContent], { type: 'text/plain' })
      } else {
        throw new Error('Esta arte está sem arquivo')
      }
      const original = new File([blob], design.fileUrl || /\.txt$/i.test(name) ? name : `${name}.txt`, { type: blob.type || design.contentType || '' })
      const uploaded = await api.uploadFile(original, 'brand-kit')
      await api.addBrandKitResource({ folderId: destinationFolder, name: name.slice(0, 160), meta: 'Entrega de projeto', fileKey: uploaded.fileKey })
      setFolderPicker(null)
      notify('Arquivo adicionado à pasta do Brand Kit')
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Não foi possível adicionar o arquivo à pasta')
    } finally {
      setSavingFolder(false)
    }
  }

  if (!project && isLoading) return <div className="ui-empty" role="status">Carregando projeto…</div>

  if (!project) {
    return (
      <div className="page project-detail-page" style={{ padding: 48, textAlign: 'center' }}>
        <h2 style={{ color: '#fff', fontSize: '20px' }}>Projeto não encontrado</h2>
        <p style={{ color: '#8e8e93', marginTop: 8 }}>Este projeto ainda não existe ou não está carregado no seu espaço.</p>
        <button
          className="secondary-button"
          style={{ display: 'inline-flex', margin: '20px auto 0' }}
          onClick={() => window.history.back()}
        >
          Voltar
        </button>
      </div>
    )
  }

  const loadingAssets = loadedAssetsFor !== project.id
  const projectCompleted = projectTasks.length > 0
    ? projectTasks.every((task) => task.status === 'Concluído')
    : project.status === 'Concluído'
  const projectStatus: Project['status'] = projectCompleted
    ? 'Concluído'
    : projectTasks.length > 0 && project.status === 'Concluído'
      ? projectTasks.some((task) => task.status === 'Em revisão') ? 'Em revisão' : 'Em andamento'
      : project.status
  const projectStatusTone = statusToneFor(projectStatus)
  const displayedProject = projectStatus === project.status && !projectCompleted
    ? project
    : { ...project, status: projectStatus, progress: projectCompleted ? 100 : project.progress }
  const expandedTask = projectTasks.find((task) => task.id === expandedTaskId) || null
  void [_unusedMessageTools, _deliveryTypeLabel, _CollectionPreview, _startEditingTaskBriefing, _saveTaskBriefing];
  void (Boolean(expandedTask && editingTaskId === expandedTask.id && taskBriefingDraft))

  const projectUrl = new URL(projectPath(project.id), window.location.origin).href
  const designLink = (designId: number) => new URL(projectPath(project.id, `entregas?file=${designId}`), window.location.origin).href
  const requesterName = requestedBy?.projectId === project.id ? requestedBy.name : project.requestedBy
  const designDownload = (design: DesignSummary): ProjectDownload => {
    const name = cleanDecodedText(design.name)
    return design.fileUrl
      ? { name, url: resolveStorageUrl(design.fileUrl) }
      : { name: /\.txt$/i.test(name) ? name : `${name}.txt`, text: design.textContent || '' }
  }
  const downloadOne = async (file: ProjectDownload) => {
    try { await downloadProjectFile(file) } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Não foi possível baixar o arquivo')
    }
  }
  const downloadAll = async (kind: string, files: ProjectDownload[]) => {
    if (bulkDownload) return
    setBulkDownload(true)
    try { await downloadProjectArchive(`${project.name} - ${kind}.zip`, files) } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Não foi possível montar o pacote')
    } finally { setBulkDownload(false) }
  }
  const downloadProjectResources = () => downloadAll('recursos', projectFiles.map((file) => file.category === 'link'
    ? { name: `${file.name}.url`, text: `[InternetShortcut]\r\nURL=${file.fileUrl}\r\n` }
    : { name: file.name, url: resolveStorageUrl(file.fileUrl) }))
  const downloadProjectDesigns = () => downloadAll('designs', designList.filter((design) => design.fileUrl || design.textContent).map(designDownload))
  const duplicateBriefing = () => {
    if (!briefing) return
    navigate('/novo-projeto', { state: { duplicate: { name: project.name, service: project.service, briefing: { ...briefing, overview: briefing.overview || project.description } } } })
  }
  const previewProjectFile = (file: ProjectFileSummary) => setFilePreview({
    name: cleanDecodedText(file.name),
    url: resolveStorageUrl(file.fileUrl),
    sizeBytes: file.sizeBytes,
    contentType: file.contentType,
  })
  const railDesigns = designList.slice(0, 3)
  const extraDesignsCount = Math.max(0, designList.length - 3)
  const isDocumentDelivery = (d: { fileUrl?: string | null; contentType?: string | null; textContent?: string | null }) => {
    const ct = String(d.contentType || '').toLowerCase()
    const url = String(d.fileUrl || '').toLowerCase().split('?')[0]
    if (!url) return true
    if (ct.startsWith('text/') || ct === 'application/pdf') return true
    if (/\.(pdf|docx?|txt|md|rtf)$/i.test(url)) return true
    return false
  }
  const hasOnlyDocuments = designList.length > 0
    ? designList.every(isDocumentDelivery)
    : (project.tasksList || []).length > 0 && (project.tasksList || []).every((t) => /copy|roteiro|texto|redac|legenda|traduc|revis[aã]o|naming|slogan/i.test(`${t.team || ''} ${t.title || ''}`))
  const hasMixedDeliveries = designList.length > 0 && designList.some(isDocumentDelivery) && designList.some((d) => !isDocumentDelivery(d))
  const deliveriesLabel = hasOnlyDocuments ? 'Documentos' : hasMixedDeliveries ? 'Entregas' : 'Designs'
  const shortProjectId = (() => {
    const digitsOnly = project.id.replace(/\D/g, '')
    if (/^\d{6}$/.test(project.id)) return project.id
    let hash = 2166136261
    for (let i = 0; i < project.id.length; i += 1) {
      hash ^= project.id.charCodeAt(i)
      hash = Math.imul(hash, 16777619)
    }
    const num = 100000 + (Math.abs(hash) % 900000)
    return String(digitsOnly.length === 6 ? digitsOnly : num)
  })()
  const startedShortDate = (() => {
    const raw = project.createdAt
    if (!raw) return 'Hoje'
    const dt = new Date(raw)
    if (Number.isNaN(dt.getTime())) return 'Hoje'
    const formatted = dt.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '')
    return formatted
  })()
  const requesterInitials = (requesterName || 'VC')
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const targetDelivery = loadedAssetsFor === project.id ? designList.find((item) => item.id === reviewing) : undefined
  if (targetDelivery) {
    const targetBase = getBaseMaterialName(targetDelivery.name) || cleanDecodedText(targetDelivery.name).toLowerCase().trim()
    const targetKey = targetDelivery.taskId ? `task-${targetDelivery.taskId}-${targetBase}` : `name-${targetBase}`
    const siblingVersions = designList.filter((item) => {
      const itemBase = getBaseMaterialName(item.name) || cleanDecodedText(item.name).toLowerCase().trim()
      const itemKey = item.taskId ? `task-${item.taskId}-${itemBase}` : `name-${itemBase}`
      return itemKey === targetKey
    }).sort((a, b) => {
      return parseVersionNum(b.version) - parseVersionNum(a.version) || b.id - a.id
    })

    const relatedTask = targetDelivery.taskId ? projectTasks.find((t) => t.id === targetDelivery.taskId) : null
    const isTaskInAlteracao = (relatedTask?.status as string) === 'Alteração' || (relatedTask?.delivery as string) === 'Em alteração'
    const targetGroup = deliveryGroups.find((group) => group.materials.some((material) => material.versions.some((version) => version.id === targetDelivery.id)))
    const materials = deliveryGroups.flatMap((group) => group.materials)
    const materialIndex = materials.findIndex((material) => material.key === targetKey)
    const collectionItems: ReviewCollectionItem[] = targetGroup?.collectionType ? targetGroup.materials.map((material, index) => ({
      label: relatedTask?.briefing?.deliverySchema?.items?.[index]?.label || `Card ${index + 1}`,
      delivery: material.latest,
      versions: material.versions,
    })) : []

    return (
      <>
        <DesignReviewPage
          delivery={targetDelivery}
          versions={siblingVersions}
          previousDelivery={materials[materialIndex - 1]?.latest}
          nextDelivery={materials[materialIndex + 1]?.latest}
          projectFavorite={project.favorite}
          collectionTitle={targetGroup?.collectionType ? targetGroup.title : undefined}
          collectionLabel={targetGroup?.collectionType ? collectionTypeLabel(targetGroup.collectionType) : undefined}
          collectionItems={collectionItems}
          approvedIds={approved}
          isApproved={approved.includes(targetDelivery.id)}
          projectCompleted={projectCompleted}
          isAlteracao={isTaskInAlteracao}
          taskStatus={relatedTask?.status}
          onDeliveryChange={(nextDelivery) => openReview(nextDelivery.id)}
          notify={notify}
          onApprovalChange={(nextApproved, feedback, targetId, scope) => handleApprovalChange(targetId || targetDelivery.id, nextApproved, feedback, scope)}
          onRequestChanges={(targetId, notes) => handleRequestChanges(targetId || targetDelivery.id, notes)}
          onClose={closeReview}
          onOpenProjectChat={() => {
            navigate(projectPath(project.id, 'mensagens'), { replace: true })
          }}
          onOpenProjectDesigns={() => {
            const galleryParams = new URLSearchParams(searchParams)
            galleryParams.delete('file')
            navigate({ pathname: projectPath(project.id, 'entregas'), search: galleryParams.toString() }, { replace: true })
          }}
        />
        <ProjectClosureCard
          projectId={project.id}
          projectName={project.name}
          userName={currentUser?.name || 'Você'}
          externalSurveyOpen={Boolean(surveyTarget)}
          surveyTaskId={surveyTarget?.taskId || null}
          surveyTaskTitle={surveyTarget?.taskTitle || null}
          onExternalSurveyClose={() => setSurveyTarget(null)}
          surveyOnly
          onNotify={notify}
        />
      </>
    )
  }

  const detailsPanel = (
    <aside className="detail-rail ss-project-rail" aria-label="Propriedades do projeto">
      <details className="page-card ss-rail-card" open>
        <summary>Propriedades</summary>
        <ul className="ss-prop-list">
          <li className="project-property-status">
            {projectStatusTone === 'active' ? <span className="project-in-progress-icon" aria-hidden="true" />
              : projectStatusTone === 'done' ? <CheckCircle2 size={16} strokeWidth={1.7} aria-hidden="true" />
                : projectStatusTone === 'review' ? <CircleDot size={16} strokeWidth={1.7} aria-hidden="true" />
                  : <Circle size={16} strokeWidth={1.7} aria-hidden="true" />}
            <span>{projectStatus}</span>
          </li>
          <li>
            <Zap size={16} strokeWidth={1.7} />
            <span>Entrega: {briefing?.estimatedHours ? `${briefing.estimatedHours}h úteis` : '48+ horas'}</span>
          </li>
          <li className="ss-prop-team-row">
            {(() => {
              const resolvedMembers = projectAssignees.map((name) => {
                const norm = name.toLocaleLowerCase('pt-BR')
                const found = allyoTeam.find(
                  (m) =>
                    m.name.toLocaleLowerCase('pt-BR') === norm ||
                    m.avatarInitials?.toLocaleLowerCase('pt-BR') === norm,
                )
                const displayName = found?.name || name
                const initials =
                  found?.avatarInitials ||
                  displayName
                    .split(/\s+/)
                    .filter(Boolean)
                    .map((p) => p[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()
                return {
                  name: displayName,
                  jobTitle: found?.jobTitle || 'Equipe criativa Allyo',
                  avatarUrl: found?.avatarUrl || null,
                  avatarColor: found?.avatarColor || '#d7e7df',
                  initials,
                }
              })
              const lead = resolvedMembers[0] || {
                name: 'Equipe Allyo',
                jobTitle: 'Especialistas designados',
                avatarUrl: null,
                avatarColor: '#2a4e45',
                initials: 'AL',
              }
              const extraCount = Math.max(0, resolvedMembers.length - 1)
              return (
                <div
                  className="ss-prop-team-wrap"
                  onMouseEnter={() => setTeamPopoverOpen(true)}
                  onMouseLeave={() => setTeamPopoverOpen(false)}
                >
                  <button
                    type="button"
                    className="ss-prop-team-btn"
                    onClick={() => setTeamPopoverOpen((o) => !o)}
                    aria-expanded={teamPopoverOpen}
                  >
                    <span
                      className="ss-prop-avatar"
                      style={{
                        background: lead.avatarUrl ? '#f0f2f0' : lead.avatarColor,
                        color: lead.avatarColor === '#2a4e45' ? '#d8ff85' : '#1b1d1f',
                      }}
                    >
                      {lead.avatarUrl ? <img src={resolveStorageUrl(lead.avatarUrl)} alt={lead.name} /> : lead.initials}
                    </span>
                    <span className="ss-prop-team-name">{lead.name}</span>
                    {extraCount > 0 && <span className="ss-prop-team-more">+{extraCount}</span>}
                  </button>

                  {teamPopoverOpen && (
                    <div className="ss-prop-team-popover" role="tooltip">
                      <span className="ss-prop-team-popover__title">Equipe do projeto</span>
                      {(resolvedMembers.length > 0 ? resolvedMembers : [lead]).map((m) => (
                        <div key={m.name} className="ss-prop-team-popover__item">
                          <span
                            className="ss-prop-avatar is-md"
                            style={{
                              background: m.avatarUrl ? '#f0f2f0' : m.avatarColor,
                              color: m.avatarColor === '#2a4e45' ? '#d8ff85' : '#1b1d1f',
                            }}
                          >
                            {m.avatarUrl ? <img src={resolveStorageUrl(m.avatarUrl)} alt={m.name} /> : m.initials}
                          </span>
                          <div>
                            <strong>{m.name}</strong>
                            <small>{m.jobTitle}</small>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })()}
          </li>
          <li>
            <Calendar size={16} strokeWidth={1.7} />
            <span>Iniciado em {startedShortDate}</span>
          </li>
          <li>
            <CalendarCheck size={16} strokeWidth={1.7} />
            <span>Prazo: {formatProjectDeadline(project.deadline)}</span>
          </li>
          <li>
            <Users size={16} strokeWidth={1.7} />
            <span>{project.service || 'Allyo Space'}</span>
          </li>
          <li>
            <FolderPlus size={16} strokeWidth={1.7} />
            <button
              type="button"
              className={`ss-prop-group-btn${project.groupName ? ' has-group' : ''}`}
              onClick={() => {
                setGroupDraft(project.groupName || '')
                setGroupModalOpen(true)
              }}
            >
              {project.groupName || 'Adicionar a um grupo'}
            </button>
          </li>
          {requesterName && (
            <li>
              <span className="ss-prop-initials" aria-hidden="true">{requesterInitials}</span>
              <span>Solicitado por {requesterName}</span>
            </li>
          )}
          <li>
            <Send size={16} strokeWidth={1.7} />
            <span>Enviado em {startedShortDate}</span>
          </li>
          <li>
            <Hash size={16} strokeWidth={1.7} />
            <span title={project.id}>ID {shortProjectId}</span>
          </li>
        </ul>
      </details>

      <details className="page-card project-section-card ss-rail-card" open>
        <summary>Recursos</summary>
        <div className="project-section-actions">
          <ProjectMenu label="Adicionar recurso" trigger={<Plus size={16} />}>
            <button type="button" disabled={uploadingFile} onClick={() => projectFileInputRef.current?.click()}><Upload size={15} /> Enviar arquivos</button>
            <button type="button" onClick={() => setResourceLink({ name: '', url: '' })}><Link2 size={15} /> Adicionar link</button>
          </ProjectMenu>
          {projectFiles.length > 0 && <button type="button" className="ui-icon" aria-label="Baixar todos os recursos" title="Baixar todos os recursos" disabled={bulkDownload} onClick={() => void downloadProjectResources()}><Download size={15} /></button>}
        </div>
        {projectFiles.length === 0 ? (
          <p className="ss-rail-empty-copy">
            Adicione os arquivos e links que a equipe deve usar como referência.
          </p>
        ) : (
          <div className="ss-rail-files">
            {projectFiles.map((file) => file.category === 'link'
              ? <a key={file.id} className="ss-rail-file-chip" href={file.fileUrl} target="_blank" rel="noreferrer"><Link2 size={13} /><span>{file.name}</span></a>
              : <button key={file.id} type="button" className="ss-rail-file-chip" onClick={() => previewProjectFile(file)}><FileText size={13} /><span>{cleanDecodedText(file.name)}</span></button>)}

          </div>
        )}
      </details>

      <details className="page-card project-section-card ss-rail-card" open>
        <summary>{deliveriesLabel}</summary>
        {designList.some((design) => design.fileUrl || design.textContent) && (
          <div className="project-section-actions"><button type="button" className="ui-icon" aria-label={`Baixar todos os ${deliveriesLabel.toLowerCase()}`} title={`Baixar todos os ${deliveriesLabel.toLowerCase()}`} disabled={bulkDownload} onClick={() => void downloadProjectDesigns()}><Download size={15} /></button></div>
        )}
        {designList.length === 0 ? (
          <p className="ss-rail-empty-copy">
            {hasOnlyDocuments
              ? 'Os documentos aparecem aqui assim que a equipe realizar as entregas.'
              : 'Os designs aparecem aqui assim que a equipe realizar as entregas.'}
          </p>
        ) : (
          <>
            <div className="ss-rail-designs-grid">
              {railDesigns.map((d) => {
                const isDoc = isDocumentDelivery(d)
                const previewText = cleanDocumentSnippet(d.textContent, 64)
                const cleanTitle = stripTrailingVersion(cleanDecodedText(d.name) || 'Documento')
                return (
                  <button
                    key={d.id}
                    type="button"
                    className={`ss-rail-design-thumb${isDoc ? ' is-document' : ''}`}
                    onClick={() => openReview(d.id)}
                  >
                    {!isDoc && d.fileUrl ? (
                      <img src={resolveStorageUrl(d.fileUrl)} alt={cleanDecodedText(d.name)} />
                    ) : (
                      <div className="ss-rail-doc-tile">
                        <span className="ss-rail-doc-tile__icon">
                          <FileText size={18} strokeWidth={1.8} />
                        </span>
                        <strong className="ss-rail-doc-tile__title">
                          {cleanTitle}
                        </strong>
                        {previewText ? (
                          <span className="ss-rail-doc-tile__snippet">{previewText}</span>
                        ) : (
                          <span className="ss-rail-doc-tile__lines" aria-hidden="true">
                            <i />
                            <i />
                          </span>
                        )}
                        <span className="ss-rail-doc-tile__version">{d.version || 'Versão 1'}</span>
                      </div>
                    )}
                    {d.aiGenerated && <span className="ss-rail-ai-chip"><Sparkles size={10} /> IA</span>}
                  </button>
                )
              })}
              {extraDesignsCount > 0 && (
                <button
                  type="button"
                  className="ss-rail-design-more"
                  onClick={() => navigate(projectPath(project.id, 'entregas'))}
                >
                  +{extraDesignsCount}
                </button>
              )}
            </div>
            <button
              type="button"
              className="ss-rail-view-all"
              onClick={() => navigate(projectPath(project.id, 'entregas'))}
            >
              Ver todos os {designList.length}
            </button>
          </>
        )}
      </details>
    </aside>
  )

  return (
    <div className={`ss-project-page project-detail-page project-detail-page--${tab}`}>
      <input
        ref={projectFileInputRef}
        className="project-visually-hidden"
        type="file"
        multiple
        onChange={(event) => void uploadProjectFiles(Array.from(event.target.files || []))}
      />

      <header className="page-breadcrumb" style={{ margin: 0 }}>
        <div>
          <button type="button" className="breadcrumb-link" onClick={() => navigate('/projetos')}>
            Projetos
          </button>
          <span aria-hidden="true">›</span>
          <strong title={project.name}>{project.name}</strong>
          <button
            type="button"
            className="ui-icon"
            aria-label={project.favorite ? 'Remover projeto dos favoritos' : 'Salvar projeto nos favoritos'}
            aria-pressed={Boolean(project.favorite)}
            disabled={favoritePending}
            onClick={async () => {
              setFavoritePending(true)
              try { await toggleProjectFavorite(project.id) } catch { /* O contexto exibe o erro. */ }
              finally { setFavoritePending(false) }
            }}
          >
            <Bookmark size={14} fill={project.favorite ? 'currentColor' : 'none'} />
          </button>
        </div>
        <div className="ui-tools">
          <ProjectMenu label="Ações do projeto" trigger={<Ellipsis size={18} />}>
            <button type="button" onClick={() => void copyLink(projectUrl)}><Link2 size={15} /> Copiar link</button>
            <button type="button" disabled={!briefing} onClick={duplicateBriefing}><FileText size={15} /> Duplicar briefing</button>
          </ProjectMenu>
          <button type="button" className="ui-button compact" onClick={() => setInviteOpen(true)}>Convidar</button>
          <button type="button" className="ui-icon" aria-label="Copiar link do projeto" title="Copiar link" onClick={() => void copyLink(projectUrl)}><Link2 size={15} /></button>
        </div>
      </header>

      <nav className="detail-tabs ss-project-tabs" aria-label="Seções do projeto">
        <NavLink to={projectPath(project.id, 'visao-geral')} className={`ss-proj-tab${tab === 'visao-geral' ? ' is-active' : ''}`}>
          Plano
        </NavLink>
        <NavLink to={projectPath(project.id, 'mensagens')} className={`ss-proj-tab${tab === 'mensagens' ? ' is-active' : ''}`}>
          Chat
        </NavLink>
        <NavLink to={projectPath(project.id, 'entregas')} className={`ss-proj-tab${tab === 'entregas' || tab === 'designs' ? ' is-active' : ''}`}>
          {deliveriesLabel} {designList.length > 0 && <span className="ss-proj-tab__count">{designList.length}</span>}
        </NavLink>
        <button
          type="button"
          className="ui-icon"
          style={{ marginLeft: 'auto' }}
          aria-label={showRightRail ? 'Ocultar propriedades' : 'Mostrar propriedades'}
          aria-expanded={showRightRail}
          onClick={() => setDetailsOpen(!showRightRail)}
        >
          <PanelRight size={16} strokeWidth={1.7} />
        </button>
      </nav>

      <div className={`detail-layout${showRightRail && !narrow ? '' : ' wide'}`}>
        <div className="ss-project-main">

      {tab === 'visao-geral' && (
        <section className="project-overview ss-plan-view">
          <div className="ss-plan-title-row">
            <h1>{project.name}</h1>
            <span className="ss-plan-version-pill">Versão {designList.length > 0 ? 1 : 0}</span>
          </div>

          <OverviewTimeline project={displayedProject} tasks={projectTasks} designs={designList} />

          <div className="ss-plan-estimate">
            <h2>Estimativa</h2>
            <p>
              {briefing?.creditsEstimated != null
                ? `${briefing.creditsEstimated} créditos estimados · ${project.service || "Produção criativa Allyo"} · Prazo: ${formatProjectDeadline(project.deadline)}.`
                : "Nossa equipe está consolidando a estimativa e compartilhará os detalhes com você em breve."}
            </p>
          </div>

          <ProjectBriefing project={project} briefing={briefing} files={projectFiles} onDuplicate={duplicateBriefing} onPreviewFile={previewProjectFile} />
        </section>
      )}

      {tab === "mensagens" && (
        <section className="ss-proj-chat">
          <div className="ss-proj-chat__feed">
            <div className="ss-proj-started">
              <div className="ss-proj-started__head">
                <span>PROJETO INICIADO</span>
                <small>{formatProjectDeadline(project.deadline)}</small>
              </div>
              <h3>{project.name}</h3>
              <div className="ss-proj-started__cols">
                <div>
                  <small>Créditos estimados</small>
                  <strong>{briefing?.creditsEstimated != null ? `${briefing.creditsEstimated} cr` : 'A definir'}</strong>
                </div>
                <div>
                  <small>Duração</small>
                  <strong>{briefing?.estimatedHours ? `${briefing.estimatedHours}h` : "48+ horas"}</strong>
                </div>
                <div>
                  <small>Prazo do projeto</small>
                  <strong>{formatProjectDeadline(project.deadline)}</strong>
                </div>
              </div>
            </div>

            {messageList.some((m) => /Plano do projeto enviado para aprovação/i.test(m.text || '')) && (
              <ProjectPlanApprovalCard
                projectId={project.id}
                projectName={project.name}
                description={project.description}
                scope={briefing?.overview}
                deliverables={briefing?.deliverables}
                objective={briefing?.objective}
                deadlineLabel={formatProjectDeadline(project.deadline)}
                estimatedCredits={briefing?.creditsEstimated || 4}
                submittedAtLabel={formatProjectDeadline(project.deadline)}
                approverName={currentUser?.name || 'Você'}
                onReject={() => {
                  setDraft('Gostaria de ajustar o escopo/estimativa deste plano: ')
                  notify('Escreva no chat o ajuste desejado para o plano do projeto.')
                }}
                onApprovedChange={(isApproved) => {
                  notify(isApproved ? 'Plano do projeto aprovado! Produção liberada.' : 'Aprovação do plano desfeita.')
                }}
              />
            )}

            {(() => {
              const versionNumOf = (v?: string | null) => {
                const n = Number(String(v || '1').replace(/\D/g, ''))
                return Number.isFinite(n) && n > 0 ? n : 1
              }
              const maxVersionNum = designList.length > 0 ? Math.max(...designList.map((d) => versionNumOf(d.version))) : 1
              const latestDesigns = designList.filter((d) => versionNumOf(d.version) === maxVersionNum)
              const olderDesigns = designList.filter((d) => versionNumOf(d.version) < maxVersionNum)

              const renderDeliveryCard = (design: DesignSummary, isSuperseded: boolean) => {
                const isApproved = approved.includes(design.id)
                const kind = deliveryKind(design)
                const thumbSrc = kind === 'video'
                  ? (design.thumbnailUrl ? resolveStorageUrl(design.thumbnailUrl) : '')
                  : (design.fileUrl ? resolveStorageUrl(design.fileUrl) : '')
                return (
                  <div key={design.id} className="inbox-delivery-card" style={isSuperseded ? { opacity: 0.78 } : undefined}>
                    <button
                      type="button"
                      className={`inbox-delivery-thumb${kind === 'video' && !thumbSrc ? ' is-video-placeholder' : ''}`}
                      onClick={() => openReview(design.id)}
                      aria-label={`Visualizar ${cleanDecodedText(design.name)}`}
                    >
                      {thumbSrc ? (
                        <img src={thumbSrc} alt={cleanDecodedText(design.name)} />
                      ) : kind === 'video' ? (
                        <FileVideo size={28} strokeWidth={1.6} aria-hidden="true" />
                      ) : (
                        <span>{design.version || "v1"}</span>
                      )}
                    </button>
                    <div className="inbox-delivery-info">
                      <div className="inbox-delivery-badges">
                        <span className={isSuperseded ? "ui-badge" : isApproved ? "inbox-status-approved" : "inbox-status-waiting"}>
                          {isSuperseded ? "Versão anterior" : isApproved ? "Aprovado" : "Aguardando aprovação"}
                        </span>
                        <span className="ui-badge">{design.version || "Versão 1"}</span>
                        {design.aiGenerated && <span className="inbox-ai-badge"><Sparkles size={11} /> IA</span>}
                      </div>
                      <strong className="inbox-delivery-name">{cleanDecodedText(design.name)}</strong>
                      {!isApproved && !isSuperseded && (
                        <div className="inbox-delivery-actions">
                          <button
                            type="button"
                            className="inbox-btn-changes"
                            onClick={() => setDraft(`Ajustes em "${cleanDecodedText(design.name)}": `)}
                          >
                            <RotateCcw size={13} /> Pedir ajustes
                          </button>
                          <button
                            type="button"
                            className="inbox-btn-approve"
                            onClick={() => {
                              void handleApprovalChange(design.id, true, undefined, design.taskId ? 'task' : 'asset')
                                .then(() => notify('Entrega aprovada!'))
                                .catch((err) => notify(err instanceof Error ? err.message : 'Não foi possível aprovar'))
                            }}
                          >
                            <CheckCircle2 size={13} /> Marcar como aprovado
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )
              }

              const deliveryGroupNode = designList.length > 0 ? (
                <div className="inbox-delivery-group">
                  <div className="inbox-delivery-group__head">
                    <span>{deliveriesLabel.toUpperCase()} ENTREGUES · VERSÃO {maxVersionNum} · {latestDesigns.length} arquivo(s)</span>
                    {latestDesigns.some((d) => !approved.includes(d.id)) && (
                      <span className="inbox-pending-pill">Ação pendente</span>
                    )}
                  </div>
                  {latestDesigns.map((design) => renderDeliveryCard(design, false))}
                  {olderDesigns.length > 0 && (
                    <details style={{ marginTop: 10 }}>
                      <summary style={{ cursor: 'pointer', fontSize: 12.5, fontWeight: 500, color: '#6b7280', padding: '6px 4px', userSelect: 'none' }}>
                        Ver versões anteriores ({olderDesigns.length} arquivo{olderDesigns.length === 1 ? '' : 's'})
                      </summary>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 }}>
                        {olderDesigns.map((design) => renderDeliveryCard(design, true))}
                      </div>
                    </details>
                  )}
                </div>
              ) : null

              let deliveryAnchorIdx = -1
              for (let i = messageList.length - 1; i >= 0; i -= 1) {
                const m = messageList[i]
                if (m.deliveryId != null || /nova entrega dispon[íi]vel para revis[ãa]o/i.test(m.text || '')) {
                  deliveryAnchorIdx = i
                  break
                }
              }

              return (
                <>
                  <div className="ss-proj-chat__list">
                    {messageList.length === 0 ? (
                      <p style={{ textAlign: "center", color: "var(--muted)", fontSize: 13, padding: "24px 0" }}>
                        Converse com a equipe do projeto aqui — envie referências, links ou dúvidas.
                      </p>
                    ) : (
                      messageList.map((msg, idx) => (
                        <Fragment key={msg.id}>
                          <div className={`ss-proj-msg${msg.mine ? " is-mine" : ""}`}>
                            {!msg.mine && (
                              <div className="ss-proj-msg__head">
                                <span className="initial-badge" style={{ width: 24, height: 24, fontSize: 10 }}>
                                  {(msg.person || "AL").slice(0, 2).toUpperCase()}
                                </span>
                                <strong>{msg.person}</strong>
                                <small>{msg.time}</small>
                              </div>
                            )}
                            <div className="ss-proj-msg__bubble">
                              {msg.deliveryId != null && (
                                <button type="button" className="project-chat-file" onClick={() => { if (msg.deliveryId != null) openReview(msg.deliveryId) }}>
                                  <FileText size={14} /> {designList.find((design) => design.id === msg.deliveryId)?.name || 'Ver entrega'}
                                </button>
                              )}
                              <p>{cleanDecodedText(msg.text)}</p>
                            </div>
                          </div>
                          {deliveryGroupNode && idx === deliveryAnchorIdx && deliveryGroupNode}
                        </Fragment>
                      ))
                    )}
                  </div>
                  {deliveryGroupNode && deliveryAnchorIdx === -1 && deliveryGroupNode}
                </>
              )
            })()}

            <ProjectClosureCard
              projectId={project.id}
              projectName={project.name}
              userName={currentUser?.name || 'Você'}
              refreshKey={messageList.length}
              externalSurveyOpen={Boolean(surveyTarget)}
              surveyTaskId={surveyTarget?.taskId || null}
              surveyTaskTitle={surveyTarget?.taskTitle || null}
              onExternalSurveyClose={() => setSurveyTarget(null)}
              onNotify={notify}
              onStatusChange={(nextStatus) => {
                if (nextStatus === 'confirmed') {
                  setApproved(designList.map((d) => d.id))
                  setProjectTasks((curr) => curr.map((t) => ({ ...t, status: 'Concluído', delivery: 'Aprovado' })))
                }
              }}
            />
          </div>

          {chatDesign && (
            <div className="project-chat-context">
              <span>Conversa sobre <strong>{cleanDecodedText(chatDesign.name)}</strong></span>
              <button type="button" className="ui-icon" aria-label="Remover contexto da entrega" onClick={() => setSearchParams((params) => {
                const next = new URLSearchParams(params)
                next.delete('design')
                return next
              }, { replace: true })}><X size={16} /></button>
            </div>
          )}
          <form className="ss-proj-composer" onSubmit={sendMessage}>
            <button type="button" className="ui-icon" aria-label="Anexar arquivo" onClick={() => projectFileInputRef.current?.click()}>
              <Plus size={15} />
            </button>
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={isChatListening ? 'Ouvindo sua voz...' : 'Digite sua resposta...'}
              aria-label="Digite sua resposta"
            />
            <button
              type="button"
              className={`ui-icon${isChatListening ? ' is-listening' : ''}`}
              style={isChatListening ? { background: '#ffe9e6', color: '#b42318' } : undefined}
              aria-label={isChatListening ? 'Parar gravação' : 'Falar por voz'}
              title={isChatListening ? 'Parar gravação' : 'Falar por voz'}
              onClick={() => {
                if (!isChatListening) speechBaseDraftRef.current = draft.trim()
                toggleChatMic()
              }}
            >
              <Mic size={15} />
            </button>
            <button type="submit" className="brief-ai-send" disabled={!draft.trim()} aria-label="Enviar mensagem">
              <ArrowUp size={15} />
            </button>
          </form>
        </section>
      )}

      {(tab === "entregas" || tab === "designs" || tab === "arquivos") && (
        <section className="ss-proj-designs">
          {loadingAssets ? (
            <div className="ui-empty">Carregando designs...</div>
          ) : designList.length === 0 ? (
            <div className="ui-empty boxed">
              <div className="empty-icon"><ImageIcon size={18} /></div>
              <h2>Nenhum design enviado ainda</h2>
              <p>Assim que a equipe finalizar a primeira versão, todas as peças aparecerão aqui para revisão e aprovação.</p>
            </div>
          ) : (
            <div className="ss-designs-grid">
              {designList.map((design) => {
                const isApproved = approved.includes(design.id)
                const name = cleanDecodedText(design.name)
                const url = designLink(design.id)
                const favoriteKey = designFavoriteKey(design.id, workspace?.id, currentUser?.id)
                const favorite = favoriteKey ? designFavoriteChanges[favoriteKey] ?? readDesignFavorite(favoriteKey) ?? Boolean(project.favorite || isApproved) : false
                return (
                  <article key={design.id} className="ss-design-card">
                    <button type="button" className="ss-design-card__thumb" onClick={() => openReview(design.id)} aria-label={`Revisar ${name}`}>
                      <DeliveryPreview key={design.id} delivery={design} />
                      {design.aiGenerated && <span className="ss-rail-ai-chip"><Sparkles size={10} /> IA</span>}
                    </button>
                    <div className="ss-design-card__foot">
                      <div className="project-design-caption">
                        <span className="ss-design-card__name" title={name}>{name}</span>
                        <span className={`ss-design-card__status${isApproved ? ' is-approved' : ''}`}><i /> {isApproved ? 'Aprovado' : 'Em revisão'}</span>
                      </div>
                      <ProjectMenu label={`Ações de ${name}`} trigger={<Ellipsis size={18} />}>
                        <button type="button" onClick={() => navigate(projectPath(project.id, `mensagens?design=${design.id}`))}><MessageSquareText size={15} /> Conversar sobre esta entrega</button>
                        <button type="button" disabled={!favoriteKey} onClick={() => {
                          if (!favoriteKey) return
                          try {
                            localStorage.setItem(favoriteKey, String(!favorite))
                            setDesignFavoriteChanges((current) => ({ ...current, [favoriteKey]: !favorite }))
                            notify(favorite ? 'Arquivo removido dos favoritos' : 'Arquivo adicionado aos favoritos')
                          } catch { notify('Não foi possível atualizar os favoritos') }
                        }}><Bookmark size={15} /> {favorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}</button>
                        {(design.fileUrl || design.textContent) && <button type="button" onClick={() => void downloadOne(designDownload(design))}><Download size={15} /> Baixar</button>}
                        <button type="button" onClick={() => void shareDesign(design, url)}><Share2 size={15} /> Compartilhar</button>
                        {(design.fileUrl || design.textContent) && <button type="button" onClick={() => void openFolderPicker(design)}><FolderPlus size={15} /> Adicionar a uma pasta</button>}
                      </ProjectMenu>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      )}
        </div>

        {showRightRail && !narrow && detailsPanel}
      </div>

      {showRightRail && narrow && !resourceLink && !filePreview && <ProjectDialog title="Detalhes do projeto" drawer onClose={() => setDetailsOpen(false)}>{detailsPanel}</ProjectDialog>}
      {inviteOpen && <ProjectInvite members={members || []} projectName={project.name} projectUrl={projectUrl} onCopy={() => void copyLink(projectUrl)} onClose={() => setInviteOpen(false)} />}
      {groupModalOpen && (
        <ProjectDialog title="Adicionar projeto a um grupo" onClose={() => { if (!savingGroup) setGroupModalOpen(false) }}>
          <form
            className="project-dialog-form"
            onSubmit={async (event) => {
              event.preventDefault()
              const clean = groupDraft.trim()
              if (!clean) return
              setSavingGroup(true)
              try {
                await setProjectGroup(project.id, clean)
                setGroupModalOpen(false)
              } finally {
                setSavingGroup(false)
              }
            }}
          >
            <p style={{ fontSize: 13, color: '#6b7280', marginBottom: 4 }}>
              Agrupe projetos relacionados sob uma mesma campanha ou iniciativa (ex.: Lançamento Q1, Black Friday).
            </p>
            <label>
              <span>Nome do grupo (existente ou novo)</span>
              <input
                autoFocus
                value={groupDraft}
                maxLength={80}
                onChange={(e) => setGroupDraft(e.target.value)}
                placeholder="Ex.: Campanha Lançamento Q1"
                required
              />
            </label>
            {workspaceGroups.length > 0 && (
              <div className="ss-group-picker-list">
                <span className="ss-group-picker-label">Grupos existentes</span>
                <div className="ss-group-picker-chips">
                  {workspaceGroups.map((g) => (
                    <button
                      key={g.name}
                      type="button"
                      className={`ss-group-picker-chip${groupDraft.trim() === g.name ? ' is-selected' : ''}`}
                      onClick={() => setGroupDraft(g.name)}
                    >
                      <span>{g.name}</span>
                      <small>{g.count}</small>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <footer>
              {project.groupName && (
                <button
                  type="button"
                  className="ui-button"
                  style={{ marginRight: 'auto' }}
                  disabled={savingGroup}
                  onClick={async () => {
                    setSavingGroup(true)
                    try {
                      await setProjectGroup(project.id, null)
                      setGroupModalOpen(false)
                    } finally {
                      setSavingGroup(false)
                    }
                  }}
                >
                  Remover do grupo
                </button>
              )}
              <button type="button" className="ui-button" onClick={() => setGroupModalOpen(false)} disabled={savingGroup}>
                Cancelar
              </button>
              <button type="submit" className="ui-button primary" disabled={savingGroup || !groupDraft.trim()}>
                {savingGroup ? 'Salvando...' : 'Salvar'}
              </button>
            </footer>
          </form>
        </ProjectDialog>
      )}
      {resourceLink && (
        <ProjectDialog title="Adicionar link" onClose={() => { if (!savingResource) setResourceLink(null) }}>
          <form className="project-dialog-form" onSubmit={saveResourceLink}>
            <label>Nome<input autoFocus value={resourceLink.name} maxLength={200} onChange={(event) => setResourceLink({ ...resourceLink, name: event.target.value })} required /></label>
            <label>URL<input type="url" value={resourceLink.url} onChange={(event) => setResourceLink({ ...resourceLink, url: event.target.value })} placeholder="https://" maxLength={2000} required /></label>
            <footer><button type="button" className="ui-button" onClick={() => setResourceLink(null)} disabled={savingResource}>Cancelar</button><button type="submit" className="ui-button primary" disabled={savingResource || !resourceLink.name.trim() || !/^https?:\/\//i.test(resourceLink.url.trim())}>Adicionar link</button></footer>
          </form>
        </ProjectDialog>
      )}
      {folderPicker && (
        <ProjectDialog title="Adicionar a uma pasta" onClose={() => { if (!savingFolder) setFolderPicker(null) }}>
          {folderPicker.folders === null ? <p role="status">Carregando pastas do Brand Kit…</p> : folderPicker.folders.length === 0 ? <p>Crie uma pasta no Brand Kit para guardar esta entrega.</p> : (
            <form className="project-dialog-form" onSubmit={addDesignToFolder}>
              <label>Pasta do Brand Kit<select value={destinationFolder} onChange={(event) => setDestinationFolder(event.target.value)} required><option value="">Selecione uma pasta</option>{folderPicker.folders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}</select></label>
              <footer><button type="submit" className="ui-button primary" disabled={!destinationFolder || savingFolder}>{savingFolder ? 'Adicionando…' : 'Adicionar arquivo'}</button></footer>
            </form>
          )}
        </ProjectDialog>
      )}
      {filePreview && (
        <FilePreviewModal
          file={filePreview}
          onClose={() => setFilePreview(null)}
        />
      )}
      {tab !== 'mensagens' && (
        <ProjectClosureCard
          projectId={project.id}
          projectName={project.name}
          userName={currentUser?.name || 'Você'}
          externalSurveyOpen={Boolean(surveyTarget)}
          surveyTaskId={surveyTarget?.taskId || null}
          surveyTaskTitle={surveyTarget?.taskTitle || null}
          onExternalSurveyClose={() => setSurveyTarget(null)}
          surveyOnly
          onNotify={notify}
        />
      )}
    </div>
  )
}

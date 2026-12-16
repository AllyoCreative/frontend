import { useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowUp,
  Bookmark,
  Calendar,
  CheckCircle2,
  Circle,
  Download,
  ExternalLink,
  Eye,
  FileText,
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
import { ResponsibleAvatarStack } from '../components/ResponsibleAvatarStack'
import { StatusPill } from '../components/StatusPill'
import { api, resolveStorageUrl, type DesignSummary, type ProjectBriefingSummary, type ProjectFileSummary } from '../services/api'
import { socket, type SocketEventPayload } from '../services/socket'
import type { Project, ProjectTask, TaskBriefing } from '../types'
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

interface ProjectTimelineEvent {
  id: string
  date: Date
  title: string
  detail: string
  completed?: boolean
}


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
  const date = new Date(value)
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

function projectTimeline(project: Project, tasks: ProjectTask[], designs: DesignSummary[]): ProjectTimelineEvent[] {
  const events: ProjectTimelineEvent[] = []
  const createdAt = validDate(project.createdAt)
  const updatedAt = validDate(project.updatedAt)

  if (createdAt) events.push({ id: 'project-created', date: createdAt, title: 'Briefing enviado', detail: 'Projeto criado pelo cliente' })

  tasks.forEach((task) => {
    const taskCreatedAt = validDate(task.createdAt)
    const taskUpdatedAt = validDate(task.updatedAt)
    if (taskCreatedAt) events.push({ id: `task-created-${task.id}`, date: taskCreatedAt, title: task.title, detail: 'Tarefa adicionada ao projeto' })
    if (taskUpdatedAt && taskCreatedAt && taskUpdatedAt.getTime() - taskCreatedAt.getTime() > 1_000 && task.status !== 'A iniciar') {
      events.push({
        id: `task-updated-${task.id}`,
        date: taskUpdatedAt,
        title: task.title,
        detail: task.status === 'Concluído' ? 'Tarefa concluída' : `Status alterado para ${task.status.toLowerCase()}`,
        completed: task.status === 'Concluído',
      })
    }
  })

  designs.forEach((design) => {
    const designCreatedAt = validDate(design.createdAt)
    if (designCreatedAt) events.push({ id: `design-${design.id}`, date: designCreatedAt, title: cleanDecodedText(design.name), detail: `${design.version} enviada para revisão`, completed: design.approved })
  })

  if (updatedAt && createdAt && updatedAt.getTime() - createdAt.getTime() > 1_000 && project.status !== 'Concluído') {
    events.push({ id: 'project-updated', date: updatedAt, title: `Projeto ${project.status.toLowerCase()}`, detail: `${project.progress}% do projeto concluído` })
  }

  return events.sort((left, right) => left.date.getTime() - right.date.getTime()).slice(-12)
}

function _OverviewTimeline({ project, tasks, designs }: { project: Project; tasks: ProjectTask[]; designs: DesignSummary[] }) {
  const projectCompleted = project.status === 'Concluído' || (tasks.length > 0 && tasks.every((task) => task.status === 'Concluído'))
  const createdAt = validDate(project.createdAt) || new Date()
  const activity = projectTimeline(project, tasks, designs).filter((event) => event.id !== 'project-created')
  const latestActivity = activity.at(-1)
  const completedMilestone = projectCompleted ? {
    id: 'project-finished',
    date: validDate(project.updatedAt) || latestActivity?.date || createdAt,
    title: 'Projeto concluído',
    detail: 'Todas as tarefas foram finalizadas',
  } : latestActivity?.completed ? latestActivity : null
  const events = activity.filter((event) => event.id !== completedMilestone?.id && !(projectCompleted && event.completed)).slice(-8)
  const formatDateTime = (date: Date) => `${date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '')} · ${date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
  return (
    <article className="overview-timeline-card">
      <header><h2>Timeline do projeto</h2><span>Arraste para ver o histórico</span></header>
      <div className="overview-timeline-viewport" tabIndex={0} aria-label="Histórico do projeto">
        <ol className="overview-timeline-list">
          <li className="overview-timeline-step is-start">
            <span className="overview-timeline-node"><Flag size={15} /></span>
            <article><time>{formatDateTime(createdAt)}</time><strong>Briefing enviado</strong><p>Projeto criado</p></article>
          </li>
          {events.map((event) => (
            <li className={`overview-timeline-step${event.completed ? ' is-complete' : ''}`} key={event.id}>
              <span className="overview-timeline-node"><Circle size={9} fill="currentColor" /></span>
              <article><time>{formatDateTime(event.date)}</time><strong>{event.title}</strong><p>{event.detail}</p></article>
            </li>
          ))}
          <li className={`overview-timeline-step is-finish${completedMilestone ? ' is-complete' : ''}`}>
            <span className="overview-timeline-node"><Rocket size={15} /></span>
            <article>
              <time>{completedMilestone ? formatDateTime(completedMilestone.date) : 'Próximo marco'}</time>
              <strong>{completedMilestone?.title || 'Conclusão do projeto'}</strong>
              <p>{completedMilestone?.detail || 'Aguardando as tarefas'}</p>
            </article>
          </li>
        </ol>
      </div>
    </article>
  )
}

function _ProjectBriefing({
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
  const links = briefing.creativeDirection.filter((item) => item.startsWith('Referência: ')).map((item) => item.replace('Referência: ', ''))
  const directions = briefing.creativeDirection.filter((item) => !item.startsWith('Referência: '))
  const briefingFiles = files.filter((file) => file.category === 'briefing')
  return (
    <article className="project-briefing-card">
      <header>
        <div>
          <h2>Briefing do projeto</h2>
          <p>{briefing.deliveryDate || project.deadline} <b>•</b> {briefing.creditsEstimated} créditos estimados <b>•</b> {briefing.estimatedHours} horas úteis</p>
        </div>
        <button onClick={onDuplicate}>Duplicar briefing</button>
      </header>
      <img className="project-briefing-divider" src={figmaAsset('overview.imgLine29')} alt="" />
      <section>
        <h3>Visão geral do projeto</h3>
        <p>{briefing.overview || project.description}</p>
      </section>
      <section><h3>Pedido</h3><p>{briefing.objective}</p>{briefing.audience && <p><strong>Público:</strong> {briefing.audience}</p>}{briefing.tone && <p><strong>Tom:</strong> {briefing.tone}</p>}</section>
      <section>
        <h3>Entregável</h3>
        <ol>{briefing.deliverables.map((item) => <li key={item}>{item}</li>)}</ol>
      </section>
      <section>
        <h3>Formatos</h3>
        <ol>{briefing.formats.map((item) => <li key={item}>{item}</li>)}</ol>
      </section>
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
  if (type.startsWith('image/') || Boolean(delivery.thumbnailUrl) || /\.(png|jpe?g|webp|gif|svg)(?:$|[?&\s])/i.test(source)) return 'image'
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

function DeliveryPreview({ delivery }: { delivery: DesignSummary }) {
  const kind = deliveryKind(delivery)
  const previewUrl = resolveStorageUrl(delivery.thumbnailUrl || delivery.fileUrl)
  const [previewFailed, setPreviewFailed] = useState(false)
  if (kind === 'image' && previewUrl && !previewFailed) return <img src={previewUrl} alt={delivery.name} onError={() => setPreviewFailed(true)} />
  if (kind === 'image') return <span className="project-delivery-file"><ImageIcon size={38} /><strong>Imagem</strong><small>Não foi possível carregar a prévia. Abra a entrega para tentar novamente.</small></span>
  if (kind === 'copy') {
    const { plainText: content, wordCount } = parseCopyContent(delivery.textContent)
    return <span className="project-delivery-copy">
      <span className="project-delivery-copy__meta"><MessageSquareText size={22} /><small>Copy para aprovação</small></span>
      <p>{content || 'Abra para revisar o texto desta entrega.'}</p>
      <small className="project-delivery-copy__hint">{wordCount ? `${wordCount} ${wordCount === 1 ? 'palavra' : 'palavras'} · ` : ''}Abra para comentar trechos</small>
    </span>
  }
  if (kind === 'pdf') return <span className="project-delivery-file project-delivery-file--pdf"><FileText size={38} /><strong>PDF</strong><small>Abra para visualizar o documento</small></span>
  if (kind === 'video') return <span className="project-delivery-file project-delivery-file--video"><Play size={38} /><strong>Vídeo</strong><small>Abra para reproduzir</small></span>
  return <span className="project-delivery-file"><FileText size={38} /><strong>Arquivo</strong><small>Prévia indisponível</small></span>
}

export function ProjectDetailPage() {
  const { id = '', tab = 'visao-geral' } = useParams()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { projects, currentUser, allyoTeam, notify } = useApp()
  const project = useMemo(() => projects.find((item) => item.id === id), [id, projects])
  const [messageList, setMessageList] = useState<ChatMessage[]>([])
  const [designList, setDesignList] = useState<DesignSummary[]>([])
  const [projectFiles, setProjectFiles] = useState<ProjectFileSummary[]>([])
  const [briefing, setBriefing] = useState<ProjectBriefingSummary | null>(null)
  const [projectTasks, setProjectTasks] = useState<ProjectTask[]>(() => project?.tasksList || [])
  const [loadedAssetsFor, setLoadedAssetsFor] = useState<string | null>(null)
  const [uploadingFile, setUploadingFile] = useState(false)
  const [draft, setDraft] = useState('')
  const [approved, setApproved] = useState<number[]>([])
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
    return taskAssignees.length > 0 ? taskAssignees : project?.team || []
  }, [project?.team, projectTasks])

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
    const senderName = currentUser?.name || 'Cliente'
    const senderInitials = currentUser?.avatarInitials || 'LC'

    setMessageList((current) => [
      ...current,
      { id: tempId, person: senderName, role: 'Cliente', initials: senderInitials, text, time: 'Agora', mine: true }
    ])
    notify('Mensagem enviada')

    try {
      const saved = await api.sendMessage(project.id, text)
      setMessageList((current) => current.map((m) => m.id === tempId ? { ...m, id: saved.id } : m))
    } catch (err) {
      console.warn('Failed to sync message with backend:', err)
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
    if (result.taskId) {
      setProjectTasks((current) => current.map((task) => task.id === result.taskId ? {
        ...task,
        status: nextApproved ? 'Concluído' : 'Em revisão',
        delivery: nextApproved ? 'Aprovado' : 'Aguardando aprovação',
      } : task))
    }
  }

  const openReview = (designId: number) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.set('file', String(designId))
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

  const uploadProjectFile = async (file: File) => {
    if (!project || uploadingFile) return
    setUploadingFile(true)
    try {
      const uploaded = await api.uploadFile(file, 'project-files')
      const saved = await api.addProjectFile(project.id, {
        name: file.name,
        fileKey: uploaded.fileKey,
        contentType: uploaded.contentType,
        sizeBytes: uploaded.sizeBytes,
        category: 'arquivo',
      })
      setProjectFiles((current) => [saved, ...current])
      notify(`${file.name} enviado com sucesso`)
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Não foi possível enviar o arquivo')
    } finally {
      setUploadingFile(false)
      if (projectFileInputRef.current) projectFileInputRef.current.value = ''
    }
  }

  const [showRightRail, setShowRightRail] = useState(true)
  const [bookmarked, setBookmarked] = useState(false)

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
  const projectCompleted = projectTasks.length > 0 && projectTasks.every((task) => task.status === 'Concluído')
  const projectStatus: Project['status'] = projectCompleted
    ? 'Concluído'
    : projectTasks.length > 0 && project.status === 'Concluído'
      ? projectTasks.some((task) => task.status === 'Em revisão') ? 'Em revisão' : 'Em andamento'
      : project.status
  const displayedProject = projectStatus === project.status && !projectCompleted
    ? project
    : { ...project, status: projectStatus, progress: projectCompleted ? 100 : project.progress }
  const expandedTask = projectTasks.find((task) => task.id === expandedTaskId) || null
  void [_unusedMessageTools, _OverviewTimeline, _ProjectBriefing, _deliveryTypeLabel, _CollectionPreview, _startEditingTaskBriefing, _saveTaskBriefing];
  void (Boolean(expandedTask && editingTaskId === expandedTask.id && taskBriefingDraft))

  const railDesigns = designList.slice(0, 3)
  const extraDesignsCount = Math.max(0, designList.length - 3)
  const shortProjectId = project.id.slice(0, 6).toUpperCase()

  const targetDelivery = loadedAssetsFor === id ? designList.find((item) => item.id === reviewing) : undefined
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
          navigate(`/projetos/${project.id}/mensagens`, { replace: true })
        }}
        onOpenProjectDesigns={() => {
          const galleryParams = new URLSearchParams(searchParams)
          galleryParams.delete('file')
          navigate({ pathname: `/projetos/${project.id}/entregas`, search: galleryParams.toString() }, { replace: true })
        }}
      />
    )
  }

  return (
    <div className={`ss-project-page project-detail-page project-detail-page--${tab}`}>
      <input
        ref={projectFileInputRef}
        className="project-visually-hidden"
        type="file"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) void uploadProjectFile(file)
        }}
      />

      <header className="page-breadcrumb" style={{ margin: 0 }}>
        <div>
          <button type="button" className="breadcrumb-link" onClick={() => navigate('/projetos')}>
            Projetos
          </button>
          <span aria-hidden="true">›</span>
          <strong>{project.name}</strong>
          <button
            type="button"
            className="ui-icon"
            aria-label="Salvar projeto nos favoritos"
            aria-pressed={bookmarked}
            onClick={() => {
              setBookmarked((b) => !b)
              notify(bookmarked ? 'Removido dos favoritos.' : 'Projeto salvo nos favoritos.')
            }}
          >
            <Bookmark size={14} fill={bookmarked ? 'currentColor' : 'none'} />
          </button>
        </div>
        <div className="ui-tools">
          <button type="button" className="ui-button compact" onClick={() => navigate('/conta?tab=time')}>
            Convidar
          </button>
          <button
            type="button"
            className="ui-icon"
            aria-label="Copiar link do projeto"
            title="Copiar link"
            onClick={() => {
              void navigator.clipboard?.writeText(window.location.href)
              notify('Link do projeto copiado.')
            }}
          >
            <Link2 size={15} />
          </button>
        </div>
      </header>

      <nav className="detail-tabs ss-project-tabs" aria-label="Seções do projeto">
        <NavLink to={`/projetos/${project.id}/visao-geral`} className={`ss-proj-tab${tab === 'visao-geral' ? ' is-active' : ''}`}>
          Plano
        </NavLink>
        <NavLink to={`/projetos/${project.id}/mensagens`} className={`ss-proj-tab${tab === 'mensagens' ? ' is-active' : ''}`}>
          Chat
        </NavLink>
        <NavLink to={`/projetos/${project.id}/entregas`} className={`ss-proj-tab${tab === 'entregas' || tab === 'designs' ? ' is-active' : ''}`}>
          Designs {designList.length > 0 && <span className="ss-proj-tab__count">{designList.length}</span>}
        </NavLink>
        <button
          type="button"
          className="ui-icon"
          style={{ marginLeft: 'auto' }}
          aria-label={showRightRail ? 'Ocultar propriedades' : 'Mostrar propriedades'}
          onClick={() => setShowRightRail((r) => !r)}
        >
          <PanelRight size={16} strokeWidth={1.7} />
        </button>
      </nav>

      <div className={`detail-layout${showRightRail ? '' : ' wide'}`}>
        <div className="ss-project-main">

      {tab === 'visao-geral' && (
        <section className="project-overview ss-plan-view">
          <div className="ss-plan-title-row">
            <h1>{project.name}</h1>
            <span className="ui-badge">Versão 1</span>
          </div>

          <div className="ss-plan-timeline">
            <h2>Cronograma</h2>
            <div className="ss-plan-timeline__bar">
              <span className="ss-plan-timeline__node is-done"><Flag size={12} /></span>
              <span className="ss-plan-timeline__track">
                <i style={{ width: `${Math.max(18, displayedProject.progress || 25)}%` }} />
              </span>
              <span className="ss-plan-timeline__node"><Rocket size={12} /></span>
            </div>
            <div className="ss-plan-timeline__cards">
              <div className="ss-plan-milestone">
                <small>Briefing</small>
                <strong>Projeto enviado</strong>
              </div>
              <div className="ss-plan-milestone">
                <small>Status atual</small>
                <strong>{projectStatus}</strong>
              </div>
              <div className="ss-plan-milestone" style={{ marginLeft: 'auto' }}>
                <small>Entrega prevista</small>
                <strong>{formatProjectDeadline(project.deadline)}</strong>
              </div>
            </div>
          </div>

          <div className="ss-plan-estimate">
            <h2>Estimativa</h2>
            <p>
              {briefing?.creditsEstimated
                ? `${briefing.creditsEstimated} créditos estimados · ${project.service || "Produção criativa Allyo"} · Prazo: ${formatProjectDeadline(project.deadline)}.`
                : "Nossa equipe está consolidando a estimativa e compartilhará os detalhes com você em breve."}
            </p>
          </div>

          <div className="ss-plan-brief">
            <h2>Briefing do projeto</h2>
            <div className="ss-plan-brief-block">
              <h3>Descrição</h3>
              <p>{project.description || briefing?.overview || "Briefing cadastrado no workspace."}</p>
            </div>
            {briefing?.overview && briefing.overview !== project.description && (
              <div className="ss-plan-brief-block">
                <h3>Escopo</h3>
                <p style={{ whiteSpace: "pre-wrap" }}>{briefing.overview}</p>
              </div>
            )}
            {briefing?.deliverables && briefing.deliverables.length > 0 && (
              <div className="ss-plan-brief-block">
                <h3>Entregáveis</h3>
                <ul>
                  {briefing.deliverables.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </div>
            )}
            {briefing?.objective && (
              <div className="ss-plan-brief-block">
                <h3>Objetivo e estratégia</h3>
                <p>{briefing.objective}</p>
              </div>
            )}
            {briefing?.creativeDirection && briefing.creativeDirection.length > 0 && (
              <div className="ss-plan-brief-block">
                <h3>Direção criativa</h3>
                <ul>
                  {briefing.creativeDirection.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </div>
            )}
          </div>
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
                  <strong>{briefing?.creditsEstimated || 4} cr</strong>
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

            {designList.length > 0 && (
              <div className="inbox-delivery-group">
                <div className="inbox-delivery-group__head">
                  <span>DESIGNS ENTREGUES · {designList.length} arquivo(s)</span>
                  {designList.some((d) => !approved.includes(d.id)) && (
                    <span className="inbox-pending-pill">Ação pendente</span>
                  )}
                </div>
                {designList.map((design) => {
                  const isApproved = approved.includes(design.id)
                  return (
                    <div key={design.id} className="inbox-delivery-card">
                      <button
                        type="button"
                        className="inbox-delivery-thumb"
                        onClick={() => openReview(design.id)}
                        aria-label={`Visualizar ${cleanDecodedText(design.name)}`}
                      >
                        {design.fileUrl ? (
                          <img src={resolveStorageUrl(design.fileUrl)} alt={cleanDecodedText(design.name)} />
                        ) : (
                          <span>{design.version || "v1"}</span>
                        )}
                      </button>
                      <div className="inbox-delivery-info">
                        <div className="inbox-delivery-badges">
                          <span className={isApproved ? "inbox-status-approved" : "inbox-status-waiting"}>
                            {isApproved ? "Aprovado" : "Aguardando aprovação"}
                          </span>
                          <span className="ui-badge">{design.version || "Versão 1"}</span>
                          <span className="inbox-ai-badge" tabIndex={0}>
                            <Sparkles size={11} /> IA
                            <span className="inbox-ai-tooltip" role="tooltip">Contém material gerado por IA</span>
                          </span>
                        </div>
                        <strong className="inbox-delivery-name">{cleanDecodedText(design.name)}</strong>
                        {!isApproved && (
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
                              onClick={() => void handleApprovalChange(design.id, true)}
                            >
                              <CheckCircle2 size={13} /> Marcar como aprovado
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            <div className="ss-proj-chat__list">
              {messageList.length === 0 ? (
                <p style={{ textAlign: "center", color: "var(--muted)", fontSize: 13, padding: "24px 0" }}>
                  Converse com a equipe do projeto aqui — envie referências, links ou dúvidas.
                </p>
              ) : (
                messageList.map((msg) => (
                  <div key={msg.id} className={`ss-proj-msg${msg.mine ? " is-mine" : ""}`}>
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
                      <p>{cleanDecodedText(msg.text)}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <form className="ss-proj-composer" onSubmit={sendMessage}>
            <button type="button" className="ui-icon" aria-label="Anexar arquivo" onClick={() => projectFileInputRef.current?.click()}>
              <Plus size={15} />
            </button>
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Digite sua resposta..."
              aria-label="Digite sua resposta"
            />
            <button type="button" className="ui-icon" aria-label="Áudio" onClick={() => notify("Digite sua resposta para enviar à equipe.")}>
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
                return (
                  <article key={design.id} className="ss-design-card">
                    <button
                      type="button"
                      className="ss-design-card__thumb"
                      onClick={() => openReview(design.id)}
                      aria-label={`Revisar ${cleanDecodedText(design.name)}`}
                    >
                      {design.fileUrl ? (
                        <img src={resolveStorageUrl(design.fileUrl)} alt={cleanDecodedText(design.name)} />
                      ) : (
                        <DeliveryPreview delivery={design} />
                      )}
                      <span className="ss-rail-ai-chip" style={{ left: "auto", right: 8, bottom: 8 }}>
                        <Sparkles size={10} /> IA
                      </span>
                    </button>
                    <div className="ss-design-card__foot">
                      <span className="ss-design-card__name" title={cleanDecodedText(design.name)}>
                        {cleanDecodedText(design.name)}
                      </span>
                      <span className={`ss-design-card__status${isApproved ? " is-approved" : ""}`}>
                        <i /> {isApproved ? "Aprovado" : "Em revisão"}
                      </span>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      )}
        </div>

        {showRightRail && (
          <aside className="detail-rail ss-project-rail" aria-label="Propriedades do projeto">
            <details className="page-card" open>
              <summary>Propriedades</summary>
              <ul className="ss-prop-list">
                <li>
                  <Circle size={14} strokeWidth={1.7} />
                  <StatusPill status={projectStatus} />
                </li>
                <li>
                  <Zap size={14} strokeWidth={1.7} />
                  <span>Entrega: 48h+</span>
                </li>
                <li>
                  <ResponsibleAvatarStack names={projectAssignees} members={allyoTeam} label="Equipe responsável" showEmpty />
                  <span>{projectAssignees[0] || 'Equipe Allyo'}</span>
                </li>
                <li>
                  <Calendar size={14} strokeWidth={1.7} />
                  <span>Prazo: {formatProjectDeadline(project.deadline)}</span>
                </li>
                <li>
                  <Users size={14} strokeWidth={1.7} />
                  <span>{project.service || 'Allyo Space'}</span>
                </li>
                <li>
                  <Send size={14} strokeWidth={1.7} />
                  <span>Solicitado por {currentUser?.name || 'Cliente'}</span>
                </li>
                <li>
                  <Hash size={14} strokeWidth={1.7} />
                  <span>ID {shortProjectId}</span>
                </li>
              </ul>
            </details>

            <details className="page-card" open>
              <summary style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span>Recursos</span>
                <button
                  type="button"
                  className="ui-icon"
                  aria-label="Adicionar recurso"
                  onClick={(e) => {
                    e.preventDefault()
                    projectFileInputRef.current?.click()
                  }}
                >
                  <Plus size={14} />
                </button>
              </summary>
              {projectFiles.length === 0 ? (
                <p style={{ fontSize: 12.5, color: 'var(--muted)', margin: 0 }}>
                  Adicione os arquivos e links que a equipe deve usar como referência.
                </p>
              ) : (
                <div className="ss-rail-files">
                  {projectFiles.slice(0, 4).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className="ss-rail-file-chip"
                      onClick={() => setFilePreview({
                        name: cleanDecodedText(f.name),
                        url: resolveStorageUrl(f.fileUrl),
                        sizeBytes: f.sizeBytes,
                        contentType: f.contentType,
                      })}
                    >
                      <FileText size={13} />
                      <span>{cleanDecodedText(f.name)}</span>
                    </button>
                  ))}
                </div>
              )}
            </details>

            <details className="page-card" open>
              <summary style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span>Designs</span>
                {designList.length > 0 && (
                  <Download size={14} style={{ color: 'var(--muted)' }} />
                )}
              </summary>
              {designList.length === 0 ? (
                <p style={{ fontSize: 12.5, color: 'var(--muted)', margin: 0 }}>
                  Os designs aparecem aqui assim que a equipe realizar as entregas.
                </p>
              ) : (
                <>
                  <div className="ss-rail-designs-grid">
                    {railDesigns.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        className="ss-rail-design-thumb"
                        onClick={() => openReview(d.id)}
                      >
                        {d.fileUrl ? (
                          <img src={resolveStorageUrl(d.fileUrl)} alt={cleanDecodedText(d.name)} />
                        ) : (
                          <span>{d.version || 'Design'}</span>
                        )}
                        <span className="ss-rail-ai-chip"><Sparkles size={10} /> IA</span>
                      </button>
                    ))}
                    {extraDesignsCount > 0 && (
                      <button
                        type="button"
                        className="ss-rail-design-more"
                        onClick={() => navigate(`/projetos/${project.id}/entregas`)}
                      >
                        +{extraDesignsCount}
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    className="ss-rail-view-all"
                    onClick={() => navigate(`/projetos/${project.id}/entregas`)}
                  >
                    Ver todos os {designList.length} →
                  </button>
                </>
              )}
            </details>
          </aside>
        )}
      </div>

      {filePreview && (
        <FilePreviewModal
          file={filePreview}
          onClose={() => setFilePreview(null)}
        />
      )}
    </div>
  )
}

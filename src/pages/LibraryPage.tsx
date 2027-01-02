import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowUpDown,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileArchive,
  FileImage,
  FileText,
  FileVideo,
  Folder,
  FolderPlus,
  LayoutGrid,
  List,
  ListFilter,
  MoreVertical,
  Music,
  PanelLeft,
  PenTool,
  Plug,
  Search,
  Share2,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react'
import { FilePreviewModal, type PreviewableFile } from '../components/FilePreviewModal'
import { BrandModelModal, type BrandModelSummary } from '../components/BrandModelModal'
import { DashedFolderSvg } from '../components/SupersideIcons'
import { useApp } from '../AppContext'
import { designFavoriteKey, readDesignFavorite } from '../utils/designFavorites'
import { api, type BrandKitFolder, type GlobalLibraryItem } from '../services/api'

type SidebarSection = 'full' | 'favorites' | 'brand' | 'projects'
type FullTypeTab = 'all' | 'assets' | 'briefs' | 'artifacts' | 'folders'
type ProjectSubTab = 'all' | 'open' | 'attention' | 'closed'
type SortOption = 'newest' | 'oldest' | 'az' | 'za'
type FilterSubmenu = 'root' | 'service' | 'type' | 'project'

const GUIDED_BRAND_FOLDERS: Array<{ key: string; name: string; preview: string; description: string }> = [
  { key: 'imagens', name: 'Imagens', preview: 'images', description: 'Fotografia, direção de arte e referências visuais' },
  { key: 'templates', name: 'Templates', preview: 'templates', description: 'Modelos editáveis, apresentações e layouts base' },
  { key: 'fontes', name: 'Fontes', preview: 'type', description: 'Famílias tipográficas, pesos e arquivos de fonte' },
  { key: 'outros', name: 'Outros', preview: 'other', description: 'Materiais complementares e arquivos diversos da marca' },
  { key: 'diretrizes', name: 'Diretrizes', preview: 'guidelines', description: 'Brandbook, tom de voz e regras de uso da marca' },
  { key: 'melhores trabalhos', name: 'Melhores trabalhos', preview: 'best_work', description: 'Peças de referência que melhor representam a marca' },
  { key: 'logos', name: 'Logos', preview: 'logos', description: 'Versões principais, reduzidas, símbolos e aplicações' },
  { key: 'ilustracoes', name: 'Ilustrações', preview: 'illustrations', description: 'Ilustrações proprietárias, grafismos e texturas' },
  { key: 'icones', name: 'Ícones', preview: 'icons', description: 'Biblioteca de ícones e elementos gráficos da marca' },
]

const LIBRARY_FILE_TYPES: Array<{ id: string; label: string; match: RegExp }> = [
  { id: '3d', label: '3D/AR', match: /\.(glb|gltf|usdz|obj|fbx|blend)$/i },
  { id: 'adobe', label: 'Adobe', match: /\.(psd|ai|indd|aep|prproj|xd)$/i },
  { id: 'documents', label: 'Documentos', match: /\.(docx?|txt|md|rtf)$/i },
  { id: 'figma', label: 'Figma', match: /\.fig$|figma/i },
  { id: 'fonts', label: 'Fontes', match: /\.(ttf|otf|woff2?)$/i },
  { id: 'images', label: 'Imagens', match: /\.(png|jpe?g|webp|gif|svg|avif)$|image\//i },
  { id: 'links', label: 'Links', match: /^https?:\/\//i },
  { id: 'pdf', label: 'PDF', match: /\.pdf$|application\/pdf/i },
  { id: 'presentations', label: 'Apresentações', match: /\.(pptx?|key)$/i },
  { id: 'audios', label: 'Áudios', match: /\.(mp3|wav|aac|ogg|m4a)$|audio\//i },
  { id: 'videos', label: 'Vídeos', match: /\.(mp4|webm|mov|m4v)$|video\//i },
  { id: 'spreadsheets', label: 'Planilhas', match: /\.(xlsx?|csv)$/i },
  { id: 'zip', label: 'ZIP', match: /\.(zip|rar|7z|tar\.gz)$/i },
]

function isVideoUrl(url?: string | null, name?: string | null) {
  return /\.(mp4|webm|mov|m4v)(?:$|[?&\s])/i.test(`${name || ''} ${url || ''}`)
}

function isImageUrl(url?: string | null, contentType?: string | null, name?: string | null) {
  if (contentType?.startsWith('image/')) return true
  if (isVideoUrl(url, name)) return false
  return Boolean(url && /\.(png|jpe?g|webp|gif|svg|avif)(?:$|[?&\s])/i.test(`${name || ''} ${url}`))
}

function fileExtLabel(name?: string | null, contentType?: string | null) {
  const m = (name || '').match(/\.([a-z0-9]{2,5})(?:$|[?#])/i)
  if (m) return m[1].toUpperCase()
  if (contentType?.includes('/')) return contentType.split('/')[1].toUpperCase().slice(0, 8)
  return 'ARQUIVO'
}

type AssetFileKind = 'image' | 'video' | 'font' | 'pdf' | 'archive' | 'design' | 'audio' | 'doc'

function detectAssetFileKind(name?: string | null, url?: string | null, contentType?: string | null): AssetFileKind {
  const hay = `${name || ''} ${url || ''} ${contentType || ''}`
  if (/\.(woff2?|ttf|otf|eot)(?:$|[?&\s])|font\//i.test(hay)) return 'font'
  if (isVideoUrl(url, name) || contentType?.startsWith('video/')) return 'video'
  if (/\.pdf(?:$|[?&\s])|application\/pdf/i.test(hay)) return 'pdf'
  if (/\.(zip|rar|7z|tar\.gz|gz)(?:$|[?&\s])/i.test(hay)) return 'archive'
  if (/\.(fig|ai|psd|eps|sketch|indd|aep|xd|blend|glb|gltf)(?:$|[?&\s])/i.test(hay)) return 'design'
  if (/\.(mp3|wav|aac|ogg|m4a)(?:$|[?&\s])|audio\//i.test(hay)) return 'audio'
  if (isImageUrl(url, contentType, name)) return 'image'
  return 'doc'
}

function cleanFontDisplayName(fileName: string): string {
  return fileName
    .replace(/\.(woff2?|ttf|otf|eot)$/i, '')
    .replace(/-(latin-ext|latin|cyrillic-ext|cyrillic|greek-ext|greek|vietnamese|variable)$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim()
}

function isLikelyLogoOrIcon(name?: string | null, url?: string | null): boolean {
  return /\.svg(?:$|[?#])|\b(logo|icon|icone|symbol|simbolo|lockup|wordmark|favicon|mark|badge|emblem|avatar)\b/i.test(
    `${name || ''} ${url || ''}`,
  )
}

function isLikelyWhiteAsset(name?: string | null, url?: string | null): boolean {
  return /(?:^|[-_\s/.])(white|branco|branca|inverse|negativo|light-on-dark)(?:[-_\s/.]|$)/i.test(
    `${name || ''} ${url || ''}`,
  )
}

function LibraryFileVisual({
  name,
  url,
  thumbnailUrl,
  contentType,
  isFinal,
}: {
  name: string
  url?: string | null
  thumbnailUrl?: string | null
  contentType?: string | null
  isFinal?: boolean
}) {
  const kind = detectAssetFileKind(name, url, contentType)
  const ext = fileExtLabel(name, contentType)
  const imgCandidate = kind === 'image' ? (thumbnailUrl || url || null) : kind === 'video' ? (thumbnailUrl || null) : null
  const [imgFailed, setImgFailed] = useState(false)
  const [containMode, setContainMode] = useState(() => isLikelyLogoOrIcon(name, url))
  const darkStage = isLikelyWhiteAsset(name, url)

  if (kind === 'font') {
    const fontLabel = cleanFontDisplayName(name)
    return (
      <div className="ss-lib-type-tile is-font">
        {isFinal && <span className="ss-lib-final-pill">Final</span>}
        <span className="ss-lib-font-glyph" aria-hidden="true">Aa</span>
        <span className="ss-lib-font-meta">{fontLabel}</span>
        <span className="ss-lib-ext-pill">{ext}</span>
      </div>
    )
  }

  if (kind === 'image' && imgCandidate && !imgFailed) {
    return (
      <div className={`ss-lib-img-stage${containMode ? ' is-contain' : ' is-natural'}${darkStage ? ' is-dark' : ''}`}>
        <img
          src={imgCandidate}
          alt={name}
          loading="lazy"
          onError={() => setImgFailed(true)}
          onLoad={(e) => {
            const img = e.currentTarget
            const w = img.naturalWidth
            const h = img.naturalHeight
            if (!w || !h) return
            const ratio = w / h
            if ((w <= 420 && h <= 420) || ratio > 1.85 || ratio < 0.45) {
              setContainMode(true)
            }
          }}
        />
        {isFinal && <span className="ss-lib-final-pill">Final</span>}
      </div>
    )
  }

  if (kind === 'video') {
    return (
      <div className="ss-lib-type-tile is-video">
        {isFinal && <span className="ss-lib-final-pill">Final</span>}
        {imgCandidate && !imgFailed ? (
          <img src={imgCandidate} alt={name} loading="lazy" className="ss-lib-video-poster" onError={() => setImgFailed(true)} />
        ) : url ? (
          <video src={url} muted playsInline preload="metadata" className="ss-lib-video-poster" />
        ) : (
          <FileVideo size={28} strokeWidth={1.5} />
        )}
        <span className="ss-lib-ext-pill">{ext}</span>
      </div>
    )
  }

  const iconEl =
    kind === 'archive' ? <FileArchive size={26} strokeWidth={1.5} /> :
    kind === 'design' ? <PenTool size={26} strokeWidth={1.5} /> :
    kind === 'audio' ? <Music size={26} strokeWidth={1.5} /> :
    <FileText size={26} strokeWidth={1.5} />

  return (
    <div className={`ss-lib-type-tile is-${kind}`}>
      {isFinal && <span className="ss-lib-final-pill">Final</span>}
      <span className="ss-lib-type-icon">{iconEl}</span>
      <span className="ss-lib-ext-pill">{ext}</span>
    </div>
  )
}

function shortDate(iso?: string | null) {
  if (!iso) return 'Recente'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
}

function briefFavKey(projectId: string, workspaceId?: string, userId?: string) {
  return `allyo:brief-fav:${workspaceId || 'ws'}:${userId || 'u'}:${projectId}`
}

function readBriefFavorite(projectId: string, workspaceId?: string, userId?: string): boolean {
  try {
    return window.localStorage.getItem(briefFavKey(projectId, workspaceId, userId)) === 'true'
  } catch {
    return false
  }
}

export function LibraryPage() {
  const navigate = useNavigate()
  const { currentUser, workspace, projects, brands, notify } = useApp()
  const [searchParams] = useSearchParams()

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [section, setSection] = useState<SidebarSection>(() => {
    const tab = searchParams.get('section')
    return tab === 'favorites' || tab === 'brand' || tab === 'projects' ? tab : 'full'
  })
  const [typeTab, setTypeTab] = useState<FullTypeTab>(() => {
    const initialTab = searchParams.get('tab')
    if (initialTab === 'reports' || initialTab === 'artifacts') return 'artifacts'
    if (initialTab === 'designs' || initialTab === 'assets') return 'assets'
    if (initialTab === 'briefs') return 'briefs'
    if (initialTab === 'brand' || initialTab === 'folders') return 'folders'
    return 'all'
  })
  const [projectSubTab, setProjectSubTab] = useState<ProjectSubTab>('all')
  const [sortBy, setSortBy] = useState<SortOption>('newest')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [search, setSearch] = useState('')
  const [finalOnly, setFinalOnly] = useState(false)
  const [filterProjectId, setFilterProjectId] = useState<string>('')
  const [filterService, setFilterService] = useState<string>('')
  const [selectedFileTypes, setSelectedFileTypes] = useState<string[]>([])
  const [filterPopoverOpen, setFilterPopoverOpen] = useState(false)
  const [filterSubmenu, setFilterSubmenu] = useState<FilterSubmenu>('root')
  const [filterSearch, setFilterSearch] = useState('')
  const [sortPopoverOpen, setSortPopoverOpen] = useState(false)
  const [newMenuOpen, setNewMenuOpen] = useState(false)
  const [openCardMenuId, setOpenCardMenuId] = useState<string | null>(null)
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null)
  const [newFolderModalOpen, setNewFolderModalOpen] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const [creatingFolder, setCreatingFolder] = useState(false)

  const [items, setItems] = useState<GlobalLibraryItem[]>([])
  const [brandFolders, setBrandFolders] = useState<BrandKitFolder[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [brandModels, setBrandModels] = useState<BrandModelSummary[]>([])
  const [brandModelModalOpen, setBrandModelModalOpen] = useState(false)

  useEffect(() => {
    let active = true
    api.getBrandModels()
      .then((res) => { if (active) setBrandModels(res.models || []) })
      .catch(() => {})
    return () => { active = false }
  }, [])

  const handleDeleteBrandModel = async (model: BrandModelSummary) => {
    if (!window.confirm(`Excluir o Brand Model "${model.name}"?`)) return
    try {
      await api.deleteBrandModel(model.id)
      setBrandModels((curr) => curr.filter((m) => m.id !== model.id))
      notify(`Brand Model "${model.name}" excluído.`)
    } catch {
      notify('Não foi possível excluir o Brand Model.')
    }
  }
  const [previewItem, setPreviewItem] = useState<PreviewableFile | null>(null)
  const [favoriteTick, setFavoriteTick] = useState(0)
  const [refreshTick, setRefreshTick] = useState(0)

  const uploadInputRef = useRef<HTMLInputElement | null>(null)
  const uploadTargetFolderRef = useRef<BrandKitFolder | null>(null)
  const defaultBrandName = brands[0]?.name || workspace?.name || 'Marca'
  const defaultBrandId = brands[0]?.id || ''

  const loadData = useCallback(() => {
    setRefreshTick((t) => t + 1)
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([
      api.getLibrary({ search: search.trim() || undefined }).catch(() => ({ items: [] as GlobalLibraryItem[], counts: {} })),
      api.getBrandKit().catch(() => [] as BrandKitFolder[]),
    ]).then(([libRes, kitRes]) => {
      if (!active) return
      setItems(libRes.items || [])
      setBrandFolders(Array.isArray(kitRes) ? kitRes : [])
      setLoading(false)
    })
    return () => { active = false }
  }, [search, refreshTick])

  useEffect(() => {
    const closeMenus = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      if (!target) return
      if (!target.closest('.ss-lib-popover-anchor')) {
        setFilterPopoverOpen(false)
        setFilterSubmenu('root')
        setSortPopoverOpen(false)
        setNewMenuOpen(false)
      }
      if (!target.closest('.ss-lib-card-menu-anchor')) {
        setOpenCardMenuId(null)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFilterPopoverOpen(false)
        setFilterSubmenu('root')
        setSortPopoverOpen(false)
        setNewMenuOpen(false)
        setOpenCardMenuId(null)
        setNewFolderModalOpen(false)
      }
    }
    document.addEventListener('mousedown', closeMenus)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', closeMenus)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  const normalizedBrandFolders = useMemo<BrandKitFolder[]>(() => {
    if (brandFolders.length > 0) return brandFolders
    return GUIDED_BRAND_FOLDERS.map((g) => ({
      id: `guided:${g.key}`,
      name: g.name,
      description: g.description,
      count: '0 arquivos',
      preview: g.preview,
      managedBrandId: defaultBrandId || null,
      brandName: defaultBrandName,
      resources: [],
    }))
  }, [brandFolders, defaultBrandId, defaultBrandName])

  const activeFolder = useMemo(
    () => normalizedBrandFolders.find((f) => f.id === activeFolderId) || null,
    [normalizedBrandFolders, activeFolderId],
  )

  const isFavorite = useCallback(
    (item: GlobalLibraryItem) => {
      void favoriteTick
      if (item.type === 'designs') {
        const stored = readDesignFavorite(designFavoriteKey(item.id.replace(/^design:/, ''), workspace?.id, currentUser?.id))
        return stored ?? item.favorite
      }
      return item.favorite
    },
    [favoriteTick, workspace?.id, currentUser?.id],
  )

  const isBriefFavorite = useCallback(
    (projectId: string) => {
      void favoriteTick
      return readBriefFavorite(projectId, workspace?.id, currentUser?.id)
    },
    [favoriteTick, workspace?.id, currentUser?.id],
  )

  const toggleFavorite = (item: GlobalLibraryItem) => {
    if (item.type === 'designs') {
      const key = designFavoriteKey(item.id.replace(/^design:/, ''), workspace?.id, currentUser?.id)
      const next = !isFavorite(item)
      if (key) {
        try {
          window.localStorage.setItem(key, String(next))
        } catch {
          // ignore
        }
      }
      setFavoriteTick((t) => t + 1)
      notify(next ? 'Adicionado aos favoritos.' : 'Removido dos favoritos.')
    } else {
      notify('Favoritos sincronizados.')
    }
    setOpenCardMenuId(null)
  }

  const toggleBriefFavorite = (projectId: string) => {
    const next = !isBriefFavorite(projectId)
    try {
      window.localStorage.setItem(briefFavKey(projectId, workspace?.id, currentUser?.id), String(next))
    } catch {
      // ignore
    }
    setFavoriteTick((t) => t + 1)
    notify(next ? 'Briefing adicionado aos favoritos.' : 'Briefing removido dos favoritos.')
    setOpenCardMenuId(null)
  }

  const handleUploadToFolder = async (files: FileList | null, targetFolder?: BrandKitFolder | null) => {
    if (!files || files.length === 0) return
    const folder = targetFolder || uploadTargetFolderRef.current || activeFolder || normalizedBrandFolders[0]
    uploadTargetFolderRef.current = null
    if (!folder) {
      notify('Selecione uma pasta da marca para enviar arquivos.')
      return
    }
    setUploading(true)
    try {
      let folderId = folder.id
      if (folderId.startsWith('guided:')) {
        if (!defaultBrandId) {
          notify('Cadastre sua marca em Brand Kit antes de enviar arquivos.')
          return
        }
        const created = await api.createBrandKitFolder({
          brandId: defaultBrandId,
          name: folder.name,
          description: folder.description,
          preview: folder.preview,
        })
        folderId = created.id
        setActiveFolderId(created.id)
      }
      for (const file of Array.from(files)) {
        const uploaded = await api.uploadFile(file, 'brand-kit')
        await api.addBrandKitResource({
          folderId,
          name: file.name,
          meta: fileExtLabel(file.name, uploaded.contentType),
          fileKey: uploaded.fileKey,
          contentType: uploaded.contentType || file.type || undefined,
          sizeBytes: uploaded.sizeBytes || file.size,
        })
      }
      notify(`${files.length} arquivo(s) enviado(s) para "${folder.name}".`)
      loadData()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Não foi possível enviar o arquivo.')
    } finally {
      setUploading(false)
      if (uploadInputRef.current) uploadInputRef.current.value = ''
    }
  }

  const handleAddAssetToBrand = async (item: GlobalLibraryItem) => {
    setOpenCardMenuId(null)
    const targetFolder = normalizedBrandFolders.find((f) => /imagens|melhores|outros/i.test(f.name)) || normalizedBrandFolders[0]
    if (!targetFolder || targetFolder.id.startsWith('guided:')) {
      notify('Abra a aba Marca para salvar este asset.')
      return
    }
    try {
      await api.addBrandKitResource({
        folderId: targetFolder.id,
        name: item.title,
        meta: fileExtLabel(item.title, item.contentType),
        contentType: item.contentType || undefined,
        sizeBytes: item.sizeBytes || undefined,
      })
      notify(`"${item.title}" adicionado à pasta ${targetFolder.name} da Marca.`)
      loadData()
    } catch {
      notify('Não foi possível copiar para os assets da marca.')
    }
  }

  const handleCreateNewFolder = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newFolderName.trim()) return
    if (!defaultBrandId) {
      setNewFolderModalOpen(false)
      navigate('/brand-kit')
      return
    }
    setCreatingFolder(true)
    try {
      const created = await api.createBrandKitFolder({
        brandId: defaultBrandId,
        name: newFolderName.trim(),
        description: 'Pasta personalizada da marca',
        preview: 'images',
      })
      notify(`Pasta "${created.name}" criada.`)
      setNewFolderName('')
      setNewFolderModalOpen(false)
      loadData()
      setSection('brand')
      setActiveFolderId(created.id)
    } catch {
      notify('Não foi possível criar a pasta.')
    } finally {
      setCreatingFolder(false)
    }
  }

  const handleDeleteFolder = async (folder: BrandKitFolder) => {
    setOpenCardMenuId(null)
    if (folder.id.startsWith('guided:')) return
    try {
      await api.deleteBrandKitFolder(folder.id)
      notify(`Pasta "${folder.name}" removida.`)
      if (activeFolderId === folder.id) setActiveFolderId(null)
      loadData()
    } catch {
      notify('Não foi possível excluir esta pasta.')
    }
  }

  const sortItems = useCallback(
    (list: GlobalLibraryItem[]) => {
      const copy = [...list]
      if (sortBy === 'az') return copy.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'))
      if (sortBy === 'za') return copy.sort((a, b) => b.title.localeCompare(a.title, 'pt-BR'))
      if (sortBy === 'oldest') {
        return copy.sort((a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime())
      }
      return copy.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
    },
    [sortBy],
  )

  const matchesFileTypeFilter = useCallback(
    (title: string, contentType?: string | null, fileUrl?: string | null) => {
      if (selectedFileTypes.length === 0) return true
      const haystack = `${title} ${contentType || ''} ${fileUrl || ''}`
      return selectedFileTypes.some((id) => {
        const def = LIBRARY_FILE_TYPES.find((t) => t.id === id)
        return def ? def.match.test(haystack) : false
      })
    },
    [selectedFileTypes],
  )

  const activeFilterCount =
    (finalOnly ? 1 : 0) +
    (filterProjectId ? 1 : 0) +
    (filterService ? 1 : 0) +
    selectedFileTypes.length

  const uniqueServices = useMemo(() => {
    const set = new Set<string>()
    for (const p of projects) {
      if (p.service) set.add(p.service)
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'))
  }, [projects])

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase()
    const base = items.filter((item) => {
      if (section === 'favorites' && !isFavorite(item)) return false
      if (section === 'projects' && item.type === 'brand') return false
      if (finalOnly && !/aprovad|final|executad/i.test(item.status || '')) return false
      if (filterProjectId && item.projectId !== filterProjectId) return false
      if (filterService) {
        const proj = projects.find((p) => p.id === item.projectId)
        if (!proj || proj.service !== filterService) return false
      }
      if (!matchesFileTypeFilter(item.title, item.contentType, item.fileUrl)) return false
      if (q && !`${item.title} ${item.subtitle} ${item.projectName || ''}`.toLowerCase().includes(q)) return false
      if (section === 'full' || section === 'favorites') {
        if (typeTab === 'assets' && item.type !== 'designs' && item.type !== 'files') return false
        if (typeTab === 'artifacts' && item.type !== 'reports') return false
        if (typeTab === 'briefs' || typeTab === 'folders') return false
      }
      return true
    })
    return sortItems(base)
  }, [items, section, typeTab, finalOnly, filterProjectId, filterService, projects, search, isFavorite, sortItems, matchesFileTypeFilter])

  const filteredFolders = useMemo(() => {
    const q = search.trim().toLowerCase()
    return normalizedBrandFolders.filter((f) => {
      if (q && !f.name.toLowerCase().includes(q) && !(f.brandName || '').toLowerCase().includes(q)) return false
      if (selectedFileTypes.length > 0) {
        return f.resources.some((r) => matchesFileTypeFilter(r.name, r.contentType, r.fileUrl))
      }
      return true
    })
  }, [normalizedBrandFolders, search, selectedFileTypes, matchesFileTypeFilter])

  const filteredBriefProjects = useMemo(() => {
    const q = search.trim().toLowerCase()
    return projects.filter((p) => {
      if (section === 'favorites' && !isBriefFavorite(p.id)) return false
      if (filterService && p.service !== filterService) return false
      if (filterProjectId && p.id !== filterProjectId) return false
      if (q && !`${p.name} ${p.description} ${p.service}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [projects, section, isBriefFavorite, filterService, filterProjectId, search])

  const groupedByProject = useMemo(() => {
    const map = new Map<string, { project: (typeof projects)[number] | null; projectId: string; title: string; items: GlobalLibraryItem[] }>()
    for (const item of filteredItems) {
      if (!item.projectId) continue
      const proj = projects.find((p) => p.id === item.projectId) || null
      if (projectSubTab === 'open' && proj && proj.status === 'Concluído') continue
      if (projectSubTab === 'attention' && proj && proj.status !== 'Em revisão' && proj.unread <= 0) continue
      if (projectSubTab === 'closed' && proj && proj.status !== 'Concluído') continue
      const existing = map.get(item.projectId)
      if (existing) {
        existing.items.push(item)
      } else {
        map.set(item.projectId, {
          project: proj,
          projectId: item.projectId,
          title: proj?.name || item.projectName || 'Projeto',
          items: [item],
        })
      }
    }
    return Array.from(map.values())
  }, [filteredItems, projects, projectSubTab])

  const totalBrandResources = useMemo(
    () => normalizedBrandFolders.reduce((acc, f) => acc + f.resources.length, 0),
    [normalizedBrandFolders],
  )
  const totalFavorites = useMemo(
    () => items.filter((i) => isFavorite(i)).length + projects.filter((p) => isBriefFavorite(p.id)).length,
    [items, isFavorite, projects, isBriefFavorite],
  )
  const totalProjectAssets = useMemo(() => items.filter((i) => Boolean(i.projectId)).length, [items])
  const totalFullCount = items.length + projects.length

  const itemOriginRoute = (item: GlobalLibraryItem) => {
    if (item.type === 'designs' && item.projectId) return `/projetos/${item.projectId}/entregas?file=${encodeURIComponent(item.id.replace(/^design:/, ''))}`
    if (item.projectId) return `/projetos/${item.projectId}`
    if (item.brandId) return `/brand-kit?marca=${encodeURIComponent(item.brandId)}`
    if (item.type === 'reports') return '/loops'
    return null
  }

  const openAssetPreview = (item: GlobalLibraryItem) => {
    const route = itemOriginRoute(item)
    if (item.fileUrl || item.thumbnailUrl) {
      setPreviewItem({
        name: item.title,
        url: item.fileUrl || item.thumbnailUrl || undefined,
        contentType: item.contentType || undefined,
      })
    } else if (route) {
      navigate(route)
    }
  }

  const renderAssetCard = (item: GlobalLibraryItem) => {
    const isFinal = /aprovad|final/i.test(item.status || '')
    const isReport = item.type === 'reports'
    const originRoute = itemOriginRoute(item)
    const fav = isFavorite(item)
    const menuOpen = openCardMenuId === item.id

    return (
      <article key={item.id} role="article" className={`ss-lib-card${isReport ? ' is-artifact' : ''}`}>
        <div className="ss-lib-card__media" onClick={() => openAssetPreview(item)} role="button" tabIndex={0}>
          {isReport ? (
            <div className="ss-lib-artifact-surface">
              <small>{item.subtitle || 'Relatório · IA'}</small>
              <strong>{item.title}</strong>
              <span className="ss-lib-ai-pill"><Sparkles size={10} /> IA</span>
            </div>
          ) : (
            <LibraryFileVisual
              name={item.title}
              url={item.fileUrl}
              thumbnailUrl={item.thumbnailUrl}
              contentType={item.contentType}
              isFinal={isFinal}
            />
          )}

          {!isReport && (
            <div className="ss-lib-card-menu-anchor" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className="ss-lib-card__more"
                aria-label="Opções do arquivo"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => setOpenCardMenuId(menuOpen ? null : item.id)}
              >
                <MoreVertical size={15} />
              </button>
              {menuOpen && (
                <div className="ss-lib-context-menu" role="menu">
                  {item.fileUrl && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        window.open(item.fileUrl!, '_blank', 'noopener,noreferrer')
                        setOpenCardMenuId(null)
                      }}
                    >
                      <ExternalLink size={14} /> Abrir em nova aba
                    </button>
                  )}
                  {originRoute && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        navigate(originRoute)
                        setOpenCardMenuId(null)
                      }}
                    >
                      <Folder size={14} /> Ir para o projeto
                    </button>
                  )}
                  {item.fileUrl && (
                    <a href={item.fileUrl} download={item.title} role="menuitem" onClick={() => setOpenCardMenuId(null)}>
                      <Download size={14} /> Baixar
                    </a>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      void navigator.clipboard?.writeText(item.fileUrl || window.location.href)
                      notify('Link copiado para a área de transferência.')
                      setOpenCardMenuId(null)
                    }}
                  >
                    <Share2 size={14} /> Compartilhar
                  </button>
                  <button type="button" role="menuitem" onClick={() => toggleFavorite(item)}>
                    <Bookmark size={14} /> {fav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
                  </button>
                  <div className="ss-lib-context-sep" />
                  <button type="button" role="menuitem" onClick={() => void handleAddAssetToBrand(item)}>
                    <CheckCircle2 size={14} /> Adicionar aos assets da marca
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="ss-lib-card__foot" onClick={() => openAssetPreview(item)} role="button" tabIndex={0}>
          <strong title={item.title}>{item.title}</strong>
          <div className="ss-lib-card__origin">
            <span className={`ss-lib-origin-badge${isFinal ? ' is-warm' : ''}`}>
              <Folder size={11} />
            </span>
            <span>{item.projectName || item.brandName || item.subtitle || 'Biblioteca'}</span>
          </div>
        </div>
      </article>
    )
  }

  const renderFolderCard = (folder: BrandKitFolder) => {
    const previewImgs = folder.resources.filter((r) => isImageUrl(r.fileUrl, r.contentType, r.name)).slice(0, 4)
    const countNum = folder.resources.length
    const brandLabel = folder.brandName || defaultBrandName
    const brandInitial = brandLabel.slice(0, 1).toUpperCase()
    const menuId = `folder:${folder.id}`
    const menuOpen = openCardMenuId === menuId
    const isGuided = folder.id.startsWith('guided:')

    return (
      <article
        key={folder.id}
        role="article"
        className="ss-lib-folder-card"
        onClick={() => {
          setSection('brand')
          setActiveFolderId(folder.id)
        }}
        role-button="true"
        tabIndex={0}
      >
        <div className="ss-lib-folder-card__canvas">
          {previewImgs.length > 0 ? (
            <div className={`ss-lib-folder-collage count-${Math.min(previewImgs.length, 4)}`}>
              {previewImgs.map((res) => (
                <img key={res.id} src={res.fileUrl} alt={res.name} loading="lazy" />
              ))}
            </div>
          ) : (
            <DashedFolderSvg />
          )}

          <div className="ss-lib-card-menu-anchor" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="ss-lib-card__more"
              aria-label={`Opções da pasta ${folder.name}`}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setOpenCardMenuId(menuOpen ? null : menuId)}
            >
              <MoreVertical size={15} />
            </button>
            {menuOpen && (
              <div className="ss-lib-context-menu" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenCardMenuId(null)
                    setSection('brand')
                    setActiveFolderId(folder.id)
                  }}
                >
                  <Folder size={14} /> Abrir pasta
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenCardMenuId(null)
                    uploadTargetFolderRef.current = folder
                    uploadInputRef.current?.click()
                  }}
                >
                  <Upload size={14} /> Enviar arquivos
                </button>
                <button type="button" role="menuitem" disabled={countNum === 0}>
                  <Download size={14} /> Baixar pasta
                </button>
                {!isGuided && (
                  <>
                    <div className="ss-lib-context-sep" />
                    <button type="button" role="menuitem" onClick={() => void handleDeleteFolder(folder)}>
                      <Trash2 size={14} /> Excluir pasta
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
        <div className="ss-lib-folder-card__foot">
          <strong>{folder.name}</strong>
          <div className="ss-lib-folder-card__meta">
            <span className="ss-lib-brand-chip">{brandInitial}</span>
            <span>
              {brandLabel} · {countNum === 0 ? 'Vazia' : `${countNum} ${countNum === 1 ? 'arquivo' : 'arquivos'}`}
            </span>
          </div>
        </div>
      </article>
    )
  }

  const renderBriefCard = (proj: (typeof projects)[number]) => {
    const isDraft = proj.status === 'Rascunho'
    const requester = proj.requestedBy || currentUser?.name || 'Você'
    const initials = requester.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()
    const menuId = `brief:${proj.id}`
    const menuOpen = openCardMenuId === menuId
    const fav = isBriefFavorite(proj.id)

    return (
      <article
        key={menuId}
        role="article"
        className="ss-lib-brief-card"
        onClick={() => navigate(`/projetos/${proj.id}`)}
        tabIndex={0}
      >
        <div className="ss-lib-brief-card__doc">
          {isDraft && <span className="ss-lib-brief-draft">Rascunho</span>}
          <strong>{proj.name}</strong>
          <p>{proj.description || `Escopo de ${proj.service}. Clique para visualizar o briefing completo do projeto.`}</p>

          <div className="ss-lib-card-menu-anchor" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="ss-lib-card__more"
              aria-label={`Opções do briefing ${proj.name}`}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setOpenCardMenuId(menuOpen ? null : menuId)}
            >
              <MoreVertical size={15} />
            </button>
            {menuOpen && (
              <div className="ss-lib-context-menu" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenCardMenuId(null)
                    navigate(`/projetos/${proj.id}`)
                  }}
                >
                  <Folder size={14} /> Ir para o projeto
                </button>
                <button type="button" role="menuitem" onClick={() => toggleBriefFavorite(proj.id)}>
                  <Bookmark size={14} /> {fav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
                </button>
              </div>
            )}
          </div>
        </div>
        <div className="ss-lib-brief-card__foot">
          <strong title={proj.name}>{proj.name}</strong>
          <div className="ss-lib-brief-card__author">
            <span className="ss-lib-author-dot">{initials}</span>
            <span>{requester}</span>
          </div>
        </div>
      </article>
    )
  }

  const headerTitle = activeFolder
    ? activeFolder.name
    : {
        full: 'Biblioteca completa',
        favorites: 'Favoritos',
        brand: 'Marca',
        projects: 'Projetos',
      }[section]

  const showNewButton = section !== 'projects'
  const showFinalToggle = !activeFolder && section !== 'brand' && typeTab !== 'folders' && typeTab !== 'briefs'

  return (
    <div className="ss-lib-layout">
      <input
        ref={uploadInputRef}
        type="file"
        multiple
        hidden
        onChange={(e) => void handleUploadToFolder(e.target.files)}
      />

      {!sidebarCollapsed && (
        <aside className="ss-lib-sidebar" aria-label="Navegação da biblioteca">
          <div className="ss-lib-sidebar__head">
            <button
              type="button"
              className="ss-lib-sidebar__toggle"
              aria-label="Recolher menu da biblioteca"
              onClick={() => setSidebarCollapsed(true)}
            >
              <PanelLeft size={16} />
            </button>
            <strong>Biblioteca</strong>
          </div>

          <nav className="ss-lib-sidebar__nav">
            <button
              type="button"
              className={section === 'full' && !activeFolder ? 'is-active' : ''}
              onClick={() => { setSection('full'); setActiveFolderId(null); setFilterSubmenu('root') }}
            >
              <LayoutGrid size={15} />
              <span>Biblioteca completa</span>
              <small>{totalFullCount}</small>
            </button>
            <button
              type="button"
              className={section === 'favorites' && !activeFolder ? 'is-active' : ''}
              onClick={() => {
                setSection('favorites')
                setActiveFolderId(null)
                if (typeTab === 'folders') setTypeTab('all')
              }}
            >
              <Star size={15} />
              <span>Favoritos</span>
              <small>{totalFavorites}</small>
            </button>
            <button
              type="button"
              className={section === 'brand' ? 'is-active' : ''}
              onClick={() => { setSection('brand'); setActiveFolderId(null) }}
            >
              <CheckCircle2 size={15} />
              <span>Marca</span>
              <small>{totalBrandResources}</small>
            </button>
            <button
              type="button"
              className={section === 'projects' && !activeFolder ? 'is-active' : ''}
              onClick={() => { setSection('projects'); setActiveFolderId(null) }}
            >
              <Folder size={15} />
              <span>Projetos</span>
              <small>{totalProjectAssets}</small>
            </button>
          </nav>
        </aside>
      )}

      <main className="ss-lib-main">
        {/* Top bar */}
        <header className="ss-lib-topbar">
          <div className="ss-lib-topbar__left">
            {sidebarCollapsed && (
              <button
                type="button"
                className="ss-lib-sidebar__toggle"
                aria-label="Expandir menu da biblioteca"
                onClick={() => setSidebarCollapsed(false)}
              >
                <PanelLeft size={16} />
              </button>
            )}
            {activeFolder && (
              <button
                type="button"
                className="ss-lib-back-btn"
                aria-label="Voltar para pastas da marca"
                onClick={() => setActiveFolderId(null)}
              >
                <ArrowLeft size={17} />
              </button>
            )}
            <h1>{headerTitle}</h1>
          </div>

          <div className="ss-lib-topbar__right">
            {!activeFolder && (
              <label className="ss-lib-search">
                <Search size={14} />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar na biblioteca"
                />
              </label>
            )}

            {showNewButton && (
              <div className="ss-lib-popover-anchor">
                <button
                  type="button"
                  className="ss-lib-new-btn"
                  aria-expanded={newMenuOpen}
                  onClick={() => setNewMenuOpen((o) => !o)}
                >
                  <span>{uploading ? 'Enviando...' : 'Novo'}</span>
                  <ChevronDown size={14} />
                </button>
                {newMenuOpen && (
                  <div className="ss-lib-popover ss-lib-popover--right">
                    <button
                      type="button"
                      onClick={() => {
                        setNewMenuOpen(false)
                        setNewFolderModalOpen(true)
                      }}
                    >
                      <FolderPlus size={14} /> Nova pasta
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNewMenuOpen(false)
                        setBrandModelModalOpen(true)
                      }}
                    >
                      <Sparkles size={14} /> Criar Brand Model
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNewMenuOpen(false)
                        uploadInputRef.current?.click()
                      }}
                    >
                      <Upload size={14} /> Enviar arquivo
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Sub-bar (tabs + filters/sort/view) */}
        <div className="ss-lib-subbar">
          <div className="ss-lib-tabs">
            {!activeFolder && section === 'full' && (
              <>
                {([
                  ['all', 'Todos os tipos'],
                  ['assets', 'Assets'],
                  ['briefs', 'Briefings'],
                  ['artifacts', 'Artefatos'],
                  ['folders', 'Pastas'],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={typeTab === key ? 'is-active' : ''}
                    onClick={() => setTypeTab(key)}
                  >
                    {label}
                  </button>
                ))}
              </>
            )}

            {!activeFolder && section === 'favorites' && (
              <>
                {([
                  ['all', 'Todos os tipos'],
                  ['assets', 'Assets'],
                  ['briefs', 'Briefings'],
                  ['artifacts', 'Artefatos'],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={typeTab === key ? 'is-active' : ''}
                    onClick={() => setTypeTab(key)}
                  >
                    {label}
                  </button>
                ))}
              </>
            )}

            {!activeFolder && section === 'projects' && (
              <>
                {([
                  ['all', 'Todos os projetos'],
                  ['open', 'Em aberto'],
                  ['attention', 'Precisa de atenção'],
                  ['closed', 'Concluídos'],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={projectSubTab === key ? 'is-active' : ''}
                    onClick={() => setProjectSubTab(key)}
                  >
                    {label}
                  </button>
                ))}
              </>
            )}
          </div>

          <div className="ss-lib-controls">
            {showFinalToggle && (
              <button
                type="button"
                className={`ss-lib-final-toggle${finalOnly ? ' is-active' : ''}`}
                aria-pressed={finalOnly}
                onClick={() => setFinalOnly((f) => !f)}
              >
                <CheckCircle2 size={14} /> Final
              </button>
            )}

            {!activeFolder && (
              <div className="ss-lib-popover-anchor">
                <button
                  type="button"
                  className={`ss-lib-icon-btn${filterPopoverOpen || activeFilterCount > 0 ? ' is-active' : ''}`}
                  aria-label={activeFilterCount > 0 ? `Filtros (${activeFilterCount} ativos)` : 'Filtros'}
                  title="Filtros"
                  onClick={() => {
                    setFilterPopoverOpen((o) => !o)
                    setFilterSubmenu(section === 'brand' ? 'type' : 'root')
                    setSortPopoverOpen(false)
                  }}
                >
                  <ListFilter size={15} />
                  {activeFilterCount > 0 && <span className="ss-lib-filter-badge">{activeFilterCount}</span>}
                </button>
                {filterPopoverOpen && (
                  <div className="ss-lib-popover ss-lib-popover--filter">
                    {filterSubmenu === 'root' && (
                      <>
                        <div className="ss-lib-filter-search">
                          <Search size={13} />
                          <input
                            value={filterSearch}
                            onChange={(e) => setFilterSearch(e.target.value)}
                            placeholder="Adicionar filtro..."
                          />
                        </div>
                        <button
                          type="button"
                          className={finalOnly ? 'is-selected' : ''}
                          onClick={() => setFinalOnly((f) => !f)}
                        >
                          <CheckCircle2 size={14} />
                          <span style={{ flex: 1 }}>Somente finais</span>
                          {finalOnly && <Check size={13} />}
                        </button>
                        <button type="button" onClick={() => setFilterSubmenu('service')}>
                          <Plug size={14} />
                          <span style={{ flex: 1 }}>Serviço</span>
                          <ChevronRight size={13} />
                        </button>
                        <button type="button" onClick={() => setFilterSubmenu('type')}>
                          <FileImage size={14} />
                          <span style={{ flex: 1 }}>Tipo</span>
                          <ChevronRight size={13} />
                        </button>
                        <button type="button" onClick={() => setFilterSubmenu('project')}>
                          <Folder size={14} />
                          <span style={{ flex: 1 }}>Projeto</span>
                          <ChevronRight size={13} />
                        </button>
                        {activeFilterCount > 0 && (
                          <>
                            <div className="ss-lib-context-sep" />
                            <button
                              type="button"
                              onClick={() => {
                                setFinalOnly(false)
                                setFilterProjectId('')
                                setFilterService('')
                                setSelectedFileTypes([])
                                setFilterPopoverOpen(false)
                              }}
                            >
                              <Users size={14} /> Limpar filtros ({activeFilterCount})
                            </button>
                          </>
                        )}
                      </>
                    )}

                    {filterSubmenu === 'type' && (
                      <>
                        {section !== 'brand' && (
                          <button type="button" className="ss-lib-popover__back" onClick={() => setFilterSubmenu('root')}>
                            <ChevronLeft size={14} /> Voltar
                          </button>
                        )}
                        <span className="ss-lib-popover__title">Tipo de arquivo</span>
                        <div className="ss-lib-popover__scroll">
                          {LIBRARY_FILE_TYPES.map((t) => {
                            const checked = selectedFileTypes.includes(t.id)
                            return (
                              <button
                                key={t.id}
                                type="button"
                                className={checked ? 'is-selected' : ''}
                                onClick={() =>
                                  setSelectedFileTypes((curr) =>
                                    curr.includes(t.id) ? curr.filter((x) => x !== t.id) : [...curr, t.id],
                                  )
                                }
                              >
                                <span style={{ flex: 1 }}>{t.label}</span>
                                {checked && <Check size={13} />}
                              </button>
                            )
                          })}
                        </div>
                      </>
                    )}

                    {filterSubmenu === 'service' && (
                      <>
                        <button type="button" className="ss-lib-popover__back" onClick={() => setFilterSubmenu('root')}>
                          <ChevronLeft size={14} /> Voltar
                        </button>
                        <span className="ss-lib-popover__title">Serviço</span>
                        {uniqueServices.length === 0 ? (
                          <span className="ss-lib-popover__empty">Nenhum serviço disponível</span>
                        ) : (
                          uniqueServices.map((srv) => (
                            <button
                              key={srv}
                              type="button"
                              className={filterService === srv ? 'is-selected' : ''}
                              onClick={() => setFilterService((curr) => (curr === srv ? '' : srv))}
                            >
                              <span style={{ flex: 1 }}>{srv}</span>
                              {filterService === srv && <Check size={13} />}
                            </button>
                          ))
                        )}
                      </>
                    )}

                    {filterSubmenu === 'project' && (
                      <>
                        <button type="button" className="ss-lib-popover__back" onClick={() => setFilterSubmenu('root')}>
                          <ChevronLeft size={14} /> Voltar
                        </button>
                        <span className="ss-lib-popover__title">Projeto</span>
                        <div className="ss-lib-popover__scroll">
                          {projects.map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              className={filterProjectId === p.id ? 'is-selected' : ''}
                              onClick={() => setFilterProjectId((curr) => (curr === p.id ? '' : p.id))}
                            >
                              <Folder size={13} />
                              <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
                              {filterProjectId === p.id && <Check size={13} />}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="ss-lib-popover-anchor">
              <button
                type="button"
                className={`ss-lib-icon-btn${sortPopoverOpen ? ' is-active' : ''}`}
                aria-label="Ordenar"
                title="Ordenar"
                onClick={() => {
                  setSortPopoverOpen((o) => !o)
                  setFilterPopoverOpen(false)
                }}
              >
                <ArrowUpDown size={15} />
              </button>
              {sortPopoverOpen && (
                <div className="ss-lib-popover ss-lib-popover--sort">
                  <span className="ss-lib-popover__title">Ordenar por</span>
                  {([
                    ['newest', 'Mais recentes'],
                    ['oldest', 'Mais antigos'],
                    ['az', 'A–Z'],
                    ['za', 'Z–A'],
                  ] as const).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      className={sortBy === key ? 'is-selected' : ''}
                      onClick={() => {
                        setSortBy(key)
                        setSortPopoverOpen(false)
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="ss-lib-view-switch" role="group" aria-label="Modo de visualização">
              <button
                type="button"
                className={viewMode === 'grid' ? 'is-active' : ''}
                aria-label="Grade"
                onClick={() => setViewMode('grid')}
              >
                <LayoutGrid size={14} />
              </button>
              <button
                type="button"
                className={viewMode === 'list' ? 'is-active' : ''}
                aria-label="Lista"
                onClick={() => setViewMode('list')}
              >
                <List size={14} />
              </button>
            </div>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="ss-lib-content">
          {/* 1. Inside a Brand Folder (← Fontes) */}
          {activeFolder ? (
            activeFolder.resources.length === 0 ? (
              <div className="ss-lib-folder-empty">
                <div className="ss-lib-folder-empty__icon">
                  <Folder size={20} strokeWidth={1.6} />
                </div>
                <strong>Esta pasta está vazia</strong>
                <p>Os arquivos adicionados aqui aparecerão nesta pasta e alimentarão o Brand Brain da sua marca.</p>
                <button
                  type="button"
                  className="ss-lib-upload-btn"
                  disabled={uploading}
                  onClick={() => uploadInputRef.current?.click()}
                >
                  <Upload size={14} /> {uploading ? 'Enviando...' : 'Enviar'}
                </button>
              </div>
            ) : viewMode === 'grid' ? (
              <div className="ss-lib-grid">
                {activeFolder.resources.map((res) => (
                  <article
                    key={res.id}
                    className="ss-lib-card"
                    onClick={() => setPreviewItem({ name: res.name, url: res.fileUrl, contentType: res.contentType || undefined })}
                    role="button"
                    tabIndex={0}
                  >
                    <div className="ss-lib-card__media">
                      <LibraryFileVisual
                        name={res.name}
                        url={res.fileUrl}
                        contentType={res.contentType}
                      />
                    </div>
                    <div className="ss-lib-card__foot">
                      <strong title={res.name}>{res.name}</strong>
                      <div className="ss-lib-card__origin">
                        <span>{activeFolder.brandName || defaultBrandName} · {res.meta || 'Asset'}</span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="ss-lib-table">
                <div className="ss-lib-table__head">
                  <span>Nome</span>
                  <span>Tipo</span>
                  <span>Pasta</span>
                  <span>Marca</span>
                </div>
                {activeFolder.resources.map((res) => (
                  <button
                    key={res.id}
                    type="button"
                    className="ss-lib-table__row"
                    onClick={() => setPreviewItem({ name: res.name, url: res.fileUrl, contentType: res.contentType || undefined })}
                  >
                    <span className="ss-lib-table__name">
                      <FileText size={16} />
                      <strong>{res.name}</strong>
                    </span>
                    <span>{fileExtLabel(res.name, res.contentType)}</span>
                    <span>{activeFolder.name}</span>
                    <span>{activeFolder.brandName || defaultBrandName}</span>
                  </button>
                ))}
              </div>
            )
          ) : /* 2. Brand Folders Grid */
          section === 'brand' || (section === 'full' && typeTab === 'folders') ? (
            <div className="ss-lib-folders-grid">
              {filteredFolders.map(renderFolderCard)}
            </div>
          ) : /* 3. Briefs Tab */
          (section === 'full' || section === 'favorites') && typeTab === 'briefs' ? (
            filteredBriefProjects.length === 0 ? (
              <div className="ss-lib-folder-empty">
                <div className="ss-lib-folder-empty__icon"><FileText size={20} /></div>
                <strong>{section === 'favorites' ? 'Nada favoritado ainda' : 'Nenhum briefing encontrado'}</strong>
                <p>
                  {section === 'favorites'
                    ? 'Favorite briefings ou arquivos pelo menu de opções (⋮) para acessá-los rapidamente aqui.'
                    : 'Crie um briefing no Inbox para vê-lo listado aqui.'}
                </p>
              </div>
            ) : (
              <div className="ss-lib-briefs-grid">
                {filteredBriefProjects.map(renderBriefCard)}
              </div>
            )
          ) : /* 4. Projects Grouped View */
          section === 'projects' ? (
            groupedByProject.length === 0 ? (
              <div className="ss-lib-folder-empty">
                <div className="ss-lib-folder-empty__icon"><Folder size={20} /></div>
                <strong>Nenhum arquivo de projeto encontrado</strong>
                <p>Quando sua equipe entregar peças nos projetos, elas aparecerão organizadas aqui.</p>
              </div>
            ) : (
              <div className="ss-lib-project-groups">
                {groupedByProject.map((group) => (
                  <section key={group.projectId} className="ss-lib-project-group">
                    <header className="ss-lib-project-group__head">
                      <button
                        type="button"
                        className="ss-lib-project-group__title"
                        onClick={() => navigate(`/projetos/${group.projectId}`)}
                      >
                        <span className={`ss-lib-proj-folder-icon${group.project?.status === 'Em revisão' ? ' is-warm' : ''}`}>
                          <Folder size={15} />
                        </span>
                        <div>
                          <strong>{group.title}</strong>
                          <small>
                            Iniciado em {shortDate(group.project?.createdAt)} · #{group.projectId.slice(-6).toUpperCase()}
                          </small>
                        </div>
                      </button>
                      <button
                        type="button"
                        className="ss-lib-select-all"
                        onClick={() => navigate(`/projetos/${group.projectId}/designs`)}
                      >
                        Ver projeto
                      </button>
                    </header>

                    {viewMode === 'grid' ? (
                      <div className="ss-lib-grid">
                        {group.items.map(renderAssetCard)}
                      </div>
                    ) : (
                      <div className="ss-lib-table">
                        <div className="ss-lib-table__head">
                          <span>Nome</span>
                          <span>Tipo</span>
                          <span>Adicionado por</span>
                          <span>Atualizado</span>
                        </div>
                        {group.items.map((item) => {
                          const isVid = isVideoUrl(item.fileUrl, item.title)
                          const thumb = !isVid ? (item.thumbnailUrl || item.fileUrl) : item.thumbnailUrl
                          return (
                            <button
                              key={item.id}
                              type="button"
                              className="ss-lib-table__row"
                              onClick={() => openAssetPreview(item)}
                            >
                              <span className="ss-lib-table__name">
                                {thumb ? (
                                  <img src={thumb} alt="" className="ss-lib-table__thumb" />
                                ) : (
                                  <span className="ss-lib-table__thumb is-placeholder">
                                    {isVid ? <FileVideo size={14} /> : <FileText size={14} />}
                                  </span>
                                )}
                                <strong>{item.title}</strong>
                              </span>
                              <span>{fileExtLabel(item.title, item.contentType)}</span>
                              <span>{item.subtitle || 'Equipe Allyo'}</span>
                              <span>{shortDate(item.createdAt)}</span>
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </section>
                ))}
              </div>
            )
          ) : /* 5. Full Library / Favorites / Artifacts / Assets */
          loading ? (
            <div className="ss-lib-folder-empty">
              <p>Carregando biblioteca...</p>
            </div>
          ) : (
            (() => {
              const showMixedBriefs = (section === 'full' || section === 'favorites') && typeTab === 'all'
              const showMixedFolder = section === 'full' && typeTab === 'all' && !finalOnly && selectedFileTypes.length === 0
              const mixedBriefs = showMixedBriefs ? filteredBriefProjects.slice(0, 2) : []
              const mixedFolders = showMixedFolder ? filteredFolders.slice(0, 1) : []
              const isEmpty = filteredItems.length === 0 && mixedBriefs.length === 0 && mixedFolders.length === 0

              if (isEmpty) {
                return (
                  <div className="ss-lib-folder-empty">
                    <div className="ss-lib-folder-empty__icon">
                      {section === 'favorites' ? <Star size={20} /> : <LayoutGrid size={20} />}
                    </div>
                    <strong>{section === 'favorites' ? 'Nada favoritado ainda' : 'Sua biblioteca está vazia'}</strong>
                    <p>
                      {section === 'favorites'
                        ? 'Use o menu de opções (⋮) em qualquer arquivo ou briefing para salvá-lo aqui.'
                        : 'Envie arquivos da sua marca ou inicie um projeto para centralizar tudo aqui.'}
                    </p>
                  </div>
                )
              }

              if (viewMode === 'list') {
                return (
                  <div className="ss-lib-table">
                    <div className="ss-lib-table__head">
                      <span>Nome</span>
                      <span>Tipo</span>
                      <span>Origem</span>
                      <span>Atualizado</span>
                    </div>
                    {filteredItems.map((item) => {
                      const isVid = isVideoUrl(item.fileUrl, item.title)
                      const thumb = !isVid ? (item.thumbnailUrl || item.fileUrl) : item.thumbnailUrl
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className="ss-lib-table__row"
                          onClick={() => openAssetPreview(item)}
                        >
                          <span className="ss-lib-table__name">
                            {thumb ? (
                              <img src={thumb} alt="" className="ss-lib-table__thumb" />
                            ) : (
                              <span className="ss-lib-table__thumb is-placeholder">
                                {isVid ? <FileVideo size={14} /> : <FileText size={14} />}
                              </span>
                            )}
                            <strong>{item.title}</strong>
                          </span>
                          <span>{fileExtLabel(item.title, item.contentType)}</span>
                          <span>{item.projectName || item.brandName || item.subtitle || 'Biblioteca'}</span>
                          <span>{shortDate(item.createdAt)}</span>
                        </button>
                      )
                    })}
                  </div>
                )
              }

              return (
                <div className={typeTab === 'all' && section === 'full' ? 'ss-lib-masonry' : 'ss-lib-grid'}>
                  {mixedBriefs.map(renderBriefCard)}
                  {mixedFolders.map(renderFolderCard)}
                  {filteredItems.map(renderAssetCard)}
                </div>
              )
            })()
          )}
        </div>
      </main>

      {/* New Folder Modal */}
      {newFolderModalOpen && (
        <div className="ss-lib-modal-backdrop" onClick={() => setNewFolderModalOpen(false)}>
          <form className="ss-lib-modal" onClick={(e) => e.stopPropagation()} onSubmit={(e) => void handleCreateNewFolder(e)}>
            <header>
              <strong>Nova pasta da marca</strong>
              <button type="button" aria-label="Fechar" onClick={() => setNewFolderModalOpen(false)}>
                <X size={16} />
              </button>
            </header>
            <label>
              <span>Nome da pasta</span>
              <input
                autoFocus
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Ex.: Campanhas Q1, Packaging, Vídeos..."
                maxLength={60}
              />
            </label>
            <footer>
              <button type="button" className="ss-lib-upload-btn" onClick={() => setNewFolderModalOpen(false)}>
                Cancelar
              </button>
              <button type="submit" className="ss-lib-new-btn" disabled={creatingFolder || !newFolderName.trim()}>
                {creatingFolder ? 'Criando...' : 'Criar pasta'}
              </button>
            </footer>
          </form>
        </div>
      )}

      {brandModels.length > 0 && (
        <div
          style={{
            position: 'fixed',
            right: 84,
            bottom: 20,
            zIndex: 35,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '6px 10px 6px 12px',
            borderRadius: 999,
            border: '1px solid #d7e1ca',
            background: '#f8fbf2',
            boxShadow: '0 8px 24px rgba(15, 23, 42, 0.1)',
            fontSize: 12,
            color: '#253b1b',
          }}
        >
          <Sparkles size={13} />
          <strong>{brandModels.length} Brand {brandModels.length === 1 ? 'Model' : 'Models'}</strong>
          <button
            type="button"
            onClick={() => navigate('/inbox?mode=create-asset')}
            style={{
              height: 26,
              padding: '0 10px',
              borderRadius: 999,
              border: 0,
              background: '#1c3227',
              color: '#fff',
              fontSize: 11.5,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Gerar imagens
          </button>
          <button
            type="button"
            onClick={() => void handleDeleteBrandModel(brandModels[0])}
            title={`Excluir ${brandModels[0].name}`}
            aria-label={`Excluir ${brandModels[0].name}`}
            style={{
              width: 24,
              height: 24,
              borderRadius: '50%',
              border: 0,
              background: 'transparent',
              color: '#7a8478',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <Trash2 size={12} />
          </button>
        </div>
      )}

      <BrandModelModal
        open={brandModelModalOpen}
        onClose={() => setBrandModelModalOpen(false)}
        onCreated={(created) => setBrandModels((curr) => [created, ...curr])}
      />

      {previewItem && (
        <FilePreviewModal file={previewItem} onClose={() => setPreviewItem(null)} />
      )}
    </div>
  )
}

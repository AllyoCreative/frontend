import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowUpDown,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  Download,
  ExternalLink,
  FileImage,
  FileText,
  FileVideo,
  Folder,
  FolderPlus,
  LayoutGrid,
  List,
  ListFilter,
  MoreVertical,
  PanelLeft,
  Search,
  Share2,
  Sparkles,
  Star,
  Upload,
} from 'lucide-react'
import { FilePreviewModal, type PreviewableFile } from '../components/FilePreviewModal'
import { DashedFolderSvg } from '../components/SupersideIcons'
import { useApp } from '../AppContext'
import { designFavoriteKey, readDesignFavorite } from '../utils/designFavorites'
import { api, type BrandKitFolder, type GlobalLibraryItem } from '../services/api'

type SidebarSection = 'full' | 'favorites' | 'brand' | 'projects'
type FullTypeTab = 'all' | 'assets' | 'briefs' | 'artifacts' | 'folders'
type ProjectSubTab = 'all' | 'open' | 'attention' | 'closed'
type SortOption = 'newest' | 'oldest' | 'az' | 'za'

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

function isVideoUrl(url?: string | null, name?: string | null) {
  return /\.(mp4|webm|mov|m4v)(?:$|[?&\s])/i.test(`${name || ''} ${url || ''}`)
}

function isImageUrl(url?: string | null, contentType?: string | null, name?: string | null) {
  if (contentType?.startsWith('image/')) return true
  if (isVideoUrl(url, name)) return false
  return Boolean(url && /\.(png|jpe?g|webp|gif|svg|avif)(?:$|[?&\s])/i.test(`${name || ''} ${url}`))
}

function fileExtLabel(name?: string | null, format?: string | null) {
  const m = (name || '').match(/\.([a-z0-9]{2,5})$/i)
  if (m) return m[1].toUpperCase()
  return (format || 'ARQUIVO').toUpperCase().slice(0, 8)
}

function shortDate(iso?: string | null) {
  if (!iso) return 'Recente'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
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
  const [filterPopoverOpen, setFilterPopoverOpen] = useState(false)
  const [filterSearch, setFilterSearch] = useState('')
  const [sortPopoverOpen, setSortPopoverOpen] = useState(false)
  const [newMenuOpen, setNewMenuOpen] = useState(false)
  const [openCardMenuId, setOpenCardMenuId] = useState<string | null>(null)
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null)

  const [items, setItems] = useState<GlobalLibraryItem[]>([])
  const [brandFolders, setBrandFolders] = useState<BrandKitFolder[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [previewItem, setPreviewItem] = useState<PreviewableFile | null>(null)
  const [favoriteTick, setFavoriteTick] = useState(0)

  const uploadInputRef = useRef<HTMLInputElement | null>(null)
  const defaultBrandName = brands[0]?.name || workspace?.name || 'Marca'
  const defaultBrandId = brands[0]?.id || ''

  const [refreshTick, setRefreshTick] = useState(0)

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
        setSortPopoverOpen(false)
        setNewMenuOpen(false)
      }
      if (!target.closest('.ss-lib-card-menu-anchor')) {
        setOpenCardMenuId(null)
      }
    }
    document.addEventListener('mousedown', closeMenus)
    return () => document.removeEventListener('mousedown', closeMenus)
  }, [])

  // Merge real backend folders with the 9 guided folders so every account always sees them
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

  const toggleFavorite = (item: GlobalLibraryItem) => {
    if (item.type === 'designs') {
      const key = designFavoriteKey(item.id.replace(/^design:/, ''), workspace?.id, currentUser?.id)
      const next = !isFavorite(item)
      if (key) {
        try {
          window.localStorage.setItem(key, String(next))
        } catch {
          // ignore storage errors
        }
      }
      setFavoriteTick((t) => t + 1)
      notify(next ? 'Adicionado aos favoritos.' : 'Removido dos favoritos.')
    } else {
      notify('Favoritos sincronizados.')
    }
    setOpenCardMenuId(null)
  }

  const handleUploadToFolder = async (files: FileList | null, targetFolder?: BrandKitFolder | null) => {
    if (!files || files.length === 0) return
    const folder = targetFolder || activeFolder || normalizedBrandFolders[0]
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
          meta: fileExtLabel(file.name),
          fileKey: uploaded.fileKey,
          contentType: uploaded.contentType || file.type || undefined,
          sizeBytes: uploaded.sizeBytes || file.size,
        })
      }
      notify(`${files.length} arquivo(s) enviado(s) para "${folder.name}".`)
      await loadData()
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
      notify('Abra a aba Marca e envie ou crie uma pasta para salvar este asset.')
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
      await loadData()
    } catch {
      notify('Não foi possível copiar para os assets da marca.')
    }
  }

  const handleCreateNewFolder = async () => {
    setNewMenuOpen(false)
    if (!defaultBrandId) {
      navigate('/brand-kit')
      return
    }
    const name = window.prompt('Nome da nova pasta da marca:')
    if (!name || !name.trim()) return
    try {
      const created = await api.createBrandKitFolder({
        brandId: defaultBrandId,
        name: name.trim(),
        description: 'Pasta personalizada da marca',
        preview: 'images',
      })
      notify(`Pasta "${created.name}" criada.`)
      await loadData()
      setSection('brand')
      setActiveFolderId(created.id)
    } catch {
      notify('Não foi possível criar a pasta.')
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

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase()
    const base = items.filter((item) => {
      if (section === 'favorites' && !isFavorite(item)) return false
      if (section === 'projects' && item.type === 'brand') return false
      if (finalOnly && !/aprovad|final|executad/i.test(item.status || '')) return false
      if (filterProjectId && item.projectId !== filterProjectId) return false
      if (q && !`${item.title} ${item.subtitle} ${item.projectName || ''}`.toLowerCase().includes(q)) return false
      if (section === 'full') {
        if (typeTab === 'assets' && item.type !== 'designs' && item.type !== 'files') return false
        if (typeTab === 'artifacts' && item.type !== 'reports') return false
        if (typeTab === 'briefs' || typeTab === 'folders') return false
      }
      return true
    })
    return sortItems(base)
  }, [items, section, typeTab, finalOnly, filterProjectId, search, isFavorite, sortItems])

  const filteredFolders = useMemo(() => {
    const q = search.trim().toLowerCase()
    return normalizedBrandFolders.filter((f) => !q || f.name.toLowerCase().includes(q) || (f.brandName || '').toLowerCase().includes(q))
  }, [normalizedBrandFolders, search])

  const filteredBriefProjects = useMemo(() => {
    const q = search.trim().toLowerCase()
    return projects.filter((p) => !q || `${p.name} ${p.description} ${p.service}`.toLowerCase().includes(q))
  }, [projects, search])

  // Group project items by project for the "Projetos" sidebar view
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
  const totalFavorites = useMemo(() => items.filter((i) => isFavorite(i)).length, [items, isFavorite])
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
    const isVid = isVideoUrl(item.fileUrl, item.title)
    const imgSrc = !isVid ? (item.thumbnailUrl || item.fileUrl) : item.thumbnailUrl
    const originRoute = itemOriginRoute(item)
    const fav = isFavorite(item)
    const menuOpen = openCardMenuId === item.id

    return (
      <article key={item.id} className={`ss-lib-card${isReport ? ' is-artifact' : ''}`}>
        <div className="ss-lib-card__media" onClick={() => openAssetPreview(item)} role="button" tabIndex={0}>
          {isReport ? (
            <div className="ss-lib-artifact-surface">
              <small>{item.subtitle || 'Relatório · IA'}</small>
              <strong>{item.title}</strong>
              <span className="ss-lib-ai-pill"><Sparkles size={10} /> IA</span>
            </div>
          ) : imgSrc ? (
            <>
              <img src={imgSrc} alt={item.title} loading="lazy" />
              {isFinal && <span className="ss-lib-final-pill">Final</span>}
            </>
          ) : (
            <div className="ss-lib-unavailable">
              {isVid ? <FileVideo size={26} strokeWidth={1.5} /> : <FileText size={26} strokeWidth={1.5} />}
              <span>Prévia indisponível</span>
            </div>
          )}

          <div className="ss-lib-card-menu-anchor" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="ss-lib-card__more"
              aria-label="Opções do arquivo"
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

    return (
      <article
        key={folder.id}
        className="ss-lib-folder-card"
        onClick={() => {
          setSection('brand')
          setActiveFolderId(folder.id)
        }}
        role="button"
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

    return (
      <article
        key={`brief:${proj.id}`}
        className="ss-lib-brief-card"
        onClick={() => navigate(`/projetos/${proj.id}`)}
        role="button"
        tabIndex={0}
      >
        <div className="ss-lib-brief-card__doc">
          {isDraft && <span className="ss-lib-brief-draft">Rascunho</span>}
          <strong>{proj.name}</strong>
          <p>{proj.description || `Escopo de ${proj.service}. Clique para visualizar o briefing completo do projeto.`}</p>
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
              onClick={() => { setSection('full'); setActiveFolderId(null) }}
            >
              <LayoutGrid size={15} />
              <span>Biblioteca completa</span>
              <small>{totalFullCount}</small>
            </button>
            <button
              type="button"
              className={section === 'favorites' && !activeFolder ? 'is-active' : ''}
              onClick={() => { setSection('favorites'); setActiveFolderId(null) }}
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

            <div className="ss-lib-popover-anchor">
              <button
                type="button"
                className="ss-lib-new-btn"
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
                      uploadInputRef.current?.click()
                    }}
                  >
                    <Upload size={14} /> Enviar arquivo para {activeFolder ? activeFolder.name : 'Marca'}
                  </button>
                  <button type="button" onClick={() => void handleCreateNewFolder()}>
                    <FolderPlus size={14} /> Nova pasta de marca
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNewMenuOpen(false)
                      navigate('/inbox')
                    }}
                  >
                    <FileText size={14} /> Novo briefing
                  </button>
                </div>
              )}
            </div>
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
            {!activeFolder && section !== 'brand' && typeTab !== 'folders' && typeTab !== 'briefs' && (
              <button
                type="button"
                className={`ss-lib-final-toggle${finalOnly ? ' is-active' : ''}`}
                onClick={() => setFinalOnly((f) => !f)}
              >
                <CheckCircle2 size={14} /> Final
              </button>
            )}

            {!activeFolder && (
              <div className="ss-lib-popover-anchor">
                <button
                  type="button"
                  className={`ss-lib-icon-btn${filterPopoverOpen || filterProjectId ? ' is-active' : ''}`}
                  aria-label="Filtros"
                  title="Filtros"
                  onClick={() => {
                    setFilterPopoverOpen((o) => !o)
                    setSortPopoverOpen(false)
                  }}
                >
                  <ListFilter size={15} />
                </button>
                {filterPopoverOpen && (
                  <div className="ss-lib-popover ss-lib-popover--filter">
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
                      onClick={() => {
                        setFinalOnly((f) => !f)
                        setFilterPopoverOpen(false)
                      }}
                    >
                      <CheckCircle2 size={14} /> Somente finais
                    </button>
                    {projects
                      .filter((p) => !filterSearch.trim() || p.name.toLowerCase().includes(filterSearch.trim().toLowerCase()))
                      .slice(0, 6)
                      .map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          className={filterProjectId === p.id ? 'is-selected' : ''}
                          onClick={() => {
                            setFilterProjectId((curr) => (curr === p.id ? '' : p.id))
                            setFilterPopoverOpen(false)
                          }}
                        >
                          <Folder size={14} /> {p.name}
                        </button>
                      ))}
                    {filterProjectId && (
                      <button
                        type="button"
                        onClick={() => {
                          setFilterProjectId('')
                          setFilterPopoverOpen(false)
                        }}
                      >
                        Limpar filtro de projeto
                      </button>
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
          {/* 1. Inside a Brand Folder (Print 11: ← Fontes) */}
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
                {activeFolder.resources.map((res) => {
                  const isImg = isImageUrl(res.fileUrl, res.contentType, res.name)
                  return (
                    <article
                      key={res.id}
                      className="ss-lib-card"
                      onClick={() => setPreviewItem({ name: res.name, url: res.fileUrl, contentType: res.contentType || undefined })}
                      role="button"
                      tabIndex={0}
                    >
                      <div className="ss-lib-card__media">
                        {isImg && res.fileUrl ? (
                          <img src={res.fileUrl} alt={res.name} loading="lazy" />
                        ) : (
                          <div className="ss-lib-unavailable">
                            <FileImage size={24} strokeWidth={1.5} />
                            <span>{fileExtLabel(res.name, res.meta)}</span>
                          </div>
                        )}
                      </div>
                      <div className="ss-lib-card__foot">
                        <strong title={res.name}>{res.name}</strong>
                        <div className="ss-lib-card__origin">
                          <span>{activeFolder.brandName || defaultBrandName} · {res.meta || 'Asset'}</span>
                        </div>
                      </div>
                    </article>
                  )
                })}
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
                    <span>{fileExtLabel(res.name, res.meta)}</span>
                    <span>{activeFolder.name}</span>
                    <span>{activeFolder.brandName || defaultBrandName}</span>
                  </button>
                ))}
              </div>
            )
          ) : /* 2. Brand Folders Grid (Print 2) */
          section === 'brand' || (section === 'full' && typeTab === 'folders') ? (
            <div className="ss-lib-folders-grid">
              {filteredFolders.map(renderFolderCard)}
            </div>
          ) : /* 3. Briefs Tab (Print 10) */
          section === 'full' && typeTab === 'briefs' ? (
            filteredBriefProjects.length === 0 ? (
              <div className="ss-lib-folder-empty">
                <div className="ss-lib-folder-empty__icon"><FileText size={20} /></div>
                <strong>Nenhum briefing encontrado</strong>
                <p>Crie um briefing no Inbox para vê-lo listado aqui.</p>
              </div>
            ) : (
              <div className="ss-lib-briefs-grid">
                {filteredBriefProjects.map(renderBriefCard)}
              </div>
            )
          ) : /* 4. Projects Grouped View (Prints 3, 4, 8) */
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
          ) : /* 5. Full Library / Favorites / Artifacts / Assets (Prints 1 & 9) */
          loading ? (
            <div className="ss-lib-folder-empty">
              <p>Carregando biblioteca...</p>
            </div>
          ) : (
            <>
              {section === 'full' && typeTab === 'all' && filteredItems.length === 0 && filteredBriefProjects.length === 0 && filteredFolders.length === 0 ? (
                <div className="ss-lib-folder-empty">
                  <div className="ss-lib-folder-empty__icon"><LayoutGrid size={20} /></div>
                  <strong>Sua biblioteca está vazia</strong>
                  <p>Envie arquivos da sua marca ou inicie um projeto para centralizar tudo aqui.</p>
                </div>
              ) : viewMode === 'grid' ? (
                <div className="ss-lib-grid">
                  {section === 'full' && typeTab === 'all' && filteredBriefProjects.slice(0, 2).map(renderBriefCard)}
                  {section === 'full' && typeTab === 'all' && filteredFolders.slice(0, 1).map(renderFolderCard)}
                  {filteredItems.map(renderAssetCard)}
                </div>
              ) : (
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
              )}
            </>
          )}
        </div>
      </main>

      {previewItem && (
        <FilePreviewModal file={previewItem} onClose={() => setPreviewItem(null)} />
      )}
    </div>
  )
}

import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowUpDown,
  BookOpen,
  Brain,
  ChevronDown,
  Folder,
  Heart,
  MoreHorizontal,
  PanelLeft,
  Search,
} from 'lucide-react'
import { FilePreviewModal, type PreviewableFile } from '../components/FilePreviewModal'
import { api, type GlobalLibraryItem } from '../services/api'

type LibraryView = 'all' | 'designs' | 'files' | 'brand' | 'reports'
type SidebarSection = 'full' | 'favorites' | 'brand' | 'projects'

export function LibraryPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [items, setItems] = useState<GlobalLibraryItem[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [section, setSection] = useState<SidebarSection>('full')
  const [typeFilter, setTypeFilter] = useState<LibraryView>(() => {
    const initialTab = searchParams.get('tab')
    return initialTab === 'reports' || initialTab === 'designs' || initialTab === 'files' || initialTab === 'brand'
      ? initialTab
      : 'all'
  })
  const [sortBy, setSortBy] = useState<'recent' | 'name'>('recent')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [search, setSearch] = useState('')
  const [finalOnly, setFinalOnly] = useState(false)
  const [loading, setLoading] = useState(true)
  const [previewItem, setPreviewItem] = useState<PreviewableFile | null>(null)

  useEffect(() => {
    let active = true
    api.getLibrary({ type: typeFilter, search, sort: sortBy }).then((res) => {
      if (!active) return
      setItems(res.items || [])
      setCounts(res.counts || {})
      setLoading(false)
    }).catch(() => {
      if (!active) return
      setItems([])
      setLoading(false)
    })
    return () => { active = false }
  }, [search, sortBy, typeFilter])

  const visibleItems = items.filter((item) => {
    if (section === 'favorites' && !item.favorite) return false
    if (section === 'brand' && item.type !== 'brand') return false
    if (section === 'projects' && item.type === 'brand') return false
    if (finalOnly && !/aprovad|final|executad/i.test(item.status || '')) return false
    return true
  })

  const itemOriginRoute = (item: GlobalLibraryItem) => {
    if (item.projectId) return `/projetos/${item.projectId}`
    if (item.brandId) return `/brand-kit?marca=${encodeURIComponent(item.brandId)}`
    if (item.type === 'reports') return '/loops'
    return null
  }

  const sectionTitle = {
    full: 'Biblioteca completa',
    favorites: 'Favoritos',
    brand: 'Marca',
    projects: 'Projetos',
  }[section]

  const renderTileVisual = (item: GlobalLibraryItem) => {
    if (item.type === 'reports') {
      return (
        <div className="file-visual report-preview">
          <small>{item.subtitle}</small>
          <strong>{item.title}</strong>
          <span className="ui-badge">✦ IA</span>
        </div>
      )
    }
    if (item.type === 'brand') {
      return (
        <div className="file-visual brief-preview">
          <span className="ui-badge">{item.status}</span>
          <strong>{item.title}</strong>
        </div>
      )
    }
    if (item.fileUrl && item.contentType?.startsWith('image/')) {
      return (
        <div className="file-visual folder-preview">
          <img src={item.fileUrl} alt={item.title} />
        </div>
      )
    }
    return (
      <div className="file-visual folder-preview">
        <Folder size={56} strokeWidth={1.3} />
      </div>
    )
  }

  return (
    <div className="page-split">
      <aside className={`section-sidebar${sidebarCollapsed ? ' collapsed' : ''}`} aria-label="Biblioteca">
        <header>
          <button
            type="button"
            className="ui-icon"
            aria-label={sidebarCollapsed ? 'Mostrar barra lateral' : 'Ocultar barra lateral'}
            onClick={() => setSidebarCollapsed((c) => !c)}
          >
            <PanelLeft size={16} />
          </button>
          <h2>Biblioteca</h2>
        </header>

        <div className="sidebar-body">
          {([
            ['full', 'Biblioteca completa', BookOpen, counts.all ?? items.length],
            ['favorites', 'Favoritos', Heart, items.filter((i) => i.favorite).length],
            ['brand', 'Marca', Brain, counts.brand ?? 0],
            ['projects', 'Projetos', Folder, (counts.designs ?? 0) + (counts.files ?? 0)],
          ] as const).map(([key, label, Icon, count]) => (
            <button
              key={key}
              type="button"
              className={`side-link${section === key ? ' is-active' : ''}`}
              aria-current={section === key ? 'page' : undefined}
              onClick={() => {
                setSection(key)
                if (key === 'brand') setTypeFilter('brand')
                else if (key === 'full') setTypeFilter('all')
              }}
            >
              <Icon size={15} />
              <span>{label}</span>
              <small>{count}</small>
            </button>
          ))}
        </div>
      </aside>

      <section className="page-body">
        <header className="page-heading">
          <h1>{sectionTitle}</h1>
          <div className="ui-tools">
            <label className="ui-search">
              <Search size={15} />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar na biblioteca"
                aria-label="Buscar na biblioteca"
              />
            </label>
            <details className="ui-dropdown">
              <summary className="ui-button primary">
                Novo <ChevronDown size={14} />
              </summary>
              <div className="ui-menu">
                <button type="button" onClick={() => navigate('/brand-kit')}>Abrir Brand Kit</button>
                <button type="button" onClick={() => navigate('/novo-projeto')}>Criar briefing</button>
              </div>
            </details>
          </div>
        </header>

        <div className="ui-bar">
          <div className="ui-tabs" role="group" aria-label="Tipos de arquivo">
            {([
              ['all', 'Todos os tipos'],
              ['brand', 'Ativos'],
              ['designs', 'Entregas'],
              ['reports', 'Relatórios'],
              ['files', 'Arquivos'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className="ui-tab"
                aria-pressed={typeFilter === key}
                onClick={() => {
                  setSection('full')
                  setTypeFilter(key)
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="ui-tools">
            <button
              type="button"
              className="ui-button"
              aria-pressed={finalOnly}
              onClick={() => setFinalOnly((f) => !f)}
            >
              {finalOnly ? '✓ Final' : 'Final'}
            </button>

            <details className="ui-dropdown">
              <summary className="ui-icon" aria-label="Ordenar" title="Ordenar">
                <ArrowUpDown size={15} />
              </summary>
              <div className="ui-menu">
                <button
                  type="button"
                  aria-pressed={sortBy === 'recent'}
                  onClick={(e) => {
                    setSortBy('recent')
                    e.currentTarget.closest('details')?.removeAttribute('open')
                  }}
                >
                  <span>Mais recentes</span>
                  <span aria-hidden="true">{sortBy === 'recent' ? '✓' : ''}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={sortBy === 'name'}
                  onClick={(e) => {
                    setSortBy('name')
                    e.currentTarget.closest('details')?.removeAttribute('open')
                  }}
                >
                  <span>Nome (A–Z)</span>
                  <span aria-hidden="true">{sortBy === 'name' ? '✓' : ''}</span>
                </button>
              </div>
            </details>

            <div className="ui-tabs" role="group" aria-label="Modo de visualização">
              <button
                type="button"
                className="ui-tab"
                aria-pressed={viewMode === 'grid'}
                onClick={() => setViewMode('grid')}
              >
                Grade
              </button>
              <button
                type="button"
                className="ui-tab"
                aria-pressed={viewMode === 'list'}
                onClick={() => setViewMode('list')}
              >
                Lista
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="page-card">Carregando itens da biblioteca...</div>
        ) : visibleItems.length === 0 ? (
          <div className="ui-empty boxed">
            <div className="empty-icon"><BookOpen size={18} /></div>
            <h2>Nenhum item encontrado</h2>
            <p>Arquivos, entregas aprovadas e relatórios que correspondam a esta visualização aparecerão aqui.</p>
          </div>
        ) : (
          <div className={`library-grid${viewMode === 'list' ? ' list-mode' : ''}`}>
            {visibleItems.map((item) => {
              const originRoute = itemOriginRoute(item)
              return (
              <article key={item.id} className="library-tile">
                <button
                  type="button"
                  className="tile-open"
                  onClick={() => {
                    if (item.fileUrl) {
                      setPreviewItem({
                        name: item.title,
                        url: item.fileUrl,
                        contentType: item.contentType,
                        sizeBytes: item.sizeBytes ?? undefined,
                      })
                    } else if (originRoute) {
                      navigate(originRoute)
                    }
                  }}
                >
                  {renderTileVisual(item)}
                  <div className="tile-caption">
                    <strong>{item.title}</strong>
                    <small>{item.subtitle} · {item.status}</small>
                  </div>
                </button>

                <details className="ui-dropdown">
                  <summary className="ui-icon" aria-label={`Ações para ${item.title}`}>
                    <MoreHorizontal size={15} />
                  </summary>
                  <div className="ui-menu">
                    {item.fileUrl && (
                      <button
                        type="button"
                        onClick={(e) => {
                          setPreviewItem({
                            name: item.title,
                            url: item.fileUrl ?? undefined,
                            contentType: item.contentType,
                            sizeBytes: item.sizeBytes ?? undefined,
                          })
                          e.currentTarget.closest('details')?.removeAttribute('open')
                        }}
                      >
                        Visualizar arquivo
                      </button>
                    )}
                    {originRoute && (
                      <button
                        type="button"
                        onClick={() => navigate(originRoute)}
                      >
                        Abrir origem
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => navigate(`/novo-projeto?ref=${encodeURIComponent(item.title)}`)}
                    >
                      Referenciar no briefing
                    </button>
                  </div>
                </details>
              </article>
              )
            })}
          </div>
        )}
      </section>

      {previewItem && <FilePreviewModal file={previewItem} onClose={() => setPreviewItem(null)} />}
    </div>
  )
}

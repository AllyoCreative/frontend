import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { PanelLeft } from 'lucide-react'
import { FilePreviewModal, type PreviewableFile } from '../components/FilePreviewModal'
import { DashedFolderSvg, SsIcon } from '../components/SupersideIcons'
import { useApp } from '../AppContext'
import { designFavoriteKey, readDesignFavorite } from '../utils/designFavorites'
import { api, type GlobalLibraryItem } from '../services/api'

type LibraryView = 'all' | 'designs' | 'files' | 'brand' | 'reports'
type SidebarSection = 'full' | 'favorites' | 'brand' | 'projects'

export function LibraryPage() {
  const navigate = useNavigate()
  const { currentUser, workspace } = useApp()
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

  const isFavorite = (item: GlobalLibraryItem) => item.type === 'designs'
    ? readDesignFavorite(designFavoriteKey(item.id.replace(/^design:/, ''), workspace?.id, currentUser?.id)) ?? item.favorite
    : item.favorite

  const visibleItems = items.filter((item) => {
    if (section === 'favorites' && !isFavorite(item)) return false
    if (section === 'brand' && item.type !== 'brand') return false
    if (section === 'projects' && item.type === 'brand') return false
    if (finalOnly && !/aprovad|final|executad/i.test(item.status || '')) return false
    return true
  })

  const itemOriginRoute = (item: GlobalLibraryItem) => {
    if (item.type === 'designs' && item.projectId) return `/projetos/${item.projectId}/entregas?file=${encodeURIComponent(item.id.replace(/^design:/, ''))}`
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
        <DashedFolderSvg />
      </div>
    )
  }

  const renderTile = (item: GlobalLibraryItem) => {
    const originRoute = itemOriginRoute(item)
    const resourceLink = item.contentType === 'text/uri-list' && item.fileUrl && /^https?:\/\//i.test(item.fileUrl) ? item.fileUrl : null
    return (
      <article key={item.id} className="library-tile">
        <button
          type="button"
          className="tile-open"
          onClick={() => {
            if (resourceLink) {
              window.open(resourceLink, '_blank', 'noopener,noreferrer')
            } else if (section === 'favorites' && item.type === 'designs' && originRoute) {
              navigate(originRoute)
            } else if (item.fileUrl) {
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
            <SsIcon id="more" />
          </summary>
          <div className="ui-menu">
            {resourceLink ? <a href={resourceLink} target="_blank" rel="noreferrer">Abrir link</a> : item.fileUrl && (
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
              <button type="button" onClick={() => navigate(originRoute)}>Abrir origem</button>
            )}
            <button type="button" onClick={() => navigate(`/novo-projeto?ref=${encodeURIComponent(item.title)}`)}>
              Referenciar no briefing
            </button>
          </div>
        </details>
      </article>
    )
  }

  const stacks: GlobalLibraryItem[][] = Array.from({ length: 5 }, () => [])
  visibleItems.forEach((entry, index) => stacks[index % 5].push(entry))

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
            <PanelLeft size={16} strokeWidth={1.7} />
          </button>
          <h2>Biblioteca</h2>
        </header>

        <div className="sidebar-body">
          {([
            ['full', 'Biblioteca completa', 'library', counts.all ?? items.length],
            ['favorites', 'Favoritos', 'inspiration', items.filter(isFavorite).length],
            ['brand', 'Marca', 'brain', counts.brand ?? 0],
            ['projects', 'Projetos', 'projects', (counts.designs ?? 0) + (counts.files ?? 0)],
          ] as const).map(([key, label, iconId, count]) => (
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
              <SsIcon id={iconId} />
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
              <SsIcon id="search" />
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
                Novo <SsIcon id="chevron" />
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
            <button type="button" className="ui-button" aria-pressed={finalOnly} onClick={() => setFinalOnly((f) => !f)}>
              {finalOnly ? '✓ Final' : 'Final'}
            </button>

            <details className="ui-dropdown">
              <summary className="ui-icon" aria-label="Ordenar" title="Ordenar">
                <SsIcon id="chevron" />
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
              <button type="button" className="ui-tab" aria-pressed={viewMode === 'grid'} onClick={() => setViewMode('grid')}>
                Grade
              </button>
              <button type="button" className="ui-tab" aria-pressed={viewMode === 'list'} onClick={() => setViewMode('list')}>
                Lista
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="page-card">Carregando itens da biblioteca...</div>
        ) : visibleItems.length === 0 ? (
          <div className="ui-empty boxed">
            <div className="empty-icon"><SsIcon id="library" /></div>
            <h2>Nenhum item encontrado</h2>
            <p>Arquivos, entregas aprovadas e relatórios que correspondam a esta visualização aparecerão aqui.</p>
          </div>
        ) : viewMode === 'list' ? (
          <div className="library-grid list-mode">
            {visibleItems.map(renderTile)}
          </div>
        ) : (
          <div className="library-grid">
            {stacks.map((col, colIndex) => (
              <div key={colIndex} className="tile-stack">
                {col.map(renderTile)}
              </div>
            ))}
          </div>
        )}
      </section>

      {previewItem && <FilePreviewModal file={previewItem} onClose={() => setPreviewItem(null)} />}
    </div>
  )
}

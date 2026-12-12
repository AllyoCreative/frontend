import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BookOpen, Download, Eye, LayoutGrid, List, Search, Sparkles } from 'lucide-react'
import { FilePreviewModal, type PreviewableFile } from '../components/FilePreviewModal'
import { api, type GlobalLibraryItem } from '../services/api'

type LibraryView = 'all' | 'designs' | 'files' | 'brand' | 'reports'

export function LibraryPage() {
  const navigate = useNavigate()
  const [items, setItems] = useState<GlobalLibraryItem[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [typeFilter, setTypeFilter] = useState<LibraryView>('all')
  const [sortBy, setSortBy] = useState<'recent' | 'name'>('recent')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [search, setSearch] = useState('')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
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

  const visibleItems = favoritesOnly ? items.filter((item) => item.favorite) : items

  return (
    <div className="allyo-module-page">
      <header className="allyo-module-header">
        <div>
          <h1>Biblioteca</h1>
          <p>Todos os arquivos de projetos, entregas aprovadas, ativos de Brand Kit e relatórios do workspace.</p>
        </div>
        <button type="button" className="primary-button" onClick={() => navigate('/brand-kit')}>
          Gerenciar Brand Kit
        </button>
      </header>

      <div className="allyo-toolbar">
        <div className="allyo-pills" role="group" aria-label="Visões da biblioteca">
          {([
            ['all', `Todos (${counts.all ?? items.length})`],
            ['designs', `Entregas (${counts.designs ?? 0})`],
            ['files', `Arquivos (${counts.files ?? 0})`],
            ['brand', `Brand Kit (${counts.brand ?? 0})`],
            ['reports', `Relatórios (${counts.reports ?? 0})`],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`allyo-pill-btn${typeFilter === key && !favoritesOnly ? ' active' : ''}`}
              onClick={() => {
                setFavoritesOnly(false)
                setTypeFilter(key)
              }}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            className={`allyo-pill-btn${favoritesOnly ? ' active' : ''}`}
            onClick={() => setFavoritesOnly((curr) => !curr)}
          >
            Favoritos
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <label className="allyo-search-input">
            <Search size={15} color="#6b7670" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar na biblioteca..."
              aria-label="Buscar na biblioteca"
            />
          </label>

          <select
            aria-label="Ordenar biblioteca"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'recent' | 'name')}
            style={{ height: 38, borderRadius: 10, border: '1px solid #d8dcd5', padding: '0 10px', background: '#fff' }}
          >
            <option value="recent">Mais recentes</option>
            <option value="name">Nome (A-Z)</option>
          </select>

          <button
            type="button"
            className="secondary-button"
            aria-label="Visualização em grade"
            onClick={() => setViewMode('grid')}
          >
            <LayoutGrid size={16} />
          </button>
          <button
            type="button"
            className="secondary-button"
            aria-label="Visualização em lista"
            onClick={() => setViewMode('list')}
          >
            <List size={16} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="allyo-card">Carregando itens da biblioteca...</div>
      ) : visibleItems.length === 0 ? (
        <div className="allyo-card" style={{ textAlign: 'center', padding: 48 }}>
          <BookOpen size={28} color="#6b7670" style={{ margin: '0 auto 10px' }} />
          <h2 style={{ margin: '0 0 6px', fontSize: 18 }}>Nenhum ativo encontrado</h2>
          <p style={{ margin: 0, color: '#6b7670' }}>Envie arquivos em projetos, no Brand Kit ou execute um Loop para gerar relatórios.</p>
        </div>
      ) : (
        <div className={viewMode === 'grid' ? 'allyo-grid-3' : 'floating-panel__list'}>
          {visibleItems.map((item) => (
            <article key={item.id} className="allyo-card" style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div style={{ minWidth: 0 }}>
                  <strong style={{ display: 'block', fontSize: 14, color: '#131f15' }}>{item.title}</strong>
                  <small style={{ color: '#647069' }}>{item.subtitle}</small>
                </div>
                <span className="allyo-status-tag">{item.status}</span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                {item.fileUrl && (
                  <>
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => setPreviewItem({
                        name: item.title,
                        url: item.fileUrl ?? undefined,
                        contentType: item.contentType,
                        sizeBytes: item.sizeBytes ?? undefined,
                      })}
                    >
                      <Eye size={14} /> Visualizar
                    </button>
                    <a className="secondary-button" href={item.fileUrl} target="_blank" rel="noreferrer" download={item.title}>
                      <Download size={14} /> Baixar
                    </a>
                  </>
                )}
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => navigate(`/novo-projeto?ref=${encodeURIComponent(item.title)}`)}
                >
                  <Sparkles size={14} /> Usar no briefing
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {previewItem && <FilePreviewModal file={previewItem} onClose={() => setPreviewItem(null)} />}
    </div>
  )
}

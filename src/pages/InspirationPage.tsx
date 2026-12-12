import { type FormEvent, useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ChevronDown,
  Folder,
  Lightbulb,
  MoreHorizontal,
  PanelLeft,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useApp } from '../AppContext'
import { api, type InspirationCollectionSummary, type InspirationItemSummary } from '../services/api'

const ASSET_BY_FORMAT: Record<string, string> = {
  Carousel: '/superside-assets/carousel.webp',
  Video: '/superside-assets/short-form-video.webp',
  Image: '/superside-assets/social-post-pack.webp',
  Banner: '/superside-assets/display-banner-set.webp',
  Landing: '/superside-assets/landing-page-design.webp',
  Deck: '/superside-assets/presentation.webp',
}

function resolveInspirationImage(item: InspirationItemSummary) {
  if (ASSET_BY_FORMAT[item.format]) return ASSET_BY_FORMAT[item.format]
  if (/carrossel|carousel/i.test(`${item.title} ${item.format}`)) return '/superside-assets/carousel.webp'
  if (/v[ií]deo|reels|ugc|motion/i.test(`${item.title} ${item.format}`)) return '/superside-assets/ugc-creator-ads.webp'
  if (/landing|web/i.test(`${item.title} ${item.category}`)) return '/superside-assets/landing-page-design.webp'
  if (/banner/i.test(item.title)) return '/superside-assets/display-banner-set.webp'
  return '/superside-assets/product-showcase-ads.webp'
}

export function InspirationPage() {
  const { notify } = useApp()
  const navigate = useNavigate()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [items, setItems] = useState<InspirationItemSummary[]>([])
  const [collections, setCollections] = useState<InspirationCollectionSummary[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [formatFilter, setFormatFilter] = useState('')
  const [sortOrder, setSortOrder] = useState<'recent' | 'oldest'>('recent')
  const [savedOnly, setSavedOnly] = useState(false)
  const [collectionId, setCollectionId] = useState('')
  const [loading, setLoading] = useState(true)
  const [detailItem, setDetailItem] = useState<InspirationItemSummary | null>(null)
  const [showCollectionModal, setShowCollectionModal] = useState(false)
  const [newCollectionName, setNewCollectionName] = useState('')

  const loadInspiration = useCallback(async () => {
    try {
      const res = await api.getInspiration({ search, category, savedOnly, collectionId })
      setItems(res.items || [])
      setCollections(res.collections || [])
      setCategories(res.categories || [])
    } catch {
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [category, collectionId, savedOnly, search])

  useEffect(() => {
    let active = true
    api.getInspiration({ search, category, savedOnly, collectionId }).then((res) => {
      if (!active) return
      setItems(res.items || [])
      setCollections(res.collections || [])
      setCategories(res.categories || [])
      setLoading(false)
    }).catch(() => {
      if (!active) return
      setItems([])
      setLoading(false)
    })
    return () => { active = false }
  }, [category, collectionId, savedOnly, search])

  const handleToggleBookmark = async (item: InspirationItemSummary) => {
    try {
      if (item.bookmarked) {
        await api.removeInspirationBookmark(item.id)
        notify('Removido dos salvos.')
      } else {
        await api.saveInspirationBookmark({
          itemId: item.id,
          title: item.title,
          brandName: item.brandName,
          category: item.category,
          collectionId: collectionId || null,
        })
        notify('Salvo nas inspirações do workspace.')
      }
      await loadInspiration()
    } catch {
      notify('Não foi possível atualizar o item salvo.')
    }
  }

  const handleCreateCollection = async (event: FormEvent) => {
    event.preventDefault()
    if (!newCollectionName.trim()) return
    try {
      await api.createInspirationCollection({ name: newCollectionName.trim() })
      setNewCollectionName('')
      setShowCollectionModal(false)
      await loadInspiration()
      notify('Coleção criada.')
    } catch {
      notify('Não foi possível criar a coleção.')
    }
  }

  const handleDeleteCollection = async (id: string) => {
    try {
      await api.deleteInspirationCollection(id)
      if (collectionId === id) setCollectionId('')
      await loadInspiration()
      notify('Coleção excluída.')
    } catch {
      notify('Erro ao excluir coleção.')
    }
  }

  const activeCollection = collections.find((c) => c.id === collectionId)
  const filteredItems = items
    .filter((item) => !formatFilter || item.format === formatFilter)
  const visibleItems = sortOrder === 'oldest' ? [...filteredItems].reverse() : filteredItems
  const formats = Array.from(new Set(items.map((i) => i.format).filter(Boolean)))

  return (
    <div className="page-split">
      <aside className={`section-sidebar${sidebarCollapsed ? ' collapsed' : ''}`} aria-label="Inspiração">
        <header>
          <button
            type="button"
            className="ui-icon"
            aria-label={sidebarCollapsed ? 'Mostrar barra lateral' : 'Ocultar barra lateral'}
            onClick={() => setSidebarCollapsed((c) => !c)}
          >
            <PanelLeft size={16} />
          </button>
          <h2>Inspiração</h2>
          <div className="ui-tools">
            <button
              type="button"
              className="ui-icon"
              aria-label="Nova coleção"
              onClick={() => setShowCollectionModal(true)}
            >
              <Plus size={16} />
            </button>
          </div>
        </header>

        <div className="sidebar-body">
          {collections.length === 0 ? (
            <div className="sidebar-empty">
              <span aria-hidden="true">▧</span>
              <p>
                <button type="button" onClick={() => setShowCollectionModal(true)}>
                  Crie coleções
                </button>{' '}
                para salvar referências e enviar aos seus briefings.
              </p>
            </div>
          ) : (
            <>
              <small className="nav-caption">Coleções</small>
              {collections.map((col) => (
                <div key={col.id} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <button
                    type="button"
                    className={`side-link${collectionId === col.id ? ' is-active' : ''}`}
                    onClick={() => {
                      setSavedOnly(false)
                      setCollectionId(collectionId === col.id ? '' : col.id)
                    }}
                  >
                    <Folder size={15} />
                    <span>{col.name}</span>
                  </button>
                  <button
                    type="button"
                    className="ui-icon"
                    style={{ width: 26, height: 26, border: 0, background: 'transparent' }}
                    aria-label={`Remover coleção ${col.name}`}
                    onClick={() => void handleDeleteCollection(col.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </>
          )}
        </div>
      </aside>

      <section className="page-body">
        {detailItem ? (
          <>
            <header className="page-breadcrumb" style={{ margin: '-28px -36px 24px' }}>
              <div>
                <button type="button" className="breadcrumb-link" onClick={() => setDetailItem(null)}>
                  Inspiração
                </button>
                <span aria-hidden="true">›</span>
                <strong>{detailItem.title}</strong>
              </div>
              <div className="ui-tools">
                <button type="button" className="ui-button" onClick={() => void handleToggleBookmark(detailItem)}>
                  {detailItem.bookmarked ? 'Salvo' : 'Salvar referência'}
                </button>
                <button
                  type="button"
                  className="ui-button primary"
                  onClick={() => navigate(`/novo-projeto?${detailItem.catalogCode ? `servico=${encodeURIComponent(detailItem.catalogCode)}&` : ''}ref=${encodeURIComponent(detailItem.title)}`)}
                >
                  <Sparkles size={14} /> Usar no briefing
                </button>
              </div>
            </header>

            <div className="ad-detail">
              <article className="ad-tile">
                <div className={`ad-art${/video|reels/i.test(detailItem.format) ? ' tall' : ''}`} style={{ background: detailItem.accent }}>
                  <img src={resolveInspirationImage(detailItem)} alt={detailItem.title} />
                  {/video|reels/i.test(detailItem.format) && (
                    <span className="play-mark" aria-hidden="true"><Play size={16} /></span>
                  )}
                </div>
                <div className="ad-footer">
                  <span className="ad-brand">{detailItem.brandName}</span>
                  <small>● {detailItem.source === 'fixture_local' ? 'Exemplo local' : 'Catálogo Allyo'}</small>
                </div>
              </article>

              <section className="page-card">
                <h2>Detalhes da referência</h2>
                <p><strong>{detailItem.brandName}</strong></p>
                <p>{detailItem.summary}</p>
                <p>{detailItem.channel} · {detailItem.format} · {detailItem.category}</p>
                <div className="ui-tools" style={{ marginTop: 14 }}>
                  <button
                    type="button"
                    className="ui-button primary"
                    onClick={() => navigate(`/novo-projeto?${detailItem.catalogCode ? `servico=${encodeURIComponent(detailItem.catalogCode)}&` : ''}ref=${encodeURIComponent(detailItem.title)}`)}
                  >
                    Criar briefing inspirado
                  </button>
                </div>
              </section>
            </div>
          </>
        ) : (
          <>
            <header className="page-heading">
              <h1>{activeCollection?.name || 'Inspiração'}</h1>
              <div className="ui-tools">
                <label className="ui-search">
                  <Search size={15} />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar marcas ou formatos"
                    aria-label="Buscar inspiração"
                  />
                </label>
                <button type="button" className="ui-button primary" onClick={() => setShowCollectionModal(true)}>
                  <Plus size={15} /> Criar coleção
                </button>
              </div>
            </header>

            {!activeCollection && (
              <div className="ui-bar">
                <div className="ui-tabs" role="group" aria-label="Visões de inspiração">
                  <button
                    type="button"
                    className="ui-tab"
                    aria-pressed={!savedOnly && !collectionId}
                    onClick={() => { setSavedOnly(false); setCollectionId('') }}
                  >
                    Descobrir
                  </button>
                  <button
                    type="button"
                    className="ui-tab"
                    aria-pressed={savedOnly}
                    onClick={() => { setSavedOnly(true); setCollectionId('') }}
                  >
                    Salvos
                  </button>
                </div>
              </div>
            )}

            <div className="ui-bar">
              <div className="ui-tools">
                <details className="ui-dropdown">
                  <summary className="ui-button">
                    {category || 'Todas as categorias'} <ChevronDown size={14} />
                  </summary>
                  <div className="ui-menu">
                    <button
                      type="button"
                      aria-pressed={!category}
                      onClick={(e) => {
                        setCategory('')
                        e.currentTarget.closest('details')?.removeAttribute('open')
                      }}
                    >
                      <span>Todas as categorias</span>
                      <span aria-hidden="true">{!category ? '✓' : ''}</span>
                    </button>
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        aria-pressed={category === cat}
                        onClick={(e) => {
                          setCategory(cat)
                          e.currentTarget.closest('details')?.removeAttribute('open')
                        }}
                      >
                        <span>{cat}</span>
                        <span aria-hidden="true">{category === cat ? '✓' : ''}</span>
                      </button>
                    ))}
                  </div>
                </details>

                <details className="ui-dropdown">
                  <summary className="ui-button">
                    {formatFilter || 'Todos os formatos'} <ChevronDown size={14} />
                  </summary>
                  <div className="ui-menu">
                    <button
                      type="button"
                      aria-pressed={!formatFilter}
                      onClick={(e) => {
                        setFormatFilter('')
                        e.currentTarget.closest('details')?.removeAttribute('open')
                      }}
                    >
                      <span>Todos os formatos</span>
                      <span aria-hidden="true">{!formatFilter ? '✓' : ''}</span>
                    </button>
                    {formats.map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        aria-pressed={formatFilter === fmt}
                        onClick={(e) => {
                          setFormatFilter(fmt)
                          e.currentTarget.closest('details')?.removeAttribute('open')
                        }}
                      >
                        <span>{fmt}</span>
                        <span aria-hidden="true">{formatFilter === fmt ? '✓' : ''}</span>
                      </button>
                    ))}
                  </div>
                </details>
              </div>

              <div className="ui-tools">
                <details className="ui-dropdown">
                  <summary className="ui-button">
                    Ordenar: {sortOrder === 'recent' ? 'Mais recentes' : 'Mais antigos'} <ChevronDown size={14} />
                  </summary>
                  <div className="ui-menu">
                    <button
                      type="button"
                      aria-pressed={sortOrder === 'recent'}
                      onClick={(e) => {
                        setSortOrder('recent')
                        e.currentTarget.closest('details')?.removeAttribute('open')
                      }}
                    >
                      <span>Mais recentes</span>
                      <span aria-hidden="true">{sortOrder === 'recent' ? '✓' : ''}</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={sortOrder === 'oldest'}
                      onClick={(e) => {
                        setSortOrder('oldest')
                        e.currentTarget.closest('details')?.removeAttribute('open')
                      }}
                    >
                      <span>Mais antigos</span>
                      <span aria-hidden="true">{sortOrder === 'oldest' ? '✓' : ''}</span>
                    </button>
                  </div>
                </details>
              </div>
            </div>

            {loading ? (
              <div className="page-card">Carregando inspirações...</div>
            ) : visibleItems.length === 0 ? (
              <div className="ui-empty boxed">
                <div className="empty-icon"><Lightbulb size={18} /></div>
                <h2>Nenhuma referência encontrada</h2>
                <p>Referências salvas e formatos que correspondam aos filtros aparecerão aqui.</p>
              </div>
            ) : (
              <div className="market-grid">
                {visibleItems.map((item) => {
                  const isVideo = /video|reels/i.test(item.format)
                  return (
                    <article key={item.id} className="ad-tile">
                      <button
                        type="button"
                        className={`ad-art${isVideo ? ' tall' : ''}`}
                        style={{ backgroundColor: item.accent }}
                        onClick={() => setDetailItem(item)}
                      >
                        <img src={resolveInspirationImage(item)} alt={item.title} />
                        {isVideo && <span className="play-mark" aria-hidden="true"><Play size={15} /></span>}
                      </button>
                      <div className="ad-footer">
                        <button type="button" className="ad-brand" onClick={() => setDetailItem(item)}>
                          {item.brandName} · {item.title}
                        </button>
                        <small>● {item.format}</small>
                      </div>
                      <details className="ui-dropdown">
                        <summary className="ui-icon" aria-label={`Ações para ${item.title}`}>
                          <MoreHorizontal size={15} />
                        </summary>
                        <div className="ui-menu">
                          <button
                            type="button"
                            onClick={(e) => {
                              void handleToggleBookmark(item)
                              e.currentTarget.closest('details')?.removeAttribute('open')
                            }}
                          >
                            {item.bookmarked ? 'Remover dos salvos' : 'Salvar referência'}
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate(`/novo-projeto?${item.catalogCode ? `servico=${encodeURIComponent(item.catalogCode)}&` : ''}ref=${encodeURIComponent(item.title)}`)}
                          >
                            Usar no briefing
                          </button>
                        </div>
                      </details>
                    </article>
                  )
                })}
              </div>
            )}
          </>
        )}
      </section>

      {showCollectionModal && (
        <div
          className="account-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-collection-title"
          onMouseDown={(e) => { if (e.target === e.currentTarget) setShowCollectionModal(false) }}
        >
          <form onSubmit={handleCreateCollection}>
            <header>
              <div>
                <h2 id="new-collection-title">Nova coleção</h2>
                <p>Agrupe referências visuais para futuras campanhas.</p>
              </div>
              <button type="button" onClick={() => setShowCollectionModal(false)} aria-label="Fechar">×</button>
            </header>
            <label>
              Nome da coleção
              <input value={newCollectionName} onChange={(e) => setNewCollectionName(e.target.value)} placeholder="Ex.: Referências Black Friday" required />
            </label>
            <footer>
              <button type="button" className="ui-button" onClick={() => setShowCollectionModal(false)}>Cancelar</button>
              <button type="submit" className="ui-button primary">Criar coleção</button>
            </footer>
          </form>
        </div>
      )}
    </div>
  )
}

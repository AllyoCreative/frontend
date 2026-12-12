import { type FormEvent, useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bookmark, FolderPlus, Lightbulb, Search, Sparkles, Trash2 } from 'lucide-react'
import { useApp } from '../AppContext'
import { api, type InspirationCollectionSummary, type InspirationItemSummary } from '../services/api'

export function InspirationPage() {
  const { notify } = useApp()
  const navigate = useNavigate()
  const [items, setItems] = useState<InspirationItemSummary[]>([])
  const [collections, setCollections] = useState<InspirationCollectionSummary[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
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

  return (
    <div className="allyo-module-page">
      <header className="allyo-module-header">
        <div>
          <h1>Inspiração</h1>
          <p>Explore formatos validados do catálogo Allyo e referências locais curadas, salve favoritos e organize coleções.</p>
        </div>
        <button type="button" className="primary-button" onClick={() => setShowCollectionModal(true)}>
          <FolderPlus size={16} /> Nova coleção
        </button>
      </header>

      <div className="allyo-toolbar">
        <div className="allyo-pills" role="group" aria-label="Filtros de inspiração">
          <button
            type="button"
            className={`allyo-pill-btn${!savedOnly && !collectionId ? ' active' : ''}`}
            onClick={() => { setSavedOnly(false); setCollectionId('') }}
          >
            Explorar tudo
          </button>
          <button
            type="button"
            className={`allyo-pill-btn${savedOnly ? ' active' : ''}`}
            onClick={() => { setSavedOnly(true); setCollectionId('') }}
          >
            Salvos
          </button>
          {collections.map((col) => (
            <span key={col.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <button
                type="button"
                className={`allyo-pill-btn${collectionId === col.id ? ' active' : ''}`}
                onClick={() => { setSavedOnly(false); setCollectionId(col.id) }}
              >
                {col.name}
              </button>
              <button
                type="button"
                aria-label={`Remover coleção ${col.name}`}
                onClick={() => handleDeleteCollection(col.id)}
                style={{ border: 0, background: 'transparent', cursor: 'pointer', color: '#848984' }}
              >
                <Trash2 size={13} />
              </button>
            </span>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <label className="allyo-search-input">
            <Search size={15} color="#6b7670" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar formatos, marcas..."
              aria-label="Buscar inspiração"
            />
          </label>
          <select
            aria-label="Filtrar por categoria"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            style={{ height: 38, borderRadius: 10, border: '1px solid #d8dcd5', padding: '0 10px', background: '#fff' }}
          >
            <option value="">Todas as categorias</option>
            {categories.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="allyo-card">Carregando inspirações...</div>
      ) : items.length === 0 ? (
        <div className="allyo-card" style={{ textAlign: 'center', padding: 48 }}>
          <Lightbulb size={28} color="#6b7670" style={{ margin: '0 auto 10px' }} />
          <h2 style={{ margin: '0 0 6px', fontSize: 18 }}>Nenhuma referência corresponde ao filtro</h2>
          <p style={{ margin: 0, color: '#6b7670' }}>Limpe a busca ou explore outras categorias.</p>
        </div>
      ) : (
        <div className="allyo-grid-3">
          {items.map((item) => (
            <article key={item.id} className="allyo-card" style={{ display: 'grid', gap: 10 }}>
              <div style={{ height: 96, borderRadius: 12, background: item.accent, color: '#fff', padding: 14, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 11, fontWeight: 700, opacity: 0.88 }}>
                  {item.source === 'fixture_local' ? 'Fixture local' : 'Catálogo Allyo'} · {item.format}
                </span>
                <strong style={{ fontSize: 15 }}>{item.brandName}</strong>
              </div>
              <div>
                <h2 style={{ margin: '0 0 4px', fontSize: 15 }}>{item.title}</h2>
                <p style={{ margin: 0, fontSize: 13, color: '#5c6862' }}>{item.summary}</p>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="secondary-button" onClick={() => setDetailItem(item)}>
                  Ver detalhes
                </button>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="secondary-button"
                    aria-pressed={item.bookmarked}
                    onClick={() => handleToggleBookmark(item)}
                  >
                    <Bookmark size={14} fill={item.bookmarked ? 'currentColor' : 'none'} />
                    {item.bookmarked ? 'Salvo' : 'Salvar'}
                  </button>
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => navigate(`/novo-projeto?${item.catalogCode ? `servico=${encodeURIComponent(item.catalogCode)}&` : ''}ref=${encodeURIComponent(item.title)}`)}
                  >
                    <Sparkles size={14} /> Usar
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {detailItem && (
        <div className="account-modal" role="dialog" aria-modal="true" aria-labelledby="insp-detail-title" onMouseDown={(e) => { if (e.target === e.currentTarget) setDetailItem(null) }}>
          <div style={{ padding: 22, display: 'grid', gap: 14 }}>
            <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 id="insp-detail-title" style={{ margin: 0 }}>{detailItem.title}</h2>
              <button type="button" onClick={() => setDetailItem(null)} aria-label="Fechar">×</button>
            </header>
            <p style={{ margin: 0, color: '#5c6862' }}>{detailItem.summary}</p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <span className="allyo-status-tag">{detailItem.category}</span>
              <span className="allyo-status-tag">{detailItem.channel}</span>
              <span className="allyo-status-tag">{detailItem.format}</span>
            </div>
            <footer style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="secondary-button" onClick={() => setDetailItem(null)}>Fechar</button>
              <button
                type="button"
                className="primary-button"
                onClick={() => navigate(`/novo-projeto?${detailItem.catalogCode ? `servico=${encodeURIComponent(detailItem.catalogCode)}&` : ''}ref=${encodeURIComponent(detailItem.title)}`)}
              >
                Criar briefing inspirado
              </button>
            </footer>
          </div>
        </div>
      )}

      {showCollectionModal && (
        <div className="account-modal" role="dialog" aria-modal="true" aria-labelledby="new-collection-title" onMouseDown={(e) => { if (e.target === e.currentTarget) setShowCollectionModal(false) }}>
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
              <button type="button" className="secondary-button" onClick={() => setShowCollectionModal(false)}>Cancelar</button>
              <button type="submit" className="primary-button">Criar coleção</button>
            </footer>
          </form>
        </div>
      )}
    </div>
  )
}

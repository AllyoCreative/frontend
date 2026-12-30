import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowUpDown,
  Bookmark,
  Check,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  FolderPlus,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Megaphone,
  PanelLeft,
  Play,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react'
import { useApp } from '../AppContext'
import {
  api,
  type InspirationCollectionSummary,
  type MarketCompetitorBrand,
  type MarketCreativeItem,
} from '../services/api'

type InspTab = 'following' | 'saved'
type KindFilter = 'ad' | 'post'
type AdPlatform = 'Meta' | 'Instagram' | 'TikTok' | 'LinkedIn'
type AdFormat = 'Imagem' | 'Vídeo' | 'Carrossel'
type AdStatus = 'Ativo' | 'Inativo'
type RunningRange = 'any' | 'under7' | 'over7' | 'over14' | 'over30' | 'over180' | 'over365'
type SortMode = 'newest' | 'longest'

interface BrandKitOption {
  id: string
  name: string
  color: string
}

function formatDurationCompact(days: number) {
  if (days <= 0) return 'Hoje'
  return `${days}d`
}

function formatDurationLong(days: number, status: AdStatus, kind: 'ad' | 'post' = 'ad') {
  const prefix = kind === 'post' ? 'Publicado há' : status === 'Ativo' ? 'Ativo há' : 'Veiculado por'
  if (days === 1) return `${prefix} 1 dia`
  return `${prefix} ${days} dias`
}

function matchesRunningRange(days: number, range: RunningRange) {
  switch (range) {
    case 'under7': return days < 7
    case 'over7': return days >= 7
    case 'over14': return days >= 14
    case 'over30': return days >= 30
    case 'over180': return days >= 180
    case 'over365': return days >= 365
    default: return true
  }
}

function BrandAvatar({
  name,
  logoUrl,
  color,
  initials,
  size = 'md',
}: {
  name: string
  logoUrl?: string | null
  color: string
  initials: string
  size?: 'sm' | 'md' | 'lg'
}) {
  const [imgError, setImgError] = useState(false)
  useEffect(() => {
    setImgError(false)
  }, [logoUrl])

  const sizeClass = size === 'sm' ? ' is-sm' : size === 'lg' ? ' is-lg' : ''

  if (logoUrl && !imgError) {
    return (
      <span className={`ss-insp-avatar is-logo${sizeClass}`}>
        <img
          src={logoUrl}
          alt={name}
          loading="lazy"
          onError={() => setImgError(true)}
        />
      </span>
    )
  }

  return (
    <span className={`ss-insp-avatar${sizeClass}`} style={{ background: color }}>
      {initials}
    </span>
  )
}

export function InspirationPage() {
  const { notify } = useApp()
  const navigate = useNavigate()

  const [sidebarOpen, setSidebarOpen] = useState(() => {
    try {
      return localStorage.getItem('allyo_insp_sidebar_open') !== '0'
    } catch {
      return true
    }
  })

  const toggleSidebar = (next: boolean) => {
    setSidebarOpen(next)
    try {
      localStorage.setItem('allyo_insp_sidebar_open', next ? '1' : '0')
    } catch {
      // ignore storage errors
    }
  }

  const [activeTab, setActiveTab] = useState<InspTab>('following')
  const [activeKind, setActiveKind] = useState<KindFilter>('ad')
  const [selectedBrandKitId, setSelectedBrandKitId] = useState<string>('') // '' = todos os Brand Kits
  const [selectedBrandId, setSelectedBrandId] = useState<string | null>(null)
  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(null)
  const [brandsExpanded, setBrandsExpanded] = useState(false)
  const [brandSearch, setBrandSearch] = useState('')

  // Real Market Feed State
  const [brandKits, setBrandKits] = useState<BrandKitOption[]>([])
  const [brands, setBrands] = useState<MarketCompetitorBrand[]>([])
  const [creatives, setCreatives] = useState<MarketCreativeItem[]>([])
  const [collections, setCollections] = useState<InspirationCollectionSummary[]>([])
  const [savedMap, setSavedMap] = useState<Record<string, string | null>>({})
  const [liveConnector, setLiveConnector] = useState<'scrapecreators' | 'meta_api' | 'gemini_market'>('gemini_market')
  const [loadingMarket, setLoadingMarket] = useState(true)
  const [refreshingMarket, setRefreshingMarket] = useState(false)
  const [failedMediaIds, setFailedMediaIds] = useState<Record<string, boolean>>({})

  // 6 Filter states + Sort
  const [openFilter, setOpenFilter] = useState<string | null>(null)
  const [filterBrandIds, setFilterBrandIds] = useState<string[]>([])
  const [filterBrandSearch, setFilterBrandSearch] = useState('')
  const [filterStyles, setFilterStyles] = useState<string[]>([])
  const [filterStyleSearch, setFilterStyleSearch] = useState('')
  const [filterPlatform, setFilterPlatform] = useState<AdPlatform | 'any'>('any')
  const [filterFormats, setFilterFormats] = useState<AdFormat[]>([])
  const [filterStatus, setFilterStatus] = useState<AdStatus | 'any'>('any')
  const [filterRunning, setFilterRunning] = useState<RunningRange>('any')
  const [sortMode, setSortMode] = useState<SortMode>('newest')
  const [visibleLimit, setVisibleLimit] = useState(18)

  // Modals & Popovers
  const [selectedAd, setSelectedAd] = useState<MarketCreativeItem | null>(null)
  const [carouselIdx, setCarouselIdx] = useState(0)
  const [cardCollectionMenuAdId, setCardCollectionMenuAdId] = useState<string | null>(null)
  const [modalCollectionMenuOpen, setModalCollectionMenuOpen] = useState(false)
  const [createColModalOpen, setCreateColModalOpen] = useState(false)
  const [newColName, setNewColName] = useState('')
  const [creatingCol, setCreatingCol] = useState(false)
  const [addBrandModalOpen, setAddBrandModalOpen] = useState(false)
  const [newBrandName, setNewBrandName] = useState('')
  const [newBrandDomain, setNewBrandDomain] = useState('')
  const [addingBrand, setAddingBrand] = useState(false)

  const loadMarket = useCallback(async (opts?: { brandId?: string; refresh?: boolean }) => {
    const isRefresh = Boolean(opts?.refresh)
    if (isRefresh) {
      setRefreshingMarket(true)
    } else {
      setLoadingMarket(true)
    }
    try {
      const res = await api.getInspirationMarket({
        brandId: opts?.brandId || undefined,
        refresh: isRefresh,
      })
      setBrandKits(res.brandKits || [])
      setBrands(res.competitors || [])
      setCreatives(res.creatives || [])
      setCollections(res.collections || [])
      setLiveConnector(res.liveConnector || 'gemini_market')
      const nextSaved: Record<string, string | null> = {}
      for (const bm of res.bookmarks || []) {
        nextSaved[bm.itemId] = bm.collectionId || null
      }
      setSavedMap(nextSaved)
      if (isRefresh) {
        notify('Inspirações de concorrentes atualizadas!')
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Não foi possível carregar as inspirações do mercado.')
    } finally {
      setLoadingMarket(false)
      setRefreshingMarket(false)
    }
  }, [notify])

  useEffect(() => {
    void loadMarket({ brandId: selectedBrandKitId || undefined })
  }, [loadMarket, selectedBrandKitId])

  useEffect(() => {
    const closeAll = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null
      if (!t?.closest('.ss-insp-popover-anchor')) {
        setOpenFilter(null)
        setCardCollectionMenuAdId(null)
        setModalCollectionMenuOpen(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenFilter(null)
        setCardCollectionMenuAdId(null)
        setModalCollectionMenuOpen(false)
        setSelectedAd(null)
        setCreateColModalOpen(false)
        setAddBrandModalOpen(false)
      }
    }
    document.addEventListener('mousedown', closeAll)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', closeAll)
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  const allStylesWithCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const ad of creatives) {
      for (const s of ad.styles) counts.set(s, (counts.get(s) || 0) + 1)
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1])
  }, [creatives])

  const adCountsByBrand = useMemo(() => {
    const map = new Map<string, number>()
    for (const ad of creatives) map.set(ad.brandId, (map.get(ad.brandId) || 0) + 1)
    return map
  }, [creatives])

  const followedBrands = useMemo(
    () =>
      brands.filter(
        (b) => !brandSearch.trim() || `${b.name} ${b.domain} ${b.brandKitName}`.toLowerCase().includes(brandSearch.trim().toLowerCase()),
      ),
    [brands, brandSearch],
  )

  const selectedBrand = useMemo(
    () => brands.find((b) => b.id === selectedBrandId) || null,
    [brands, selectedBrandId],
  )

  const activeBrandKit = useMemo(
    () => brandKits.find((bk) => bk.id === selectedBrandKitId) || null,
    [brandKits, selectedBrandKitId],
  )

  const isAdSaved = (adId: string) => Object.prototype.hasOwnProperty.call(savedMap, adId)

  const toggleSaveAd = async (ad: MarketCreativeItem, collectionId?: string | null) => {
    const alreadySaved = isAdSaved(ad.id)
    if (alreadySaved && collectionId === undefined) {
      setSavedMap((prev) => {
        const copy = { ...prev }
        delete copy[ad.id]
        return copy
      })
      try {
        await api.removeInspirationBookmark(ad.id)
      } catch {
        // ignore if not persisted
      }
      notify('Criativo removido dos salvos.')
    } else {
      setSavedMap((prev) => ({ ...prev, [ad.id]: collectionId ?? null }))
      try {
        await api.saveInspirationBookmark({
          itemId: ad.id,
          title: ad.headline.replace(/\n/g, ' '),
          brandName: ad.brandName,
          category: ad.styles[0] || ad.format,
          collectionId: collectionId ?? null,
        })
      } catch {
        // keep optimistic local state
      }
      const colName = collectionId ? collections.find((c) => c.id === collectionId)?.name : null
      notify(colName ? `Salvo na coleção "${colName}"!` : 'Criativo salvo em Inspiração!')
    }
    setCardCollectionMenuAdId(null)
    setModalCollectionMenuOpen(false)
  }

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newColName.trim()) return
    setCreatingCol(true)
    try {
      const created = await api.createInspirationCollection({ name: newColName.trim() })
      setCollections((prev) => [created, ...prev])
      notify(`Coleção "${created.name}" criada!`)
      setNewColName('')
      setCreateColModalOpen(false)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Não foi possível criar a coleção.')
    } finally {
      setCreatingCol(false)
    }
  }

  const handleDeleteCollection = async (col: InspirationCollectionSummary) => {
    try {
      await api.deleteInspirationCollection(col.id)
      setCollections((prev) => prev.filter((c) => c.id !== col.id))
      if (activeCollectionId === col.id) setActiveCollectionId(null)
      notify(`Coleção "${col.name}" removida.`)
    } catch {
      notify('Não foi possível remover a coleção.')
    }
  }

  const handleAddCompetitorBrand = async (e: React.FormEvent) => {
    e.preventDefault()
    const clean = newBrandName.trim()
    if (!clean) return
    const targetBrandKitId = selectedBrandKitId || brandKits[0]?.id
    if (!targetBrandKitId) {
      notify('Crie um Brand Kit primeiro para associar marcas concorrentes.')
      return
    }
    setAddingBrand(true)
    try {
      await api.followMarketCompetitor({
        brandKitId: targetBrandKitId,
        competitorName: clean,
        competitorDomain: newBrandDomain.trim() || undefined,
      })
      setNewBrandName('')
      setNewBrandDomain('')
      setAddBrandModalOpen(false)
      notify(`Agora você segue "${clean}"! Buscando criativos...`)
      await loadMarket({ brandId: selectedBrandKitId || undefined })
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Não foi possível seguir esta marca.')
    } finally {
      setAddingBrand(false)
    }
  }

  const handleUnfollowBrand = async (brand: MarketCompetitorBrand) => {
    setBrands((prev) => prev.filter((b) => b.id !== brand.id))
    setCreatives((prev) => prev.filter((c) => c.brandId !== brand.id))
    if (selectedBrandId === brand.id) setSelectedBrandId(null)
    try {
      await api.unfollowMarketCompetitor({
        brandKitId: brand.brandKitId,
        competitorId: brand.id,
        unfollow: true,
      })
      notify(`Deixou de seguir ${brand.name}.`)
    } catch {
      notify('Não foi possível atualizar a marca.')
      void loadMarket({ brandId: selectedBrandKitId || undefined })
    }
  }

  const handleCreateSimilarBrief = (ad: MarketCreativeItem) => {
    const prompt = `Quero criar uma campanha similar a esta referência de ${ad.brandName} (${ad.format} · ${ad.platform}) adaptada para o Brand Kit ${ad.brandKitName}.\n\nReferência de headline: "${ad.headline.replace(/\n/g, ' ')}"\nEstilo criativo: ${ad.styles.join(', ')}\nCTA de referência: ${ad.ctaLabel}\nCopy de inspiração:\n${ad.copy}`
    setSelectedAd(null)
    navigate(`/inbox?briefPrompt=${encodeURIComponent(prompt)}`)
  }

  const filteredAds = useMemo(() => {
    const q = brandSearch.trim().toLowerCase()
    const list = creatives.filter((ad) => {
      if (selectedBrandId && ad.brandId !== selectedBrandId) return false
      if (!selectedBrandId && activeTab === 'following' && ad.kind !== activeKind) return false
      if (activeTab === 'saved' && !Object.prototype.hasOwnProperty.call(savedMap, ad.id)) return false
      if (activeCollectionId && savedMap[ad.id] !== activeCollectionId) return false
      if (filterBrandIds.length > 0 && !filterBrandIds.includes(ad.brandId)) return false
      if (filterStyles.length > 0 && !ad.styles.some((s) => filterStyles.includes(s))) return false
      if (filterPlatform !== 'any' && ad.platform !== filterPlatform) return false
      if (filterFormats.length > 0 && !filterFormats.includes(ad.format)) return false
      if (filterStatus !== 'any' && ad.status !== filterStatus) return false
      if (!matchesRunningRange(ad.daysActive, filterRunning)) return false
      if (
        q &&
        !`${ad.brandName} ${ad.brandKitName} ${ad.headline} ${ad.copy} ${ad.styles.join(' ')}`
          .toLowerCase()
          .includes(q)
      ) {
        return false
      }
      return true
    })
    return [...list].sort((a, b) => (sortMode === 'longest' ? b.daysActive - a.daysActive : a.daysActive - b.daysActive))
  }, [
    creatives,
    selectedBrandId,
    activeTab,
    activeKind,
    savedMap,
    activeCollectionId,
    filterBrandIds,
    filterStyles,
    filterPlatform,
    filterFormats,
    filterStatus,
    filterRunning,
    brandSearch,
    sortMode,
  ])

  const adsTotalCount = useMemo(() => creatives.filter((c) => c.kind === 'ad').length, [creatives])
  const postsTotalCount = useMemo(() => creatives.filter((c) => c.kind === 'post').length, [creatives])

  const hasActiveFilters =
    filterBrandIds.length > 0 ||
    filterStyles.length > 0 ||
    filterPlatform !== 'any' ||
    filterFormats.length > 0 ||
    filterStatus !== 'any' ||
    filterRunning !== 'any'

  const clearAllFilters = () => {
    setFilterBrandIds([])
    setFilterStyles([])
    setFilterPlatform('any')
    setFilterFormats([])
    setFilterStatus('any')
    setFilterRunning('any')
  }

  const visibleBrandStripCount = sidebarOpen ? 5 : 7
  const displayedBrands = brandsExpanded ? followedBrands : followedBrands.slice(0, visibleBrandStripCount)
  const hiddenBrandsCount = Math.max(0, followedBrands.length - visibleBrandStripCount)

  return (
    <div className="ss-insp-layout">
      {/* Left Collapsible Sidebar (0px smooth slide, Superside-parity) */}
      <aside
        className={`ss-insp-sidebar${sidebarOpen ? '' : ' is-collapsed'}`}
        aria-label="Navegação de inspiração"
        aria-hidden={!sidebarOpen}
      >
        <div className="ss-insp-sidebar__inner">
          <div className="ss-insp-sidebar__head">
            <div className="ss-insp-sidebar__title">
              <button
                type="button"
                className="ss-bb-icon-plain"
                aria-label="Ocultar painel"
                onClick={() => toggleSidebar(false)}
              >
                <PanelLeft size={16} />
              </button>
              <h2>Inspiração</h2>
            </div>
            <button
              type="button"
              className="ss-bb-icon-plain"
              aria-label="Nova coleção"
              title="Nova coleção"
              onClick={() => setCreateColModalOpen(true)}
            >
              <Plus size={16} />
            </button>
          </div>

          {/* Brand Kit Scope Selector */}
          {brandKits.length > 0 && (
            <div className="ss-insp-nav-group">
              <span className="ss-insp-nav-label">Brand Kits</span>
              <nav className="ss-insp-collections">
                <button
                  type="button"
                  className={selectedBrandKitId === '' ? 'is-active' : ''}
                  onClick={() => {
                    setSelectedBrandKitId('')
                    setSelectedBrandId(null)
                  }}
                >
                  <LayoutGrid size={14} />
                  <span>Todos os Brand Kits</span>
                  <small>{brandKits.length}</small>
                </button>
                {brandKits.map((bk) => (
                  <button
                    key={bk.id}
                    type="button"
                    className={selectedBrandKitId === bk.id ? 'is-active' : ''}
                    onClick={() => {
                      setSelectedBrandKitId(bk.id)
                      setSelectedBrandId(null)
                    }}
                  >
                    <span className="ss-insp-bk-dot" style={{ background: bk.color || '#1d4b3c' }} />
                    <span>{bk.name}</span>
                  </button>
                ))}
              </nav>
            </div>
          )}

          {/* Following: Ads / Posts */}
          <div className="ss-insp-nav-group">
            <span className="ss-insp-nav-label">Seguindo</span>
            <nav className="ss-insp-collections">
              <button
                type="button"
                className={activeTab === 'following' && activeKind === 'ad' && !selectedBrandId ? 'is-active' : ''}
                onClick={() => {
                  setActiveTab('following')
                  setActiveKind('ad')
                  setSelectedBrandId(null)
                  setActiveCollectionId(null)
                }}
              >
                <Megaphone size={14} />
                <span>Anúncios</span>
                <small>{adsTotalCount}</small>
              </button>
              <button
                type="button"
                className={activeTab === 'following' && activeKind === 'post' && !selectedBrandId ? 'is-active' : ''}
                onClick={() => {
                  setActiveTab('following')
                  setActiveKind('post')
                  setSelectedBrandId(null)
                  setActiveCollectionId(null)
                }}
              >
                <ImageIcon size={14} />
                <span>Posts</span>
                <small>{postsTotalCount}</small>
              </button>
            </nav>
          </div>

          {/* Saved & Collections */}
          <div className="ss-insp-nav-group">
            <div className="ss-insp-nav-label-row">
              <span className="ss-insp-nav-label">Salvos</span>
              <button
                type="button"
                className="ss-insp-nav-plus"
                title="Criar coleção"
                onClick={() => setCreateColModalOpen(true)}
              >
                <Plus size={13} />
              </button>
            </div>
            <nav className="ss-insp-collections" aria-label="Coleções">
              <button
                type="button"
                className={!activeCollectionId && activeTab === 'saved' ? 'is-active' : ''}
                onClick={() => {
                  setActiveTab('saved')
                  setActiveCollectionId(null)
                  setSelectedBrandId(null)
                }}
              >
                <Bookmark size={14} />
                <span>Todos os salvos</span>
                <small>{Object.keys(savedMap).length}</small>
              </button>
              {collections.map((col) => {
                const count =
                  Object.values(savedMap).filter((cId) => cId === col.id).length || (col._count?.bookmarks ?? 0)
                return (
                  <div key={col.id} className={`ss-insp-col-row${activeCollectionId === col.id ? ' is-active' : ''}`}>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('saved')
                        setActiveCollectionId(col.id)
                        setSelectedBrandId(null)
                      }}
                    >
                      <FolderPlus size={14} />
                      <span>{col.name}</span>
                      <small>{count}</small>
                    </button>
                    <button
                      type="button"
                      className="ss-insp-col-del"
                      title="Excluir coleção"
                      onClick={() => void handleDeleteCollection(col)}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                )
              })}
            </nav>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="ss-insp-main">
        {/* Top Header */}
        <header className="ss-insp-topbar">
          <div className="ss-insp-topbar__left">
            {!sidebarOpen && (
              <button
                type="button"
                className="ss-bb-icon-plain"
                aria-label="Mostrar painel"
                onClick={() => toggleSidebar(true)}
              >
                <PanelLeft size={16} />
              </button>
            )}
            {selectedBrand ? (
              <nav className="ss-bb-breadcrumb">
                <button type="button" onClick={() => setSelectedBrandId(null)}>
                  <ArrowLeft size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                  Inspiração
                </button>
                <span>›</span>
                <strong>{selectedBrand.name}</strong>
              </nav>
            ) : (
              <div className="ss-insp-title-wrap">
                <h1>{activeBrandKit ? `Inspiração · ${activeBrandKit.name}` : 'Inspiração'}</h1>
                {liveConnector !== 'gemini_market' && (
                  <span className="ss-insp-live-badge">Meta Ad Library Live</span>
                )}
              </div>
            )}
          </div>

          <div className="ss-insp-topbar__right">
            <button
              type="button"
              className="ss-bb-outline-btn"
              disabled={refreshingMarket || loadingMarket}
              title="Pesquisar novamente concorrentes e criativos para seus Brand Kits"
              onClick={() => void loadMarket({ brandId: selectedBrandKitId || undefined, refresh: true })}
            >
              <RefreshCw size={13} className={refreshingMarket ? 'is-spinning' : ''} />
              {refreshingMarket ? 'Atualizando...' : 'Atualizar'}
            </button>

            <label className="ss-lib-search">
              <Search size={14} />
              <input
                value={brandSearch}
                onChange={(e) => setBrandSearch(e.target.value)}
                placeholder="Buscar marcas ou anúncios"
                aria-label="Buscar marcas ou anúncios"
              />
            </label>

            <button type="button" className="ss-bb-primary-btn" onClick={() => setCreateColModalOpen(true)}>
              <Plus size={15} /> Criar coleção
            </button>
          </div>
        </header>

        {/* Sub-header: Brand detail banner OR Tabs */}
        {selectedBrand ? (
          <div className="ss-insp-brand-banner">
            <BrandAvatar
              name={selectedBrand.name}
              logoUrl={selectedBrand.logoUrl}
              color={selectedBrand.color}
              initials={selectedBrand.initials}
              size="lg"
            />
            <div>
              <strong>{selectedBrand.name}</strong>
              <small>
                {selectedBrand.domain ? `${selectedBrand.domain} · ` : ''}
                {filteredAds.length} criativos encontrados · Concorrente de {selectedBrand.brandKitName}
              </small>
            </div>
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="ss-insp-follow-btn is-following"
                onClick={() => void handleUnfollowBrand(selectedBrand)}
              >
                <Check size={13} /> Seguindo
              </button>
              <a
                href={`https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=BR&q=${encodeURIComponent(selectedBrand.metaQuery)}`}
                target="_blank"
                rel="noreferrer"
                className="ss-bb-outline-btn"
                style={{ textDecoration: 'none' }}
              >
                Biblioteca Meta <ExternalLink size={13} />
              </a>
            </div>
          </div>
        ) : (
          <div className="ss-insp-tabs">
            <button
              type="button"
              className={activeTab === 'following' && activeKind === 'ad' ? 'is-active' : ''}
              onClick={() => {
                setActiveTab('following')
                setActiveKind('ad')
                setActiveCollectionId(null)
              }}
            >
              Anúncios
            </button>
            <button
              type="button"
              className={activeTab === 'following' && activeKind === 'post' ? 'is-active' : ''}
              onClick={() => {
                setActiveTab('following')
                setActiveKind('post')
                setActiveCollectionId(null)
              }}
            >
              Posts
            </button>
            <button
              type="button"
              className={activeTab === 'saved' ? 'is-active' : ''}
              onClick={() => setActiveTab('saved')}
            >
              Salvos ({Object.keys(savedMap).length})
            </button>
          </div>
        )}

        {/* Filter Pills + Sort Row */}
        <div className="ss-insp-filter-bar">
          <div className="ss-insp-filter-pills">
            {!selectedBrand && (
              <div className="ss-insp-popover-anchor">
                <button
                  type="button"
                  className={`ss-insp-filter-pill${filterBrandIds.length > 0 ? ' is-active' : ''}`}
                  onClick={() => setOpenFilter(openFilter === 'brands' ? null : 'brands')}
                >
                  Marcas {filterBrandIds.length > 0 ? `(${filterBrandIds.length})` : ''} <ChevronDown size={13} />
                </button>
                {openFilter === 'brands' && (
                  <div className="ss-insp-popover">
                    <div className="ss-lib-filter-search">
                      <Search size={13} />
                      <input
                        value={filterBrandSearch}
                        onChange={(e) => setFilterBrandSearch(e.target.value)}
                        placeholder="Buscar marcas"
                      />
                    </div>
                    <div className="ss-lib-popover__scroll">
                      {brands
                        .filter((b) => !filterBrandSearch.trim() || b.name.toLowerCase().includes(filterBrandSearch.trim().toLowerCase()))
                        .map((b) => {
                          const checked = filterBrandIds.includes(b.id)
                          return (
                            <button
                              key={b.id}
                              type="button"
                              className={checked ? 'is-selected' : ''}
                              onClick={() =>
                                setFilterBrandIds((curr) =>
                                  curr.includes(b.id) ? curr.filter((x) => x !== b.id) : [...curr, b.id],
                                )
                              }
                            >
                              <span className="ss-insp-check-box">{checked && <Check size={10} />}</span>
                              <span style={{ flex: 1 }}>{b.name}</span>
                              <small>{adCountsByBrand.get(b.id) || 0}</small>
                            </button>
                          )
                        })}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="ss-insp-popover-anchor">
              <button
                type="button"
                className={`ss-insp-filter-pill${filterStyles.length > 0 ? ' is-active' : ''}`}
                onClick={() => setOpenFilter(openFilter === 'styles' ? null : 'styles')}
              >
                Estilo criativo {filterStyles.length > 0 ? `(${filterStyles.length})` : ''} <ChevronDown size={13} />
              </button>
              {openFilter === 'styles' && (
                <div className="ss-insp-popover">
                  <div className="ss-lib-filter-search">
                    <Search size={13} />
                    <input
                      value={filterStyleSearch}
                      onChange={(e) => setFilterStyleSearch(e.target.value)}
                      placeholder="Buscar estilos"
                    />
                  </div>
                  <div className="ss-lib-popover__scroll">
                    {allStylesWithCounts
                      .filter(([style]) => !filterStyleSearch.trim() || style.toLowerCase().includes(filterStyleSearch.trim().toLowerCase()))
                      .map(([style, count]) => {
                        const checked = filterStyles.includes(style)
                        return (
                          <button
                            key={style}
                            type="button"
                            className={checked ? 'is-selected' : ''}
                            onClick={() =>
                              setFilterStyles((curr) =>
                                curr.includes(style) ? curr.filter((x) => x !== style) : [...curr, style],
                              )
                            }
                          >
                            <span className="ss-insp-check-box">{checked && <Check size={10} />}</span>
                            <span style={{ flex: 1 }}>{style}</span>
                            <small>{count}</small>
                          </button>
                        )
                      })}
                  </div>
                </div>
              )}
            </div>

            {!selectedBrand && (
              <div className="ss-insp-popover-anchor">
                <button
                  type="button"
                  className={`ss-insp-filter-pill${filterPlatform !== 'any' ? ' is-active' : ''}`}
                  onClick={() => setOpenFilter(openFilter === 'platform' ? null : 'platform')}
                >
                  {filterPlatform === 'any' ? 'Plataforma' : filterPlatform} <ChevronDown size={13} />
                </button>
                {openFilter === 'platform' && (
                  <div className="ss-insp-popover is-compact">
                    {(['any', 'Meta', 'Instagram', 'TikTok', 'LinkedIn'] as const).map((plat) => (
                      <button
                        key={plat}
                        type="button"
                        className={filterPlatform === plat ? 'is-selected' : ''}
                        onClick={() => {
                          setFilterPlatform(plat)
                          setOpenFilter(null)
                        }}
                      >
                        <span style={{ flex: 1 }}>{plat === 'any' ? 'Qualquer plataforma' : plat}</span>
                        {filterPlatform === plat && <Check size={13} />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="ss-insp-popover-anchor">
              <button
                type="button"
                className={`ss-insp-filter-pill${filterFormats.length > 0 ? ' is-active' : ''}`}
                onClick={() => setOpenFilter(openFilter === 'format' ? null : 'format')}
              >
                Formato {filterFormats.length > 0 ? `(${filterFormats.length})` : ''} <ChevronDown size={13} />
              </button>
              {openFilter === 'format' && (
                <div className="ss-insp-popover is-compact">
                  {(['Imagem', 'Vídeo', 'Carrossel'] as const).map((fmt) => {
                    const checked = filterFormats.includes(fmt)
                    return (
                      <button
                        key={fmt}
                        type="button"
                        className={checked ? 'is-selected' : ''}
                        onClick={() =>
                          setFilterFormats((curr) => (curr.includes(fmt) ? curr.filter((x) => x !== fmt) : [...curr, fmt]))
                        }
                      >
                        <span className="ss-insp-check-box">{checked && <Check size={10} />}</span>
                        <span style={{ flex: 1 }}>{fmt}</span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="ss-insp-popover-anchor">
              <button
                type="button"
                className={`ss-insp-filter-pill${filterStatus !== 'any' ? ' is-active' : ''}`}
                onClick={() => setOpenFilter(openFilter === 'status' ? null : 'status')}
              >
                {filterStatus === 'any' ? 'Status' : filterStatus} <ChevronDown size={13} />
              </button>
              {openFilter === 'status' && (
                <div className="ss-insp-popover is-compact">
                  {(['any', 'Ativo', 'Inativo'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      className={filterStatus === st ? 'is-selected' : ''}
                      onClick={() => {
                        setFilterStatus(st)
                        setOpenFilter(null)
                      }}
                    >
                      <span style={{ flex: 1 }}>{st === 'any' ? 'Qualquer status' : st}</span>
                      {filterStatus === st && <Check size={13} />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="ss-insp-popover-anchor">
              <button
                type="button"
                className={`ss-insp-filter-pill${filterRunning !== 'any' ? ' is-active' : ''}`}
                onClick={() => setOpenFilter(openFilter === 'running' ? null : 'running')}
              >
                Veiculação <ChevronDown size={13} />
              </button>
              {openFilter === 'running' && (
                <div className="ss-insp-popover is-compact">
                  {([
                    ['any', 'Qualquer período'],
                    ['under7', 'Menos de 7 dias'],
                    ['over7', 'Mais de 7 dias'],
                    ['over14', 'Mais de 14 dias'],
                    ['over30', 'Mais de 1 mês'],
                    ['over180', 'Mais de 6 meses'],
                    ['over365', 'Mais de 12 meses'],
                  ] as const).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      className={filterRunning === key ? 'is-selected' : ''}
                      onClick={() => {
                        setFilterRunning(key)
                        setOpenFilter(null)
                      }}
                    >
                      <span style={{ flex: 1 }}>{label}</span>
                      {filterRunning === key && <Check size={13} />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {hasActiveFilters && (
              <button type="button" className="ss-insp-clear-filters" onClick={clearAllFilters}>
                Limpar filtros
              </button>
            )}
          </div>

          <div className="ss-insp-popover-anchor">
            <button
              type="button"
              className="ss-insp-sort-btn"
              onClick={() => setOpenFilter(openFilter === 'sort' ? null : 'sort')}
            >
              <ArrowUpDown size={13} />
              <span>Ordenar: <strong>{sortMode === 'newest' ? 'Mais recentes' : 'Mais tempo no ar'}</strong></span>
            </button>
            {openFilter === 'sort' && (
              <div className="ss-insp-popover is-compact is-right">
                <button
                  type="button"
                  className={sortMode === 'newest' ? 'is-selected' : ''}
                  onClick={() => {
                    setSortMode('newest')
                    setOpenFilter(null)
                  }}
                >
                  <span style={{ flex: 1 }}>Mais recentes</span>
                  {sortMode === 'newest' && <Check size={13} />}
                </button>
                <button
                  type="button"
                  className={sortMode === 'longest' ? 'is-selected' : ''}
                  onClick={() => {
                    setSortMode('longest')
                    setOpenFilter(null)
                  }}
                >
                  <span style={{ flex: 1 }}>Mais tempo no ar</span>
                  {sortMode === 'longest' && <Check size={13} />}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Loading State while Brand Brain discovers real competitors */}
        {loadingMarket ? (
          <div className="ss-insp-loading">
            <div className="ss-insp-loading__head">
              <Sparkles size={16} />
              <span>Mapeando concorrentes reais e referências do seu Brand Kit...</span>
            </div>
            <div className={`ss-insp-masonry${sidebarOpen ? '' : ' is-wide'}`}>
              {Array.from({ length: 10 }).map((_, idx) => (
                <div
                  key={idx}
                  className={`ss-insp-skeleton-card is-${idx % 3 === 0 ? 'tall' : idx % 2 === 0 ? 'portrait' : 'square'}`}
                />
              ))}
            </div>
          </div>
        ) : (
          <>
            {/* Following Brands Strip */}
            {!selectedBrand && activeTab === 'following' && (
              <section className="ss-insp-brands-section" aria-label="Marcas seguidas">
                <div className="ss-insp-brands-head">
                  <h2>
                    {followedBrands.length} {followedBrands.length === 1 ? 'marca seguida' : 'marcas seguidas'}
                  </h2>
                  <button type="button" className="ss-insp-add-brand-btn" onClick={() => setAddBrandModalOpen(true)}>
                    <UserPlus size={13} /> Seguir concorrente
                  </button>
                </div>
                {followedBrands.length > 0 && (
                  <div className={`ss-insp-brands-grid${sidebarOpen ? '' : ' is-wide'}`}>
                    {displayedBrands.map((brand) => (
                      <div key={brand.id} className="ss-insp-brand-chip">
                        <button
                          type="button"
                          className="ss-insp-brand-chip__main"
                          onClick={() => setSelectedBrandId(brand.id)}
                        >
                          <BrandAvatar
                            name={brand.name}
                            logoUrl={brand.logoUrl}
                            color={brand.color}
                            initials={brand.initials}
                          />
                          <div>
                            <strong>{brand.name}</strong>
                            <small>
                              {brand.instagramHandle || brand.domain || `${adCountsByBrand.get(brand.id) || brand.adsCount} anúncios`}
                            </small>
                          </div>
                        </button>
                        <button
                          type="button"
                          className="ss-insp-unfollow-btn"
                          title={`Deixar de seguir ${brand.name}`}
                          aria-label={`Deixar de seguir ${brand.name}`}
                          onClick={() => void handleUnfollowBrand(brand)}
                        >
                          <UserCheck size={14} />
                        </button>
                      </div>
                    ))}

                    {hiddenBrandsCount > 0 && (
                      <button
                        type="button"
                        className="ss-insp-more-brands-pill"
                        onClick={() => setBrandsExpanded((e) => !e)}
                      >
                        {brandsExpanded ? 'Mostrar menos' : `+${hiddenBrandsCount} mais`}
                      </button>
                    )}
                  </div>
                )}
              </section>
            )}

            {/* Section Heading for Saved */}
            {activeTab === 'saved' && !selectedBrand && (
              <h2 className="ss-insp-section-h2">
                {activeCollectionId
                  ? collections.find((c) => c.id === activeCollectionId)?.name || 'Coleção'
                  : 'Todos os criativos salvos'}
              </h2>
            )}

            {/* Empty State OR Masonry Grid */}
            {filteredAds.length === 0 ? (
              <div className="ss-lib-folder-empty">
                <div className="ss-lib-folder-empty__icon">
                  <Bookmark size={20} strokeWidth={1.6} />
                </div>
                <strong>
                  {brandKits.length === 0
                    ? 'Cadastre um Brand Kit para descobrir inspirações do seu mercado'
                    : activeTab === 'saved'
                      ? 'Salve seus primeiros anúncios para vê-los aqui'
                      : 'Nenhum criativo encontrado para estes filtros'}
                </strong>
                <p>
                  {brandKits.length === 0
                    ? 'O motor de Inspiração da Allyo analisa cada Brand Kit e monitora automaticamente os principais concorrentes do seu nicho.'
                    : activeTab === 'saved'
                      ? 'Todos os anúncios e posts que você salvar, em qualquer coleção, ficam reunidos aqui.'
                      : 'Tente limpar alguns filtros, alternar entre Anúncios e Posts ou seguir um novo concorrente.'}
                </p>
                {brandKits.length === 0 ? (
                  <button type="button" className="ss-bb-primary-btn" onClick={() => navigate('/brand-brain')}>
                    Ir para Brand Brain
                  </button>
                ) : activeTab === 'saved' ? (
                  <button
                    type="button"
                    className="ss-bb-outline-btn"
                    onClick={() => {
                      setActiveTab('following')
                      setActiveCollectionId(null)
                    }}
                  >
                    Explorar inspirações
                  </button>
                ) : hasActiveFilters ? (
                  <button type="button" className="ss-bb-outline-btn" onClick={clearAllFilters}>
                    Limpar filtros
                  </button>
                ) : null}
              </div>
            ) : (
              <>
                <section className={`ss-insp-masonry${sidebarOpen ? '' : ' is-wide'}`} aria-label="Criativos">
                  {filteredAds.slice(0, visibleLimit).map((ad) => {
                    const brand = brands.find((b) => b.id === ad.brandId)
                    const saved = isAdSaved(ad.id)
                    const colMenuOpen = cardCollectionMenuAdId === ad.id
                    const hasRealImage = Boolean(ad.mediaUrl && !failedMediaIds[ad.id])

                    return (
                      <article key={ad.id} className="ss-insp-ad-card">
                        <div
                          className={`ss-insp-ad-media is-${ad.aspect}${hasRealImage ? ' has-photo' : ''}`}
                          style={{
                            background: `linear-gradient(155deg, ${ad.palette[0]} 0%, ${ad.palette[1]} 65%, ${ad.palette[2]} 100%)`,
                          }}
                          onClick={() => { setSelectedAd(ad); setCarouselIdx(0) }}
                          role="button"
                          tabIndex={0}
                        >
                          {hasRealImage && ad.mediaUrl && (
                            <img
                              src={ad.mediaUrl}
                              alt={ad.headline}
                              className="ss-insp-ad-photo"
                              loading="lazy"
                              onError={() =>
                                setFailedMediaIds((prev) => ({ ...prev, [ad.id]: true }))
                              }
                            />
                          )}

                          {!(hasRealImage && ad.sourceEngine !== 'gemini_market') && (
                            <div className={`ss-insp-ad-visual${hasRealImage ? ' is-overlay' : ''}`}>
                              <span className="ss-insp-ad-eyebrow">{ad.eyebrow}</span>
                              <strong className="ss-insp-ad-headline">{ad.headline}</strong>
                              <span className="ss-insp-ad-cta-preview">{ad.ctaLabel}</span>
                            </div>
                          )}

                          {/* Non-overlapping format badge (top-right, hidden on hover bar overlap) */}
                          {ad.format === 'Vídeo' && (
                            <span className="ss-insp-format-pill" aria-hidden="true">
                              <Play size={11} fill="currentColor" /> Vídeo
                            </span>
                          )}

                          {ad.format === 'Carrossel' && ad.slidesCount && (
                            <span className="ss-insp-format-pill">
                              <Layers size={11} /> {ad.slidesCount}
                            </span>
                          )}

                          {/* Hover Overlay Actions */}
                          <div className="ss-insp-ad-hover-bar" onClick={(e) => e.stopPropagation()}>
                            <div className="ss-insp-popover-anchor">
                              <button
                                type="button"
                                className="ss-insp-hover-pill"
                                onClick={() => setCardCollectionMenuAdId(colMenuOpen ? null : ad.id)}
                              >
                                Coleção <ChevronDown size={11} />
                              </button>
                              {colMenuOpen && (
                                <div className="ss-insp-popover is-compact">
                                  {collections.length === 0 ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setCardCollectionMenuAdId(null)
                                        setCreateColModalOpen(true)
                                      }}
                                    >
                                      <Plus size={13} /> Criar coleção
                                    </button>
                                  ) : (
                                    collections.map((col) => (
                                      <button
                                        key={col.id}
                                        type="button"
                                        onClick={() => void toggleSaveAd(ad, col.id)}
                                      >
                                        <FolderPlus size={13} /> {col.name}
                                      </button>
                                    ))
                                  )}
                                </div>
                              )}
                            </div>
                            <button
                              type="button"
                              className={`ss-insp-hover-pill${saved ? ' is-saved' : ''}`}
                              onClick={() => void toggleSaveAd(ad)}
                            >
                              {saved ? 'Salvo' : 'Salvar'}
                            </button>
                          </div>
                        </div>

                        {/* Minimal 1-line Footer */}
                        <footer className="ss-insp-ad-foot">
                          <button
                            type="button"
                            className="ss-insp-ad-brand"
                            onClick={() => setSelectedBrandId(ad.brandId)}
                          >
                            <BrandAvatar
                              name={ad.brandName}
                              logoUrl={ad.brandLogoUrl || brand?.logoUrl}
                              color={brand?.color || ad.palette[1] || '#1d4b3c'}
                              initials={brand?.initials || ad.brandName.slice(0, 2).toUpperCase()}
                              size="sm"
                            />
                            <span>{ad.brandName}</span>
                          </button>
                          <span className="ss-insp-ad-age">
                            <i className={ad.status === 'Ativo' ? 'is-active' : 'is-inactive'} />
                            {formatDurationCompact(ad.daysActive)}
                          </span>
                        </footer>
                      </article>
                    )
                  })}
                </section>

                {filteredAds.length > visibleLimit && (
                  <div className="ss-insp-load-more">
                    <button
                      type="button"
                      className="ss-bb-outline-btn"
                      onClick={() => setVisibleLimit((n) => n + 18)}
                    >
                      Carregar mais criativos
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </main>

      {/* Ad Detail Split Modal (1:1 Superside ~920px) */}
      {selectedAd && (
        <div className="ss-lib-modal-backdrop" onClick={() => setSelectedAd(null)}>
          <div
            className="ss-insp-detail-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label={selectedAd.brandName}
          >
            <header className="ss-insp-detail-modal__head">
              <button
                type="button"
                className="ss-insp-ad-brand"
                onClick={() => {
                  setSelectedBrandId(selectedAd.brandId)
                  setSelectedAd(null)
                }}
              >
                <BrandAvatar
                  name={selectedAd.brandName}
                  logoUrl={selectedAd.brandLogoUrl || brands.find((b) => b.id === selectedAd.brandId)?.logoUrl}
                  color={brands.find((b) => b.id === selectedAd.brandId)?.color || selectedAd.palette[1] || '#1d4b3c'}
                  initials={
                    brands.find((b) => b.id === selectedAd.brandId)?.initials ||
                    selectedAd.brandName.slice(0, 2).toUpperCase()
                  }
                />
                <strong>{selectedAd.brandName}</strong>
                <span className="ss-insp-detail-bk-pill">Ref. {selectedAd.brandKitName}</span>
              </button>
              <button
                type="button"
                className="ss-bb-icon-plain"
                aria-label="Fechar"
                onClick={() => setSelectedAd(null)}
              >
                <X size={18} />
              </button>
            </header>

            <div className="ss-insp-detail-modal__body">
              {/* Left Column: Media Preview + Bottom Bar */}
              <div className="ss-insp-detail-left">
                <div className="ss-insp-detail-stage">
                  {selectedAd.videoUrl ? (
                    <video
                      src={selectedAd.videoUrl}
                      poster={selectedAd.mediaUrl || undefined}
                      controls
                      autoPlay
                      playsInline
                      className="ss-insp-detail-video"
                    />
                  ) : selectedAd.carouselImages && selectedAd.carouselImages.length > 1 ? (
                    <div className="ss-insp-detail-carousel">
                      <img
                        src={selectedAd.carouselImages[carouselIdx % selectedAd.carouselImages.length]}
                        alt={selectedAd.headline}
                        className="ss-insp-detail-carousel__img"
                      />
                      <div className="ss-insp-detail-carousel__nav">
                        <button
                          type="button"
                          onClick={() =>
                            setCarouselIdx((i) => (i - 1 + selectedAd.carouselImages!.length) % selectedAd.carouselImages!.length)
                          }
                        >
                          ‹
                        </button>
                        <span>
                          {(carouselIdx % selectedAd.carouselImages.length) + 1} / {selectedAd.carouselImages.length}
                        </span>
                        <button
                          type="button"
                          onClick={() => setCarouselIdx((i) => (i + 1) % selectedAd.carouselImages!.length)}
                        >
                          ›
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      className={`ss-insp-detail-creative is-${selectedAd.aspect}${
                        selectedAd.mediaUrl && !failedMediaIds[selectedAd.id] ? ' has-photo' : ''
                      }`}
                      style={{
                        background: `linear-gradient(155deg, ${selectedAd.palette[0]} 0%, ${selectedAd.palette[1]} 65%, ${selectedAd.palette[2]} 100%)`,
                      }}
                    >
                      {selectedAd.mediaUrl && !failedMediaIds[selectedAd.id] && (
                        <img
                          src={selectedAd.mediaUrl}
                          alt={selectedAd.headline}
                          className="ss-insp-ad-photo"
                          onError={() =>
                            setFailedMediaIds((prev) => ({ ...prev, [selectedAd.id]: true }))
                          }
                        />
                      )}
                      {!(selectedAd.mediaUrl && !failedMediaIds[selectedAd.id] && selectedAd.sourceEngine !== 'gemini_market') && (
                        <div
                          className={`ss-insp-ad-visual${
                            selectedAd.mediaUrl && !failedMediaIds[selectedAd.id] ? ' is-overlay' : ''
                          }`}
                        >
                          <span className="ss-insp-ad-eyebrow">{selectedAd.eyebrow}</span>
                          <strong className="ss-insp-ad-headline">{selectedAd.headline}</strong>
                          <span className="ss-insp-ad-cta-preview">{selectedAd.ctaLabel}</span>
                        </div>
                      )}
                      {selectedAd.format === 'Vídeo' && (
                        <span className="ss-insp-format-pill">
                          <Play size={11} fill="currentColor" /> Vídeo
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div className="ss-insp-detail-left-bar">
                  <button
                    type="button"
                    className="ss-bb-icon-plain"
                    title="Copiar referência"
                    onClick={() => {
                      void navigator.clipboard?.writeText(
                        `${selectedAd.brandName} — ${selectedAd.headline}\n\n${selectedAd.copy}`,
                      )
                      notify('Referência copiada!')
                    }}
                  >
                    <Download size={16} />
                  </button>
                  <a
                    href={selectedAd.metaAdUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="ss-bb-icon-plain"
                    title={selectedAd.kind === 'post' ? 'Abrir no Instagram' : 'Abrir na Biblioteca de Anúncios da Meta'}
                  >
                    <ExternalLink size={16} />
                  </a>
                </div>
              </div>

              {/* Right Column: Status, Actions, Metadata, Styles, Copy */}
              <div className="ss-insp-detail-right">
                <h2 className="ss-insp-detail-status">
                  <i className={selectedAd.status === 'Ativo' ? 'is-active' : 'is-inactive'} />
                  {formatDurationLong(selectedAd.daysActive, selectedAd.status, selectedAd.kind)}
                </h2>

                <button
                  type="button"
                  className="ss-bb-primary-btn ss-insp-brief-cta"
                  onClick={() => handleCreateSimilarBrief(selectedAd)}
                >
                  <Sparkles size={14} /> Criar briefing similar
                </button>

                <div className="ss-insp-detail-actions">
                  <button
                    type="button"
                    className={`ss-insp-action-pill${isAdSaved(selectedAd.id) ? ' is-saved' : ''}`}
                    onClick={() => void toggleSaveAd(selectedAd)}
                  >
                    <Bookmark size={14} /> {isAdSaved(selectedAd.id) ? 'Salvo' : 'Salvar'}
                  </button>

                  <div className="ss-insp-popover-anchor" style={{ width: '100%' }}>
                    <button
                      type="button"
                      className="ss-insp-action-pill"
                      onClick={() => setModalCollectionMenuOpen((o) => !o)}
                    >
                      <FolderPlus size={14} /> Adicionar à coleção
                    </button>
                    {modalCollectionMenuOpen && (
                      <div className="ss-insp-popover is-compact" style={{ width: '100%' }}>
                        {collections.length === 0 ? (
                          <button
                            type="button"
                            onClick={() => {
                              setModalCollectionMenuOpen(false)
                              setCreateColModalOpen(true)
                            }}
                          >
                            <Plus size={13} /> Criar primeira coleção
                          </button>
                        ) : (
                          collections.map((col) => (
                            <button key={col.id} type="button" onClick={() => void toggleSaveAd(selectedAd, col.id)}>
                              <FolderPlus size={13} /> {col.name}
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <hr className="ss-insp-divider" />

                <div className="ss-insp-meta-grid">
                  <div>
                    <small>Status</small>
                    <strong>{selectedAd.status}</strong>
                  </div>
                  <div>
                    <small>Veiculação</small>
                    <strong>{selectedAd.startedAtLabel}</strong>
                  </div>
                  <div>
                    <small>Formato</small>
                    <strong>{selectedAd.format}</strong>
                  </div>
                  <div>
                    <small>Plataformas</small>
                    <strong>{selectedAd.platformsList.join(', ')}</strong>
                  </div>
                </div>

                <hr className="ss-insp-divider" />

                <div className="ss-insp-detail-block">
                  <h3>Estilo criativo</h3>
                  <div className="ss-insp-style-tags">
                    {selectedAd.styles.map((style) => (
                      <button
                        key={style}
                        type="button"
                        onClick={() => {
                          setFilterStyles([style])
                          setSelectedAd(null)
                        }}
                      >
                        {style}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="ss-insp-detail-block">
                  <div className="ss-insp-copy-head">
                    <h3>Copy</h3>
                    <button
                      type="button"
                      className="ss-bb-icon-plain"
                      title="Copiar texto"
                      onClick={() => {
                        void navigator.clipboard?.writeText(selectedAd.copy)
                        notify('Texto copiado!')
                      }}
                    >
                      <Copy size={14} />
                    </button>
                  </div>
                  <p className="ss-insp-copy-text">{selectedAd.copy}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Collection Modal */}
      {createColModalOpen && (
        <div className="ss-lib-modal-backdrop" onClick={() => setCreateColModalOpen(false)}>
          <form
            className="ss-lib-modal"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleCreateCollection(e)}
          >
            <header>
              <strong>Nova coleção</strong>
              <button type="button" aria-label="Fechar" onClick={() => setCreateColModalOpen(false)}>
                <X size={16} />
              </button>
            </header>
            <label>
              <span>Nome da coleção</span>
              <input
                autoFocus
                required
                value={newColName}
                onChange={(e) => setNewColName(e.target.value)}
                placeholder="Ex.: Referências Motion Q1, Hooks Meta Ads..."
              />
            </label>
            <footer>
              <button type="button" className="ss-lib-upload-btn" onClick={() => setCreateColModalOpen(false)}>
                Cancelar
              </button>
              <button type="submit" className="ss-bb-primary-btn" disabled={creatingCol || !newColName.trim()}>
                {creatingCol ? 'Criando...' : 'Criar coleção'}
              </button>
            </footer>
          </form>
        </div>
      )}

      {/* Add Competitor Brand Modal */}
      {addBrandModalOpen && (
        <div className="ss-lib-modal-backdrop" onClick={() => setAddBrandModalOpen(false)}>
          <form
            className="ss-lib-modal"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleAddCompetitorBrand(e)}
          >
            <header>
              <strong>Seguir marca concorrente</strong>
              <button type="button" aria-label="Fechar" onClick={() => setAddBrandModalOpen(false)}>
                <X size={16} />
              </button>
            </header>
            <label>
              <span>Nome da marca</span>
              <input
                autoFocus
                required
                value={newBrandName}
                onChange={(e) => setNewBrandName(e.target.value)}
                placeholder="Ex.: Sympla, Consolide Sua Marca, ADT..."
              />
            </label>
            <label>
              <span>Site da marca (opcional)</span>
              <input
                value={newBrandDomain}
                onChange={(e) => setNewBrandDomain(e.target.value)}
                placeholder="Ex.: sympla.com.br"
              />
            </label>
            <footer>
              <button type="button" className="ss-lib-upload-btn" onClick={() => setAddBrandModalOpen(false)}>
                Cancelar
              </button>
              <button type="submit" className="ss-bb-primary-btn" disabled={addingBrand || !newBrandName.trim()}>
                {addingBrand ? 'Seguindo...' : 'Seguir marca'}
              </button>
            </footer>
          </form>
        </div>
      )}
    </div>
  )
}

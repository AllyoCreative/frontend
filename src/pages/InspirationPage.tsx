import { useEffect, useMemo, useState } from 'react'
import {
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
  PanelLeft,
  Play,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react'
import { useApp } from '../AppContext'
import { api, type InspirationCollectionSummary } from '../services/api'

type InspTab = 'following' | 'saved'
type AdPlatform = 'Meta' | 'TikTok' | 'LinkedIn'
type AdFormat = 'Imagem' | 'Vídeo' | 'Carrossel'
type AdStatus = 'Ativo' | 'Inativo'
type RunningRange = 'any' | 'under7' | 'over7' | 'over14' | 'over30' | 'over180' | 'over365'
type SortMode = 'newest' | 'longest'

interface FollowedBrand {
  id: string
  name: string
  handle?: string
  color: string
  initials: string
  metaQuery: string
}

interface MarketAdItem {
  id: string
  brandId: string
  brandName: string
  platform: AdPlatform
  platformsList: string[]
  format: AdFormat
  slidesCount?: number
  status: AdStatus
  daysActive: number
  startedAtLabel: string
  styles: string[]
  aspect: 'portrait' | 'tall' | 'square'
  palette: [string, string, string]
  headline: string
  eyebrow: string
  copy: string
  ctaLabel: string
}

const DEFAULT_BRANDS: FollowedBrand[] = [
  { id: 'brand-123marcas', name: '123 Marcas', handle: '65 anúncios', color: '#1b365d', initials: '12', metaQuery: '123 Marcas' },
  { id: 'brand-consolide', name: 'Consolide Sua Marca', handle: '@consolidesuamarca', color: '#0f766e', initials: 'CS', metaQuery: 'Consolide Sua Marca' },
  { id: 'brand-contabilizei', name: 'Contabilizei', handle: '42 anúncios', color: '#1e40af', initials: 'CT', metaQuery: 'Contabilizei' },
  { id: 'brand-nuvemshop', name: 'Nuvemshop', handle: '38 anúncios', color: '#2563eb', initials: 'NS', metaQuery: 'Nuvemshop' },
  { id: 'brand-rdstation', name: 'RD Station', handle: '29 anúncios', color: '#0369a1', initials: 'RD', metaQuery: 'RD Station' },
  { id: 'brand-omnilink', name: 'Omie ERP', handle: '24 anúncios', color: '#0e7490', initials: 'OM', metaQuery: 'Omie' },
  { id: 'brand-caju', name: 'Caju Benefícios', handle: '19 anúncios', color: '#dc2626', initials: 'CJ', metaQuery: 'Caju Beneficios' },
  { id: 'brand-stone', name: 'Stone', handle: '51 anúncios', color: '#15803d', initials: 'ST', metaQuery: 'Stone' },
]

const MARKET_ADS_SEED: MarketAdItem[] = [
  {
    id: 'meta-ad-101',
    brandId: 'brand-123marcas',
    brandName: '123 Marcas',
    platform: 'Meta',
    platformsList: ['Facebook', 'Instagram'],
    format: 'Imagem',
    status: 'Ativo',
    daysActive: 1,
    startedAtLabel: 'Desde 17 de dez. de 2026',
    styles: ['Minimalista', 'Tipografia gráfica'],
    aspect: 'portrait',
    palette: ['#1226aa', '#1a38e8', '#8ad0ff'],
    eyebrow: 'REGISTRO NO INPI',
    headline: 'Você construiu o nome.\nJá garantiu que é seu?',
    copy: 'Abrir CNPJ não protege o nome da sua empresa. Sem o registro oficial no INPI, qualquer concorrente pode registrar primeiro e exigir que você troque fachada, embalagem e domínio.\n\nFaça uma consulta gratuita de disponibilidade em menos de 2 minutos.',
    ctaLabel: 'Consultar disponibilidade',
  },
  {
    id: 'meta-ad-102',
    brandId: 'brand-consolide',
    brandName: 'Consolide Sua Marca',
    platform: 'Meta',
    platformsList: ['Instagram', 'Facebook'],
    format: 'Vídeo',
    status: 'Ativo',
    daysActive: 32,
    startedAtLabel: 'Desde 16 de nov. de 2026',
    styles: ['Talking head', 'Legendas', 'Educacional'],
    aspect: 'tall',
    palette: ['#0f2e28', '#155447', '#b5f0c8'],
    eyebrow: 'REELS · 0:28',
    headline: '3 sinais de que sua marca está em risco hoje.',
    copy: '1. Você ainda só tem o CNPJ.\n2. Nunca pesquisou sua classe no INPI.\n3. Já investe em anúncios com um nome que pode estar registrado por outra empresa.\n\nToque abaixo e fale com um especialista.',
    ctaLabel: 'Falar com especialista',
  },
  {
    id: 'meta-ad-103',
    brandId: 'brand-contabilizei',
    brandName: 'Contabilizei',
    platform: 'Meta',
    platformsList: ['Facebook', 'Instagram'],
    format: 'Carrossel',
    slidesCount: 6,
    status: 'Ativo',
    daysActive: 48,
    startedAtLabel: 'Desde 31 de out. de 2026',
    styles: ['Clean', 'Corporativo', 'Design flat'],
    aspect: 'square',
    palette: ['#0b1c3d', '#1d4ed8', '#93c5fd'],
    eyebrow: 'CARROSSEL · 6 LÂMINAS',
    headline: 'Quanto você deixa na mesa pagando imposto errado?',
    copy: 'Empresas de serviço podem reduzir legalmente a carga tributária com o Fator R e planejamento mensal. Deslize e veja o passo a passo simplificado.',
    ctaLabel: 'Simular economia',
  },
  {
    id: 'meta-ad-104',
    brandId: 'brand-stone',
    brandName: 'Stone',
    platform: 'Meta',
    platformsList: ['Instagram', 'Facebook'],
    format: 'Vídeo',
    status: 'Ativo',
    daysActive: 94,
    startedAtLabel: 'Desde 15 de set. de 2026',
    styles: ['UGC', 'Iluminação natural', 'Direto para câmera'],
    aspect: 'tall',
    palette: ['#064e3b', '#059669', '#a7f3d0'],
    eyebrow: 'HISTÓRIA REAL · 0:34',
    headline: 'Atendimento humano em 5 segundos no balcão.',
    copy: 'Quando a maquininha trava no sábado à noite, você não quer robô. Quer alguém resolvendo na hora. Conheça o atendimento que fez milhares de empreendedores migrarem.',
    ctaLabel: 'Conhecer planos',
  },
  {
    id: 'meta-ad-105',
    brandId: 'brand-nuvemshop',
    brandName: 'Nuvemshop',
    platform: 'TikTok',
    platformsList: ['TikTok'],
    format: 'Vídeo',
    status: 'Ativo',
    daysActive: 12,
    startedAtLabel: 'Desde 06 de dez. de 2026',
    styles: ['Selfie video', 'Casual', 'Captura de tela'],
    aspect: 'tall',
    palette: ['#1e1b4b', '#3730a3', '#a5b4fc'],
    eyebrow: 'TIKTOK ADS · 0:22',
    headline: 'Como montei minha loja online do zero em 1 tarde.',
    copy: 'Sem precisar de programador e já integrado com frete e Pix. Comece grátis e coloque seu catálogo no ar hoje mesmo.',
    ctaLabel: 'Criar loja grátis',
  },
  {
    id: 'meta-ad-106',
    brandId: 'brand-rdstation',
    brandName: 'RD Station',
    platform: 'LinkedIn',
    platformsList: ['LinkedIn'],
    format: 'Carrossel',
    slidesCount: 5,
    status: 'Ativo',
    daysActive: 21,
    startedAtLabel: 'Desde 27 de nov. de 2026',
    styles: ['Corporativo', 'Educacional', 'Tipografia gráfica'],
    aspect: 'square',
    palette: ['#0c2d48', '#0284c7', '#bae6fd'],
    eyebrow: 'BENCHMARK B2B 2026',
    headline: 'Os 5 funis que mais convertem leads qualificados.',
    copy: 'Analisamos mais de 14.000 operações B2B no Brasil para mostrar exatamente onde estão os gargalos de conversão entre marketing e vendas.',
    ctaLabel: 'Baixar relatório',
  },
  {
    id: 'meta-ad-107',
    brandId: 'brand-caju',
    brandName: 'Caju Benefícios',
    platform: 'Meta',
    platformsList: ['Instagram', 'Facebook'],
    format: 'Imagem',
    status: 'Ativo',
    daysActive: 186,
    startedAtLabel: 'Desde 15 de jun. de 2026',
    styles: ['Minimalista', 'Clean', 'Tipografia gráfica'],
    aspect: 'portrait',
    palette: ['#7f1d1d', '#dc2626', '#fecaca'],
    eyebrow: 'RH SEM BUROCRACIA',
    headline: 'Um cartão só para VR, VA, mobilidade e cultura.',
    copy: 'Chega de gerenciar 5 fornecedores diferentes todo mês. Dê liberdade para o seu time e ganhe horas no fechamento do RH.',
    ctaLabel: 'Pedir demonstração',
  },
  {
    id: 'meta-ad-108',
    brandId: 'brand-omnilink',
    brandName: 'Omie ERP',
    platform: 'LinkedIn',
    platformsList: ['LinkedIn'],
    format: 'Imagem',
    status: 'Ativo',
    daysActive: 64,
    startedAtLabel: 'Desde 15 de out. de 2026',
    styles: ['Corporativo', 'Captura de tela'],
    aspect: 'square',
    palette: ['#083344', '#0891b2', '#a5f3fc'],
    eyebrow: 'GESTÃO FINANCEIRA',
    headline: 'Fluxo de caixa em tempo real sem planilhas quebradas.',
    copy: 'Integre notas fiscais, boletos, conciliação bancária e DRE em um só painel. Feito para PMEs em crescimento acelerado.',
    ctaLabel: 'Testar gratuitamente',
  },
  {
    id: 'meta-ad-109',
    brandId: 'brand-123marcas',
    brandName: '123 Marcas',
    platform: 'Meta',
    platformsList: ['Facebook', 'Instagram'],
    format: 'Carrossel',
    slidesCount: 4,
    status: 'Ativo',
    daysActive: 412,
    startedAtLabel: 'Desde 01 de nov. de 2025',
    styles: ['Minimalista', 'Educacional', 'Design flat'],
    aspect: 'portrait',
    palette: ['#0f172a', '#1d4ed8', '#60a5fa'],
    eyebrow: '4 ETAPAS SIMPLES',
    headline: 'Do pedido ao certificado do INPI sem juridiquês.',
    copy: 'Acompanhamento completo em todas as etapas do processo, com linguagem clara e transparência total de prazos e taxas.',
    ctaLabel: 'Analisar minha marca',
  },
  {
    id: 'meta-ad-110',
    brandId: 'brand-stone',
    brandName: 'Stone',
    platform: 'Meta',
    platformsList: ['Instagram', 'Facebook'],
    format: 'Imagem',
    status: 'Inativo',
    daysActive: 14,
    startedAtLabel: 'Desde 10 de nov. de 2026',
    styles: ['Minimalista', 'Clean'],
    aspect: 'portrait',
    palette: ['#14532d', '#16a34a', '#bbf7d0'],
    eyebrow: 'CONTA PJ COMPLETA',
    headline: 'Pix gratuito, boletos e cartão sem anuidade.',
    copy: 'Centralize as vendas da maquininha e o pagamento de fornecedores no mesmo aplicativo, com rendimento automático.',
    ctaLabel: 'Abrir conta PJ',
  },
  {
    id: 'meta-ad-111',
    brandId: 'brand-nuvemshop',
    brandName: 'Nuvemshop',
    platform: 'Meta',
    platformsList: ['Instagram', 'Facebook'],
    format: 'Carrossel',
    slidesCount: 6,
    status: 'Ativo',
    daysActive: 8,
    startedAtLabel: 'Desde 10 de dez. de 2026',
    styles: ['Clean', 'Design flat', 'Tipografia gráfica'],
    aspect: 'portrait',
    palette: ['#172554', '#2563eb', '#93c5fd'],
    eyebrow: 'CHECKLIST E-COMMERCE',
    headline: '6 ajustes na página de produto que elevam a conversão.',
    copy: 'Da ordem das fotos ao selo de frete transparente: aplique esse checklist ainda hoje e reduza o abandono de carrinho.',
    ctaLabel: 'Ver checklist',
  },
  {
    id: 'meta-ad-112',
    brandId: 'brand-consolide',
    brandName: 'Consolide Sua Marca',
    platform: 'Meta',
    platformsList: ['Instagram', 'Facebook'],
    format: 'Imagem',
    status: 'Ativo',
    daysActive: 19,
    startedAtLabel: 'Desde 29 de nov. de 2026',
    styles: ['Minimalista', 'Tipografia gráfica'],
    aspect: 'square',
    palette: ['#115e59', '#0d9488', '#99f6e4'],
    eyebrow: 'PROTEÇÃO DE MARCA',
    headline: 'Marca registrada valoriza sua empresa em até 3×.',
    copy: 'Além de impedir cópias, o registro no INPI permite franquear, licenciar e proteger seu investimento em marketing.',
    ctaLabel: 'Proteger agora',
  },
]

function formatDurationCompact(days: number) {
  if (days <= 0) return 'Hoje'
  return `${days}d`
}

function formatDurationLong(days: number, status: AdStatus) {
  const prefix = status === 'Ativo' ? 'Ativo há' : 'Veiculado por'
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

export function InspirationPage() {
  const { notify } = useApp()

  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [activeTab, setActiveTab] = useState<InspTab>('following')
  const [selectedBrandId, setSelectedBrandId] = useState<string | null>(null)
  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(null)
  const [brandsExpanded, setBrandsExpanded] = useState(false)
  const [brandSearch, setBrandSearch] = useState('')

  // Followed brands (persisted locally so user can follow/unfollow or add competitor)
  const [brands, setBrands] = useState<FollowedBrand[]>(DEFAULT_BRANDS)
  const [followedIds, setFollowedIds] = useState<string[]>(() => DEFAULT_BRANDS.map((b) => b.id))

  // Real backend collections & saved bookmarks
  const [collections, setCollections] = useState<InspirationCollectionSummary[]>([])
  const [savedMap, setSavedMap] = useState<Record<string, string | null>>({}) // adId -> collectionId | null
  const [refreshTick, setRefreshTick] = useState(0)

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
  const [visibleLimit, setVisibleLimit] = useState(12)

  // Modals & Popovers
  const [selectedAd, setSelectedAd] = useState<MarketAdItem | null>(null)
  const [cardCollectionMenuAdId, setCardCollectionMenuAdId] = useState<string | null>(null)
  const [modalCollectionMenuOpen, setModalCollectionMenuOpen] = useState(false)
  const [createColModalOpen, setCreateColModalOpen] = useState(false)
  const [newColName, setNewColName] = useState('')
  const [creatingCol, setCreatingCol] = useState(false)
  const [addBrandModalOpen, setAddBrandModalOpen] = useState(false)
  const [newBrandName, setNewBrandName] = useState('')

  // Sync collections & bookmarks from real backend
  useEffect(() => {
    let active = true
    api.getInspiration()
      .then((res) => {
        if (!active) return
        setCollections(res.collections || [])
        const nextSaved: Record<string, string | null> = {}
        for (const item of res.items || []) {
          if (item.bookmarked) {
            nextSaved[item.id] = item.collectionId || null
          }
        }
        setSavedMap((prev) => ({ ...prev, ...nextSaved }))
      })
      .catch(() => {})
    return () => { active = false }
  }, [refreshTick])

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
    for (const ad of MARKET_ADS_SEED) {
      for (const s of ad.styles) counts.set(s, (counts.get(s) || 0) + 1)
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1])
  }, [])

  const adCountsByBrand = useMemo(() => {
    const map = new Map<string, number>()
    for (const ad of MARKET_ADS_SEED) map.set(ad.brandId, (map.get(ad.brandId) || 0) + 1)
    return map
  }, [])

  const followedBrands = useMemo(
    () => brands.filter((b) => followedIds.includes(b.id) && (!brandSearch.trim() || b.name.toLowerCase().includes(brandSearch.trim().toLowerCase()))),
    [brands, followedIds, brandSearch],
  )

  const selectedBrand = useMemo(
    () => brands.find((b) => b.id === selectedBrandId) || null,
    [brands, selectedBrandId],
  )

  const isAdSaved = (adId: string) => Object.prototype.hasOwnProperty.call(savedMap, adId)

  const toggleSaveAd = async (ad: MarketAdItem, collectionId?: string | null) => {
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
        // ignore if not yet persisted
      }
      notify('Anúncio removido dos salvos.')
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
        setRefreshTick((t) => t + 1)
      } catch {
        // keep optimistic local state
      }
      const colName = collectionId ? collections.find((c) => c.id === collectionId)?.name : null
      notify(colName ? `Salvo na coleção "${colName}"!` : 'Anúncio salvo em Inspiração!')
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
      notify(`Coleção "${created.name}" criada!`)
      setNewColName('')
      setCreateColModalOpen(false)
      setRefreshTick((t) => t + 1)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Não foi possível criar a coleção.')
    } finally {
      setCreatingCol(false)
    }
  }

  const handleDeleteCollection = async (col: InspirationCollectionSummary) => {
    try {
      await api.deleteInspirationCollection(col.id)
      if (activeCollectionId === col.id) setActiveCollectionId(null)
      notify(`Coleção "${col.name}" removida.`)
      setRefreshTick((t) => t + 1)
    } catch {
      notify('Não foi possível remover a coleção.')
    }
  }

  const handleAddCompetitorBrand = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = newBrandName.trim()
    if (!clean) return
    const id = `brand-custom-${Date.now()}`
    const initials = clean.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()
    const newBrand: FollowedBrand = {
      id,
      name: clean,
      handle: 'Biblioteca Meta Ads',
      color: '#1d4b3c',
      initials,
      metaQuery: clean,
    }
    setBrands((prev) => [newBrand, ...prev])
    setFollowedIds((prev) => [id, ...prev])
    setNewBrandName('')
    setAddBrandModalOpen(false)
    notify(`Agora você segue "${clean}". Clique para abrir na Biblioteca de Anúncios da Meta!`)
  }

  const toggleFollowBrand = (brandId: string, name: string) => {
    setFollowedIds((prev) => {
      const exists = prev.includes(brandId)
      notify(exists ? `Deixou de seguir ${name}.` : `Seguindo ${name}.`)
      return exists ? prev.filter((id) => id !== brandId) : [...prev, brandId]
    })
  }

  const filteredAds = useMemo(() => {
    const q = brandSearch.trim().toLowerCase()
    const list = MARKET_ADS_SEED.filter((ad) => {
      if (selectedBrandId && ad.brandId !== selectedBrandId) return false
      if (!selectedBrandId && activeTab === 'following' && !followedIds.includes(ad.brandId)) return false
      if (activeTab === 'saved' && !Object.prototype.hasOwnProperty.call(savedMap, ad.id)) return false
      if (activeCollectionId && savedMap[ad.id] !== activeCollectionId) return false
      if (filterBrandIds.length > 0 && !filterBrandIds.includes(ad.brandId)) return false
      if (filterStyles.length > 0 && !ad.styles.some((s) => filterStyles.includes(s))) return false
      if (filterPlatform !== 'any' && ad.platform !== filterPlatform) return false
      if (filterFormats.length > 0 && !filterFormats.includes(ad.format)) return false
      if (filterStatus !== 'any' && ad.status !== filterStatus) return false
      if (!matchesRunningRange(ad.daysActive, filterRunning)) return false
      if (q && !`${ad.brandName} ${ad.headline} ${ad.copy} ${ad.styles.join(' ')}`.toLowerCase().includes(q)) return false
      return true
    })
    return [...list].sort((a, b) => (sortMode === 'longest' ? b.daysActive - a.daysActive : a.daysActive - b.daysActive))
  }, [
    selectedBrandId,
    activeTab,
    followedIds,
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

  const metaAdLibraryUrl = (brandName: string) =>
    `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=BR&q=${encodeURIComponent(brandName)}`

  const visibleBrandStripCount = sidebarOpen ? 5 : 7
  const displayedBrands = brandsExpanded ? followedBrands : followedBrands.slice(0, visibleBrandStripCount)
  const hiddenBrandsCount = Math.max(0, followedBrands.length - visibleBrandStripCount)

  return (
    <div className="ss-insp-layout">
      {/* Left Collapsible Collections Sidebar */}
      {sidebarOpen && (
        <aside className="ss-insp-sidebar" aria-label="Coleções de inspiração">
          <div className="ss-insp-sidebar__head">
            <div className="ss-insp-sidebar__title">
              <button
                type="button"
                className="ss-bb-icon-plain"
                aria-label="Ocultar coleções"
                onClick={() => setSidebarOpen(false)}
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

          {collections.length === 0 ? (
            <div className="ss-insp-sidebar__empty">
              <div className="ss-insp-sidebar__empty-icon">
                <ImageIcon size={20} strokeWidth={1.5} />
              </div>
              <p>
                <button
                  type="button"
                  className="ss-insp-inline-link"
                  onClick={() => { setActiveTab('following'); setSelectedBrandId(null); setActiveCollectionId(null) }}
                >
                  Salve anúncios
                </button>{' '}
                em coleções para compartilhar e adicionar a briefings
              </p>
            </div>
          ) : (
            <nav className="ss-insp-collections" aria-label="Coleções">
              <button
                type="button"
                className={!activeCollectionId && activeTab === 'saved' ? 'is-active' : ''}
                onClick={() => { setActiveTab('saved'); setActiveCollectionId(null); setSelectedBrandId(null) }}
              >
                <Bookmark size={14} />
                <span>Todos os salvos</span>
                <small>{Object.keys(savedMap).length}</small>
              </button>
              {collections.map((col) => {
                const count = Object.values(savedMap).filter((cId) => cId === col.id).length || (col._count?.bookmarks ?? 0)
                return (
                  <div key={col.id} className={`ss-insp-col-row${activeCollectionId === col.id ? ' is-active' : ''}`}>
                    <button
                      type="button"
                      onClick={() => { setActiveTab('saved'); setActiveCollectionId(col.id); setSelectedBrandId(null) }}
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
          )}
        </aside>
      )}

      {/* Main Content Area */}
      <main className="ss-insp-main">
        {/* Top Header */}
        <header className="ss-insp-topbar">
          <div className="ss-insp-topbar__left">
            {!sidebarOpen && (
              <button
                type="button"
                className="ss-bb-icon-plain"
                aria-label="Mostrar coleções"
                onClick={() => setSidebarOpen(true)}
              >
                <PanelLeft size={16} />
              </button>
            )}
            {selectedBrand ? (
              <nav className="ss-bb-breadcrumb">
                <button type="button" onClick={() => setSelectedBrandId(null)}>Inspiração</button>
                <span>›</span>
                <strong>{selectedBrand.name}</strong>
              </nav>
            ) : (
              <h1>Inspiração</h1>
            )}
          </div>

          <div className="ss-insp-topbar__right">
            {selectedBrand && (
              <button
                type="button"
                className={`ss-insp-follow-btn${followedIds.includes(selectedBrand.id) ? ' is-following' : ''}`}
                onClick={() => toggleFollowBrand(selectedBrand.id, selectedBrand.name)}
              >
                {followedIds.includes(selectedBrand.id) ? <><Check size={13} /> Seguindo</> : <><Plus size={13} /> Seguir</>}
              </button>
            )}

            <label className="ss-lib-search">
              <Search size={14} />
              <input
                value={brandSearch}
                onChange={(e) => setBrandSearch(e.target.value)}
                placeholder="Buscar marcas"
                aria-label="Buscar marcas"
              />
            </label>

            <button type="button" className="ss-bb-primary-btn" onClick={() => setCreateColModalOpen(true)}>
              <Plus size={15} /> Criar coleção
            </button>
          </div>
        </header>

        {/* Sub-header: Tabs OR Brand detail count */}
        {selectedBrand ? (
          <div className="ss-insp-brand-banner">
            <span className="ss-insp-avatar is-lg" style={{ background: selectedBrand.color }}>
              {selectedBrand.initials}
            </span>
            <div>
              <strong>{selectedBrand.name}</strong>
              <small>{filteredAds.length} anúncios encontrados</small>
            </div>
            <a
              href={metaAdLibraryUrl(selectedBrand.metaQuery)}
              target="_blank"
              rel="noreferrer"
              className="ss-bb-outline-btn"
              style={{ marginLeft: 'auto', textDecoration: 'none' }}
            >
              Ver na Biblioteca Meta <ExternalLink size={13} />
            </a>
          </div>
        ) : (
          <div className="ss-insp-tabs">
            <button
              type="button"
              className={activeTab === 'following' && !activeCollectionId ? 'is-active' : ''}
              onClick={() => { setActiveTab('following'); setActiveCollectionId(null) }}
            >
              Seguindo
            </button>
            <button
              type="button"
              className={activeTab === 'saved' ? 'is-active' : ''}
              onClick={() => setActiveTab('saved')}
            >
              Salvos
            </button>
          </div>
        )}

        {/* 6 Filter Pills + Sort Row */}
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
                    {(['any', 'Meta', 'TikTok', 'LinkedIn'] as const).map((plat) => (
                      <button
                        key={plat}
                        type="button"
                        className={filterPlatform === plat ? 'is-selected' : ''}
                        onClick={() => { setFilterPlatform(plat); setOpenFilter(null) }}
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
                      onClick={() => { setFilterStatus(st); setOpenFilter(null) }}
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
                      onClick={() => { setFilterRunning(key); setOpenFilter(null) }}
                    >
                      <span style={{ flex: 1 }}>{label}</span>
                      {filterRunning === key && <Check size={13} />}
                    </button>
                  ))}
                </div>
              )}
            </div>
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
                  onClick={() => { setSortMode('newest'); setOpenFilter(null) }}
                >
                  <span style={{ flex: 1 }}>Mais recentes</span>
                  {sortMode === 'newest' && <Check size={13} />}
                </button>
                <button
                  type="button"
                  className={sortMode === 'longest' ? 'is-selected' : ''}
                  onClick={() => { setSortMode('longest'); setOpenFilter(null) }}
                >
                  <span style={{ flex: 1 }}>Mais tempo no ar</span>
                  {sortMode === 'longest' && <Check size={13} />}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Following Brands Strip (shown on Following tab) */}
        {!selectedBrand && activeTab === 'following' && (
          <section className="ss-insp-brands-section" aria-label="Marcas seguidas">
            <div className="ss-insp-brands-head">
              <h2>{followedBrands.length} marcas</h2>
              <button type="button" className="ss-insp-add-brand-btn" onClick={() => setAddBrandModalOpen(true)}>
                <UserPlus size={13} /> Seguir concorrente
              </button>
            </div>
            <div className={`ss-insp-brands-grid${sidebarOpen ? '' : ' is-wide'}`}>
              {displayedBrands.map((brand) => (
                <div key={brand.id} className="ss-insp-brand-chip">
                  <button
                    type="button"
                    className="ss-insp-brand-chip__main"
                    onClick={() => setSelectedBrandId(brand.id)}
                  >
                    <span className="ss-insp-avatar" style={{ background: brand.color }}>{brand.initials}</span>
                    <div>
                      <strong>{brand.name}</strong>
                      <small>{brand.handle || `${adCountsByBrand.get(brand.id) || 0} anúncios`}</small>
                    </div>
                  </button>
                  <button
                    type="button"
                    className="ss-insp-unfollow-btn"
                    title={`Deixar de seguir ${brand.name}`}
                    aria-label={`Deixar de seguir ${brand.name}`}
                    onClick={() => toggleFollowBrand(brand.id, brand.name)}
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
          </section>
        )}

        {/* Section Heading */}
        {activeTab === 'saved' && !selectedBrand && (
          <h2 className="ss-insp-section-h2">
            {activeCollectionId
              ? collections.find((c) => c.id === activeCollectionId)?.name || 'Coleção'
              : 'Todos os anúncios salvos'}
          </h2>
        )}

        {/* Ad Masonry Grid OR Saved Empty State */}
        {filteredAds.length === 0 ? (
          <div className="ss-lib-folder-empty">
            <div className="ss-lib-folder-empty__icon">
              <Bookmark size={20} strokeWidth={1.6} />
            </div>
            <strong>
              {activeTab === 'saved' ? 'Salve seus primeiros anúncios para vê-los aqui' : 'Nenhum anúncio encontrado'}
            </strong>
            <p>
              {activeTab === 'saved'
                ? 'Todos os anúncios que você salvar, em qualquer coleção, ficam reunidos aqui.'
                : 'Tente limpar alguns filtros ou seguir novas marcas concorrentes.'}
            </p>
            {activeTab === 'saved' && (
              <button
                type="button"
                className="ss-bb-outline-btn"
                onClick={() => { setActiveTab('following'); setActiveCollectionId(null) }}
              >
                Explorar anúncios
              </button>
            )}
          </div>
        ) : (
          <>
            <section className={`ss-insp-masonry${sidebarOpen ? '' : ' is-wide'}`} aria-label="Anúncios">
              {filteredAds.slice(0, visibleLimit).map((ad) => {
                const brand = brands.find((b) => b.id === ad.brandId)
                const saved = isAdSaved(ad.id)
                const colMenuOpen = cardCollectionMenuAdId === ad.id
                return (
                  <article key={ad.id} className="ss-insp-ad-card">
                    <div
                      className={`ss-insp-ad-media is-${ad.aspect}`}
                      style={{
                        background: `linear-gradient(155deg, ${ad.palette[0]} 0%, ${ad.palette[1]} 65%, ${ad.palette[2]} 100%)`,
                      }}
                      onClick={() => setSelectedAd(ad)}
                      role="button"
                      tabIndex={0}
                    >
                      <div className="ss-insp-ad-visual">
                        <span className="ss-insp-ad-eyebrow">{ad.eyebrow}</span>
                        <strong className="ss-insp-ad-headline">{ad.headline}</strong>
                        <span className="ss-insp-ad-cta-preview">{ad.ctaLabel}</span>
                      </div>

                      {ad.format === 'Vídeo' && (
                        <span className="ss-insp-play-badge" aria-hidden="true">
                          <Play size={18} fill="currentColor" />
                        </span>
                      )}

                      {ad.format === 'Carrossel' && ad.slidesCount && (
                        <span className="ss-insp-carousel-badge">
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
                                  onClick={() => { setCardCollectionMenuAdId(null); setCreateColModalOpen(true) }}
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
                        <span className="ss-insp-avatar is-sm" style={{ background: brand?.color || '#1d4b3c' }}>
                          {brand?.initials || ad.brandName.slice(0, 2).toUpperCase()}
                        </span>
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
                <button type="button" className="ss-bb-outline-btn" onClick={() => setVisibleLimit((n) => n + 12)}>
                  Carregar mais anúncios
                </button>
              </div>
            )}
          </>
        )}
      </main>

      {/* Ad Detail Split Modal (1:1 Superside ~920px) */}
      {selectedAd && (
        <div className="ss-lib-modal-backdrop" onClick={() => setSelectedAd(null)}>
          <div className="ss-insp-detail-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={selectedAd.brandName}>
            <header className="ss-insp-detail-modal__head">
              <button
                type="button"
                className="ss-insp-ad-brand"
                onClick={() => {
                  setSelectedBrandId(selectedAd.brandId)
                  setSelectedAd(null)
                }}
              >
                <span
                  className="ss-insp-avatar"
                  style={{ background: brands.find((b) => b.id === selectedAd.brandId)?.color || '#1d4b3c' }}
                >
                  {brands.find((b) => b.id === selectedAd.brandId)?.initials || selectedAd.brandName.slice(0, 2).toUpperCase()}
                </span>
                <strong>{selectedAd.brandName}</strong>
              </button>
              <button type="button" className="ss-bb-icon-plain" aria-label="Fechar" onClick={() => setSelectedAd(null)}>
                <X size={18} />
              </button>
            </header>

            <div className="ss-insp-detail-modal__body">
              {/* Left Column: Media Preview + Bottom Bar */}
              <div className="ss-insp-detail-left">
                <div className="ss-insp-detail-stage">
                  <div
                    className={`ss-insp-detail-creative is-${selectedAd.aspect}`}
                    style={{
                      background: `linear-gradient(155deg, ${selectedAd.palette[0]} 0%, ${selectedAd.palette[1]} 65%, ${selectedAd.palette[2]} 100%)`,
                    }}
                  >
                    <span className="ss-insp-ad-eyebrow">{selectedAd.eyebrow}</span>
                    <strong className="ss-insp-ad-headline">{selectedAd.headline}</strong>
                    <span className="ss-insp-ad-cta-preview">{selectedAd.ctaLabel}</span>
                    {selectedAd.format === 'Vídeo' && (
                      <span className="ss-insp-play-badge"><Play size={22} fill="currentColor" /></span>
                    )}
                  </div>
                </div>
                <div className="ss-insp-detail-left-bar">
                  <button
                    type="button"
                    className="ss-bb-icon-plain"
                    title="Copiar referência"
                    onClick={() => {
                      void navigator.clipboard?.writeText(`${selectedAd.brandName} — ${selectedAd.headline}\n\n${selectedAd.copy}`)
                      notify('Referência copiada!')
                    }}
                  >
                    <Download size={16} />
                  </button>
                  <a
                    href={metaAdLibraryUrl(selectedAd.brandName)}
                    target="_blank"
                    rel="noreferrer"
                    className="ss-bb-icon-plain"
                    title="Abrir na Biblioteca de Anúncios da Meta"
                  >
                    <ExternalLink size={16} />
                  </a>
                </div>
              </div>

              {/* Right Column: Status, Actions, Metadata, Styles, Copy */}
              <div className="ss-insp-detail-right">
                <h2 className="ss-insp-detail-status">
                  <i className={selectedAd.status === 'Ativo' ? 'is-active' : 'is-inactive'} />
                  {formatDurationLong(selectedAd.daysActive, selectedAd.status)}
                </h2>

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
                            onClick={() => { setModalCollectionMenuOpen(false); setCreateColModalOpen(true) }}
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
                      title="Copiar texto do anúncio"
                      onClick={() => {
                        void navigator.clipboard?.writeText(selectedAd.copy)
                        notify('Texto do anúncio copiado!')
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
          <form className="ss-lib-modal" onClick={(e) => e.stopPropagation()} onSubmit={(e) => void handleCreateCollection(e)}>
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
          <form className="ss-lib-modal" onClick={(e) => e.stopPropagation()} onSubmit={handleAddCompetitorBrand}>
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
                placeholder="Ex.: Nome do concorrente no Meta Ads"
              />
            </label>
            <footer>
              <button type="button" className="ss-lib-upload-btn" onClick={() => setAddBrandModalOpen(false)}>
                Cancelar
              </button>
              <button type="submit" className="ss-bb-primary-btn" disabled={!newBrandName.trim()}>
                Seguir marca
              </button>
            </footer>
          </form>
        </div>
      )}
    </div>
  )
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { useApp } from '../AppContext'
import { projectPath } from '../utils/projectSlug'
import { SsIcon } from '../components/SupersideIcons'
import { AllyoBriefStudio } from '../components/briefStudio/AllyoBriefStudio'
import { useSpeechToText } from '../components/briefStudio/useSpeechToText'
import { api, type CatalogProduct, type DataSourceConnectionItem } from '../services/api'

type HomePopoverId = 'credits' | 'add' | 'sources' | 'create' | 'brief' | 'analyze' | null
type AddViewId = 'main' | 'brand' | 'people'
type CatalogCategoryKey = 'ai' | 'social' | 'ads' | 'motion' | 'web'

const ALLYO_CATEGORY_ORDER = [
  'Redes Sociais',
  'Digital',
  'Criação',
  'Vídeo & Áudio',
  'Impresso',
  'Copywriting',
  'Feitos com IA',
] as const

const ALLYO_CATEGORY_VISUALS: Record<string, { palette: Array<{ color: string; darkInk: boolean }>; fallbackAssets: string[] }> = {
  'Redes Sociais': {
    palette: [
      { color: '#2A4E45', darkInk: false },
      { color: '#FF9595', darkInk: false },
      { color: '#FFE27C', darkInk: true },
      { color: '#589582', darkInk: false },
    ],
    fallbackAssets: [
      '/superside-assets/carousel.webp',
      '/superside-assets/social-post-pack.webp',
      '/superside-assets/static-ad-set.webp',
      '/superside-assets/ad-variants.webp',
      '/superside-assets/display-banner-set.webp',
      '/superside-assets/ad-retargeting-set.webp',
    ],
  },
  Digital: {
    palette: [
      { color: '#C0E2FF', darkInk: true },
      { color: '#589582', darkInk: false },
      { color: '#19546D', darkInk: false },
      { color: '#699BF7', darkInk: false },
    ],
    fallbackAssets: [
      '/superside-assets/landing-page-design.webp',
      '/superside-assets/email-design.webp',
      '/superside-assets/display-banner-set.webp',
      '/superside-assets/presentation.webp',
      '/superside-assets/ad-resize-pack.webp',
      '/superside-assets/ad-localisation.webp',
    ],
  },
  Criação: {
    palette: [
      { color: '#F8BC3C', darkInk: true },
      { color: '#5E48B6', darkInk: false },
      { color: '#FFBFF1', darkInk: true },
      { color: '#2A4E45', darkInk: false },
    ],
    fallbackAssets: [
      '/superside-assets/product-imagery.webp',
      '/superside-assets/presentation.webp',
      '/superside-assets/static-ad-set.webp',
      '/superside-assets/carousel.webp',
      '/superside-assets/one-pager.webp',
      '/superside-assets/ad-variants.webp',
    ],
  },
  'Vídeo & Áudio': {
    palette: [
      { color: '#7FD9A5', darkInk: true },
      { color: '#F4944E', darkInk: false },
      { color: '#5F96AE', darkInk: false },
      { color: '#19546D', darkInk: false },
    ],
    fallbackAssets: [
      '/superside-assets/short-form-video.webp',
      '/superside-assets/motion-ad.webp',
      '/superside-assets/static-to-motion.webp',
      '/superside-assets/product-showcase-ads.webp',
      '/superside-assets/ad-remixes.webp',
      '/superside-assets/ugc-creator-ads.webp',
    ],
  },
  Impresso: {
    palette: [
      { color: '#EEE2CA', darkInk: true },
      { color: '#C8BCA3', darkInk: true },
      { color: '#D8FF85', darkInk: true },
      { color: '#2A4E45', darkInk: false },
    ],
    fallbackAssets: [
      '/superside-assets/one-pager.webp',
      '/superside-assets/report-or-ebook.webp',
      '/superside-assets/presentation.webp',
      '/superside-assets/product-imagery.webp',
    ],
  },
  Copywriting: {
    palette: [
      { color: '#D8FF85', darkInk: true },
      { color: '#B2D566', darkInk: true },
      { color: '#FFE27C', darkInk: true },
      { color: '#589582', darkInk: false },
    ],
    fallbackAssets: [
      '/superside-assets/report-or-ebook.webp',
      '/superside-assets/email-design.webp',
      '/superside-assets/one-pager.webp',
      '/superside-assets/landing-page-design.webp',
    ],
  },
  'Feitos com IA': {
    palette: [
      { color: '#9288E3', darkInk: false },
      { color: '#5A92AE', darkInk: false },
      { color: '#FFD2CB', darkInk: true },
      { color: '#5E48B6', darkInk: false },
    ],
    fallbackAssets: [
      '/superside-assets/ugc-creator-ads.webp',
      '/superside-assets/ad-remixes.webp',
      '/superside-assets/product-showcase-ads.webp',
      '/superside-assets/motion-ad.webp',
      '/superside-assets/product-imagery.webp',
    ],
  },
}

function isVideoCatalogUrl(url?: string | null) {
  return Boolean(url && /\.(mp4|webm|mov|m4v)(\?|$)/i.test(url))
}

function visualForCatalogProduct(product: CatalogProduct, index: number) {
  const cfg = ALLYO_CATEGORY_VISUALS[product.category] || ALLYO_CATEGORY_VISUALS.Digital
  const swatch = cfg.palette[index % cfg.palette.length]
  const fallbackAsset = cfg.fallbackAssets[index % cfg.fallbackAssets.length]
  return {
    color: swatch.color,
    darkInk: swatch.darkInk,
    imageUrl: product.imageUrl || null,
    fallbackAsset,
  }
}

function formatCatalogCredit(value: number) {
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }).format(value)
}

interface ReferenceServiceCard {
  slug: string
  allyoCode: string
  title: string
  fallbackCredits: number
  detail: string
  color: string
  darkInk: boolean
  zoom: number
  shift: number
}

const SERVICE_CATALOG: Record<CatalogCategoryKey, ReferenceServiceCard[]> = {
  ai: [
    { slug: 'ugc-creator-ads', allyoCode: 'video-reels', title: 'Anúncios UGC com IA', fallbackCredits: 5, detail: '3 vídeos · Criador com IA no estilo escolhido', color: '#9288E3', darkInk: false, zoom: 0.674, shift: 40.77 },
    { slug: 'ad-remixes', allyoCode: 'video-reels', title: 'Remixes de anúncios', fallbackCredits: 4, detail: '3 novos ganchos, locuções ou cortes', color: '#5A92AE', darkInk: false, zoom: 0.95, shift: 40.35 },
    { slug: 'product-showcase-ads', allyoCode: 'video-reels', title: 'Vídeos de vitrine e produto', fallbackCredits: 6, detail: '3 vídeos a partir de fotos do produto', color: '#FFD2CB', darkInk: true, zoom: 0.94, shift: 41.12 },
  ],
  social: [
    { slug: 'carousel', allyoCode: 'social-post', title: 'Carrossel estratégico', fallbackCredits: 2, detail: 'Até 6 cards', color: '#2A4E45', darkInk: false, zoom: 2.523, shift: 50.0 },
    { slug: 'display-banner-set', allyoCode: 'ad-creative', title: 'Kit de banners display', fallbackCredits: 3, detail: '6 formatos IAB', color: '#FFE27C', darkInk: true, zoom: 1.999, shift: 48.1 },
    { slug: 'social-post-pack', allyoCode: 'social-post', title: 'Pacote de posts sociais', fallbackCredits: 2, detail: '6 posts', color: '#FF9595', darkInk: false, zoom: 2.71, shift: 47.83 },
    { slug: 'product-imagery', allyoCode: 'branding-kit', title: 'Imagens de produto', fallbackCredits: 4, detail: '5 imagens', color: '#F8BC3C', darkInk: false, zoom: 2.69, shift: 48.79 },
  ],
  ads: [
    { slug: 'static-ad-set', allyoCode: 'ad-creative', title: 'Kit de anúncios estáticos', fallbackCredits: 3, detail: '1 conceito · 3 formatos', color: '#589582', darkInk: false, zoom: 1.644, shift: 38.55 },
    { slug: 'ad-localisation', allyoCode: 'ad-creative', title: 'Adaptação de anúncios', fallbackCredits: 3, detail: '1 conjunto · 1 idioma', color: '#19546D', darkInk: false, zoom: 1.783, shift: 34.83 },
    { slug: 'ad-retargeting-set', allyoCode: 'ad-creative', title: 'Anúncios de retargeting', fallbackCredits: 3, detail: '1 audiência · 3 formatos', color: '#EEE2CA', darkInk: true, zoom: 1.224, shift: 36.1 },
    { slug: 'ad-variants', allyoCode: 'ad-creative', title: 'Variações de criativos', fallbackCredits: 3, detail: '5 variações de anúncio ativo', color: '#B2D566', darkInk: false, zoom: 1.4, shift: 36.07 },
    { slug: 'ad-resize-pack', allyoCode: 'ad-creative', title: 'Redimensionamento pack', fallbackCredits: 2, detail: '4 novos posicionamentos', color: '#C8BCA3', darkInk: false, zoom: 1.296, shift: 37.59 },
  ],
  motion: [
    { slug: 'static-to-motion', allyoCode: 'video-reels', title: 'Anúncio estático para motion', fallbackCredits: 4, detail: '6–10s · 3 formatos', color: '#7FD9A5', darkInk: false, zoom: 1.5, shift: 45.69 },
    { slug: 'short-form-video', allyoCode: 'video-reels', title: 'Vídeo curto (Reels/TikTok)', fallbackCredits: 5, detail: '15–60s com material bruto', color: '#F4944E', darkInk: false, zoom: 1.305, shift: 44.01 },
    { slug: 'motion-ad', allyoCode: 'video-reels', title: 'Motion ad completo', fallbackCredits: 6, detail: '15–30s · 3 proporções', color: '#5F96AE', darkInk: false, zoom: 1.367, shift: 49.74 },
  ],
  web: [
    { slug: 'landing-page-design', allyoCode: 'landing-page', title: 'Design de Landing Page', fallbackCredits: 6, detail: 'Até 6 seções', color: '#C0E2FF', darkInk: true, zoom: 1.13, shift: 50.28 },
    { slug: 'presentation', allyoCode: 'pitch-deck', title: 'Apresentação e Pitch Deck', fallbackCredits: 4, detail: 'Até 10 slides', color: '#FFBFF1', darkInk: true, zoom: 1.138, shift: 49.37 },
    { slug: 'report-or-ebook', allyoCode: 'pitch-deck', title: 'Relatório ou E-book', fallbackCredits: 5, detail: 'Até 10 páginas', color: '#D8FF85', darkInk: true, zoom: 1.512, shift: 47.43 },
    { slug: 'one-pager', allyoCode: 'branding-kit', title: 'One-pager comercial', fallbackCredits: 3, detail: '1 página', color: '#5E48B6', darkInk: false, zoom: 1.361, shift: 49.73 },
    { slug: 'email-design', allyoCode: 'social-post', title: 'Design de e-mail marketing', fallbackCredits: 2, detail: '1 layout responsivo', color: '#699BF7', darkInk: false, zoom: 2.039, shift: 47.45 },
  ],
}

const SERVICE_CATEGORY_TABS: Array<{ key: CatalogCategoryKey; label: string }> = [
  { key: 'ai', label: 'Vídeo com IA' },
  { key: 'social', label: 'Social & display' },
  { key: 'ads', label: 'Anúncios' },
  { key: 'motion', label: 'Motion & vídeo' },
  { key: 'web', label: 'Web & documentos' },
]

export const BRIEF_CAROUSEL_SERVICES: ReferenceServiceCard[] = [
  ...SERVICE_CATALOG.social,
  ...SERVICE_CATALOG.ads,
  ...SERVICE_CATALOG.motion,
  ...SERVICE_CATALOG.ai,
]

export function HomePage() {
  const { projects, currentUser, account, brands, members, notify } = useApp()
  const navigate = useNavigate()
  const [mountNow] = useState(() => Date.now())
  const [prompt, setPrompt] = useState('')
  const [speechBasePrompt, setSpeechBasePrompt] = useState('')
  const [linkedRefProjectId, setLinkedRefProjectId] = useState('')
  const [composerMode, setComposerMode] = useState<string | null>(null)
  const [attachedFileNames, setAttachedFileNames] = useState<string[]>([])
  const [openPopover, setOpenPopover] = useState<HomePopoverId>(null)
  const [addView, setAddView] = useState<AddViewId>('main')
  const [briefPage, setBriefPage] = useState(0)
  const [briefSearch, setBriefSearch] = useState('')
  const [activeCatalogCategory, setActiveCatalogCategory] = useState<string>('Redes Sociais')
  const [catalogSearch, setCatalogSearch] = useState('')
  const [showAllInCategory, setShowAllInCategory] = useState(false)
  const [catalogProducts, setCatalogProducts] = useState<CatalogProduct[]>([])
  const [dataSources, setDataSources] = useState<DataSourceConnectionItem[]>([])
  const [activeStudioPrompt, setActiveStudioPrompt] = useState<string | null>(null)
  const [isLaunchingStudio, setIsLaunchingStudio] = useState(false)
  const [launchStatusText, setLaunchStatusText] = useState('Iniciando o Allyo Brief Studio...')
  const [mentionMatch, setMentionMatch] = useState<{
    triggerStart: number
    cursorEnd: number
    prefix: string
    query: string
  } | null>(null)
  const [mentionIndex, setMentionIndex] = useState(0)

  const promptInputRef = useRef<HTMLInputElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const lastPopoverTriggerRef = useRef<HTMLButtonElement | null>(null)

  const handleSpeechTranscript = useCallback(
    (transcript: string, isFinal: boolean) => {
      setPrompt((current) => {
        const base = speechBasePrompt || current
        const separator = base && !base.endsWith(' ') ? ' ' : ''
        const combined = `${base}${separator}${transcript}`
        if (isFinal) setSpeechBasePrompt(combined)
        return combined
      })
    },
    [speechBasePrompt]
  )

  const { isListening, toggleListening, stopListening } = useSpeechToText({
    onTranscript: handleSpeechTranscript,
    onError: (msg) => notify(msg),
  })

  const handleToggleMic = () => {
    if (!isListening) setSpeechBasePrompt(prompt.trim())
    toggleListening()
  }

  useEffect(() => {
    let active = true
    api.getCatalog().then((res) => { if (active && res.products) setCatalogProducts(res.products) }).catch(() => {})
    api.getDataSources().then((res) => { if (active && res.connections) setDataSources(res.connections.filter((c) => c.status === 'conectado')) }).catch(() => {})
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!openPopover) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setOpenPopover(null)
        setAddView('main')
        lastPopoverTriggerRef.current?.focus()
      }
    }
    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null
      if (!target) return
      if (target.closest('.floating-panel') || target.closest('[data-home-trigger]')) return
      setOpenPopover(null)
      setAddView('main')
    }
    window.addEventListener('keydown', handleKeyDown)
    document.addEventListener('mousedown', handleMouseDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('mousedown', handleMouseDown)
    }
  }, [openPopover])

  const toggleHomePopover = (id: Exclude<HomePopoverId, null>, trigger: HTMLButtonElement | null) => {
    if (openPopover === id) {
      setOpenPopover(null)
      setAddView('main')
      return
    }
    lastPopoverTriggerRef.current = trigger
    setAddView('main')
    setOpenPopover(id)
  }

  const firstName = currentUser?.name ? currentUser.name.split(' ')[0] : 'você'

  const pendingProjects = useMemo(
    () => projects.filter((p) => p.status === 'Em revisão' || p.unread > 0),
    [projects],
  )
  const [pendingMenuOpen, setPendingMenuOpen] = useState(false)

  const availableCredits = account?.workspace.creditsAvailable ?? 0
  const creditAllowance = account?.workspace.creditAllowance ?? availableCredits
  const creditBank = account?.workspace.creditBank ?? 0
  const creditsUsed = account?.workspace.creditsUsed ?? 0

  const cycleEndRaw = account?.workspace.cycleEnd
  const cycleDaysLeft = useMemo(() => {
    if (!cycleEndRaw) return null
    const end = new Date(cycleEndRaw).getTime()
    if (Number.isNaN(end)) return null
    return Math.max(0, Math.ceil((end - mountNow) / (1000 * 60 * 60 * 24)))
  }, [cycleEndRaw, mountNow])

  const visibleCatalogProducts = catalogProducts

  const catalogCategoryTabs = useMemo(() => {
    const counts = new Map<string, number>()
    for (const product of visibleCatalogProducts) {
      counts.set(product.category, (counts.get(product.category) || 0) + 1)
    }
    const ordered = ALLYO_CATEGORY_ORDER.filter((cat) => (counts.get(cat) || 0) > 0)
    const extras = Array.from(counts.keys()).filter((cat) => !ALLYO_CATEGORY_ORDER.includes(cat as any))
    return [...ordered, ...extras].map((cat) => ({ key: cat, label: cat, count: counts.get(cat) || 0 }))
  }, [visibleCatalogProducts])

  useEffect(() => {
    if (catalogCategoryTabs.length > 0 && !catalogCategoryTabs.some((t) => t.key === activeCatalogCategory)) {
      setActiveCatalogCategory(catalogCategoryTabs[0].key)
    }
  }, [activeCatalogCategory, catalogCategoryTabs])

  const filteredBriefProducts = useMemo(() => {
    const q = briefSearch.trim().toLowerCase()
    if (!q) return visibleCatalogProducts
    return visibleCatalogProducts.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q),
    )
  }, [briefSearch, visibleCatalogProducts])

  const briefServicesPerPage = 8
  const briefTotalPages = Math.max(
    1,
    Math.ceil((visibleCatalogProducts.length > 0 ? filteredBriefProducts.length : BRIEF_CAROUSEL_SERVICES.length) / briefServicesPerPage),
  )
  const safeBriefPage = Math.min(briefPage, briefTotalPages - 1)
  const visibleBriefProducts = filteredBriefProducts.slice(
    safeBriefPage * briefServicesPerPage,
    safeBriefPage * briefServicesPerPage + briefServicesPerPage,
  )
  const visibleBriefServices = BRIEF_CAROUSEL_SERVICES.slice(
    safeBriefPage * 4,
    safeBriefPage * 4 + 4,
  )

  const filteredSectionProducts = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase()
    if (q) {
      return visibleCatalogProducts.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q),
      )
    }
    return visibleCatalogProducts.filter((p) => p.category === activeCatalogCategory)
  }, [activeCatalogCategory, catalogSearch, visibleCatalogProducts])

  const displayedSectionProducts = showAllInCategory || catalogSearch.trim()
    ? filteredSectionProducts
    : filteredSectionProducts.slice(0, 6)

  const detectInlineMention = (value: string, cursor: number) => {
    const slice = value.slice(0, cursor)
    const atMatch = slice.match(/(^|\s)@([A-Za-zÀ-ú0-9\s\-_]{0,32})$/)
    if (atMatch) {
      const fullMatch = atMatch[0]
      const leadingSpace = atMatch[1] || ''
      const triggerStart = slice.length - fullMatch.length + leadingSpace.length
      return { triggerStart, cursorEnd: cursor, prefix: '', query: (atMatch[2] || '').trim() }
    }
    const phraseMatch = slice.match(/\b(projeto|refer[eê]ncia|mesma linha d[eo]|igual ao)\s+([A-Za-zÀ-ú0-9\-_]{1,28})$/i)
    if (phraseMatch) {
      const triggerWord = phraseMatch[1]
      const queryPart = phraseMatch[2] || ''
      const triggerStart = slice.length - queryPart.length
      return { triggerStart, cursorEnd: cursor, prefix: `${triggerWord} `, query: queryPart.trim() }
    }
    return null
  }

  const handlePromptChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextValue = event.target.value
    const cursor = event.target.selectionStart ?? nextValue.length
    setPrompt(nextValue)
    if (projects.length > 0) {
      setMentionMatch(detectInlineMention(nextValue, cursor))
      setMentionIndex(0)
    } else {
      setMentionMatch(null)
    }
    if (linkedRefProjectId) {
      const linkedProj = projects.find((p) => p.id === linkedRefProjectId)
      if (linkedProj && !nextValue.toLowerCase().includes(linkedProj.name.toLowerCase())) {
        setLinkedRefProjectId('')
      }
    }
  }

  const mentionCandidates = useMemo(() => {
    if (!mentionMatch || projects.length === 0) return []
    const q = mentionMatch.query.toLowerCase()
    return projects
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.service?.toLowerCase().includes(q))
      .slice(0, 5)
  }, [mentionMatch, projects])

  const insertProjectMention = (project: (typeof projects)[number]) => {
    if (!mentionMatch) return
    const before = prompt.slice(0, mentionMatch.triggerStart)
    const after = prompt.slice(mentionMatch.cursorEnd)
    const trailingSpace = after.startsWith(' ') ? '' : ' '
    setPrompt(`${before}${project.name}${trailingSpace}${after}`)
    setLinkedRefProjectId(project.id)
    setMentionMatch(null)
    window.requestAnimationFrame(() => promptInputRef.current?.focus())
  }

  const appendReferenceToPrompt = (tokenText: string) => {
    setPrompt((curr) => {
      const base = curr.trim()
      return base ? `${base} ${tokenText} ` : `${tokenText} `
    })
    setOpenPopover(null)
    setAddView('main')
    window.requestAnimationFrame(() => promptInputRef.current?.focus())
  }

  const resolvedLinkedProjectId = useMemo(() => {
    if (linkedRefProjectId) return linkedRefProjectId
    const lower = prompt.toLowerCase()
    return projects.find((p) => p.name.length >= 3 && lower.includes(p.name.toLowerCase()))?.id || ''
  }, [linkedRefProjectId, projects, prompt])

  const launchStudioWithTransition = (targetPrompt: string) => {
    if (isLaunchingStudio) return
    stopListening()
    setMentionMatch(null)
    setOpenPopover(null)
    const normalizedMode = (composerMode || '').toLowerCase()
    const isCreateAssetMode =
      normalizedMode === 'criar ativo'
      || /\bgerar\s+imagens?\b.*\bmarca\b/i.test(targetPrompt)
    const isReportMode =
      normalizedMode === 'gerar relatório'
      || /\banalisar\s+performance\b/i.test(targetPrompt)
    const isInsightsMode =
      normalizedMode === 'insights'
      || /\bpesquisar\s+refer[eê]ncias\b/i.test(targetPrompt)

    if (isReportMode) {
      navigate('/performance')
      return
    }
    if (isInsightsMode) {
      navigate('/inspiracao')
      return
    }

    setIsLaunchingStudio(true)
    setLaunchStatusText(isCreateAssetMode ? 'Preparando estúdio de criação de ativos...' : 'Interpretando sua solicitação...')
    window.setTimeout(() => {
      setLaunchStatusText(isCreateAssetMode ? 'Conectando ao Brand Kit...' : 'Abrindo o Allyo Brief Studio...')
    }, 320)
    window.setTimeout(() => {
      setIsLaunchingStudio(false)
      if (isCreateAssetMode) {
        navigate(`/inbox?mode=create-asset&assetPrompt=${encodeURIComponent(targetPrompt)}`)
        return
      }
      const modePrefix = composerMode && normalizedMode !== 'elaborar briefing' ? `[${composerMode}] ` : ''
      const filesSuffix = attachedFileNames.length > 0 ? ` (Anexos: ${attachedFileNames.join(', ')})` : ''
      const composed = `${modePrefix}${targetPrompt}${filesSuffix}`
      navigate(`/inbox?briefPrompt=${encodeURIComponent(composed)}`)
    }, 420)
  }

  const selectModeAndPrompt = (mode: string, presetText?: string) => {
    setComposerMode(mode)
    setOpenPopover(null)
    if (presetText !== undefined) setPrompt(presetText)
    window.requestAnimationFrame(() => promptInputRef.current?.focus())
  }

  const handleStartCatalogService = (card: ReferenceServiceCard) => {
    setOpenPopover(null)
    navigate(`/inbox?briefPrompt=${encodeURIComponent(`Crie um briefing para ${card.title}.`)}&servicoNome=${encodeURIComponent(card.title)}`)
  }

  const handleStartLiveProductInAI = (product: CatalogProduct) => {
    setOpenPopover(null)
    navigate(`/inbox?briefPrompt=${encodeURIComponent(`Crie um briefing para ${product.name} (${product.category}).`)}&servicoNome=${encodeURIComponent(product.name)}`)
  }

  const handleOpenLiveProductForm = (product: CatalogProduct) => {
    setOpenPopover(null)
    navigate(`/inbox?briefPrompt=${encodeURIComponent(`Crie um briefing para ${product.name} (${product.category}).`)}&servicoNome=${encodeURIComponent(product.name)}`)
  }

  const resolveCredits = (card: ReferenceServiceCard) => {
    const matched = catalogProducts.find((p) => p.code === card.allyoCode)
    return matched?.credits.original ?? card.fallbackCredits
  }

  const submitPrompt = (event: React.FormEvent) => {
    event.preventDefault()
    if (!prompt.trim() || isLaunchingStudio) return
    launchStudioWithTransition(prompt.trim())
  }

  const handlePromptKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (mentionMatch && mentionCandidates.length > 0) {
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        setMentionIndex((prev) => (prev + 1) % mentionCandidates.length)
        return
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault()
        setMentionIndex((prev) => (prev - 1 + mentionCandidates.length) % mentionCandidates.length)
        return
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault()
        insertProjectMention(mentionCandidates[mentionIndex] || mentionCandidates[0])
        return
      }
      if (event.key === 'Escape') {
        event.preventDefault()
        setMentionMatch(null)
      }
    }
  }

  const reportBannerColor = useMemo(() => {
    const primaryBrand = brands.find((b) => b.color && b.color !== '#cfe8df' && b.color !== '#2c3330')
    return primaryBrand?.color || '#252a28'
  }, [brands])

  return (
    <div id="local-home">
      {activeStudioPrompt && (
        <AllyoBriefStudio
          initialPrompt={activeStudioPrompt}
          linkedProjectId={resolvedLinkedProjectId || undefined}
          onClose={() => setActiveStudioPrompt(null)}
        />
      )}

      <section className="ss-hero" aria-label="Criar algo novo">
        <div className="ss-subscription">
          <span>
            {account?.workspace.plan || 'Plano Allyo'}
            {cycleDaysLeft !== null ? ` · ${cycleDaysLeft} dias restantes` : ''}
          </span>
          <button type="button" onClick={() => navigate('/conta?tab=contratos')}>
            Ver plano
          </button>
        </div>

        <button
          type="button"
          className="ss-budget"
          data-home-trigger
          aria-controls="credits-panel"
          aria-expanded={openPopover === 'credits'}
          aria-label={`Créditos disponíveis: ${availableCredits} de ${creditAllowance}`}
          onClick={(e) => toggleHomePopover('credits', e.currentTarget)}
        >
          <span
            className="ss-budget-ring"
            style={{ borderColor: availableCredits > 0 ? '#c4dd7d' : '#ffffff45' }}
            aria-hidden="true"
          />
          <span>
            <small>Créditos</small>
            <strong>{availableCredits} cr</strong>
          </span>
        </button>

        {openPopover === 'credits' && (
          <section
            id="credits-panel"
            className="floating-panel budget-panel"
            aria-labelledby="credits-title"
            role="dialog"
          >
            <header className="panel-header">
              <h2 id="credits-title">Créditos</h2>
              <button
                type="button"
                className="panel-icon"
                onClick={() => setOpenPopover(null)}
                aria-label="Fechar resumo de créditos"
              >
                ×
              </button>
            </header>
            <div className="budget-total">
              <strong>{availableCredits} cr</strong>
              <span>de {creditAllowance} cr no ciclo</span>
            </div>
            <progress value={availableCredits} max={Math.max(1, creditAllowance)} aria-label="Saldo de créditos" />
            <div className="budget-funds">
              <div>
                <span>Banco de créditos</span>
                <small>Usados neste ciclo: {creditsUsed} cr</small>
              </div>
              <strong>{creditBank} cr</strong>
            </div>
            <button
              type="button"
              className="budget-action"
              onClick={() => navigate('/conta?tab=creditos')}
            >
              <SsIcon id="add" />
              <span>Adicionar créditos</span>
            </button>
          </section>
        )}

        <div className="hero-content">
          <h1 className="ss-hero-title">
            {pendingProjects.length > 0 ? (
              <>
                {firstName}, temos{' '}
                <span className="ss-hero-pending-wrap">
                  <button
                    type="button"
                    className="ss-hero-pending-link"
                    title={
                      pendingProjects.length === 1
                        ? `Abrir ${pendingProjects[0].name}`
                        : `Ver ${pendingProjects.length} tarefas aguardando você`
                    }
                    onClick={() => {
                      if (pendingProjects.length === 1) {
                        const target = pendingProjects[0]
                        navigate(projectPath(target.id, target.status === 'Em revisão' ? 'designs' : 'mensagens'))
                      } else {
                        setPendingMenuOpen((open) => !open)
                      }
                    }}
                  >
                    {pendingProjects.length === 1 ? '1 tarefa' : `${pendingProjects.length} tarefas`}
                  </button>
                  {pendingMenuOpen && pendingProjects.length > 1 && (
                    <div className="ss-hero-pending-menu" role="menu">
                      {pendingProjects.map((proj) => (
                        <button
                          key={proj.id}
                          type="button"
                          role="menuitem"
                          className="ss-hero-pending-item"
                          onClick={() => {
                            setPendingMenuOpen(false)
                            navigate(projectPath(proj.id, proj.status === 'Em revisão' ? 'designs' : 'mensagens'))
                          }}
                        >
                          <span className="ss-hero-pending-dot" aria-hidden="true" />
                          <span className="ss-hero-pending-name">{proj.name}</span>
                          <span className="ss-hero-pending-meta">
                            {proj.status === 'Em revisão' ? 'Em revisão' : `${proj.unread} nova${proj.unread > 1 ? 's' : ''}`}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </span>
                <br />
                precisando do seu olhar.
              </>
            ) : (
              <>
                Bem-vindo, {firstName}!<br />
                Vamos criar algo incrível.
              </>
            )}
          </h1>

          <div className="composer-group">
            <form className="composer" onSubmit={submitPrompt}>
              <button
                type="button"
                className="composer-icon"
                data-home-trigger
                aria-label="Adicionar"
                title="Adicionar"
                aria-controls="add-panel"
                aria-expanded={openPopover === 'add'}
                onClick={(e) => toggleHomePopover('add', e.currentTarget)}
              >
                {openPopover === 'add' ? <span style={{ fontSize: 18, fontWeight: 300 }}>×</span> : <SsIcon id="add" />}
              </button>

              {composerMode && (
                <button
                  type="button"
                  className="agent-chip"
                  aria-label={`Limpar modo: ${composerMode}`}
                  onClick={() => setComposerMode(null)}
                >
                  <span>{composerMode}</span>
                  <span aria-hidden="true">×</span>
                </button>
              )}

              <input
                ref={promptInputRef}
                id="prompt"
                value={prompt}
                onChange={handlePromptChange}
                onKeyDown={handlePromptKeyDown}
                aria-label="Como podemos ajudar?"
                placeholder="Como podemos ajudar?"
                autoComplete="off"
              />

              <button
                type="button"
                className="sources"
                data-home-trigger
                aria-controls="sources-panel"
                aria-expanded={openPopover === 'sources'}
                onClick={(e) => toggleHomePopover('sources', e.currentTarget)}
              >
                <span>Adicionar fontes{dataSources.length > 0 ? ` (${dataSources.length})` : ''}</span>
                <SsIcon id="chevron" />
              </button>

              <button
                type="button"
                className={`composer-icon voice${isListening ? ' is-listening' : ''}`}
                aria-label="Entrada por voz"
                title={isListening ? 'Parar gravação' : 'Falar por voz'}
                onClick={handleToggleMic}
              >
                <SsIcon id="mic" />
              </button>

              <button
                type="submit"
                className="composer-icon send"
                aria-label="Enviar"
                title="Enviar"
                disabled={!prompt.trim() || isLaunchingStudio}
              >
                {isLaunchingStudio ? <Loader2 size={16} className="spin" /> : <SsIcon id="send" />}
              </button>
            </form>

            {openPopover === 'add' && (
              <section
                id="add-panel"
                className="floating-panel composer-panel add-panel"
                aria-label="Adicionar ao prompt"
                role="dialog"
              >
                {addView === 'main' && (
                  <>
                    <div className="panel-list">
                      <button type="button" onClick={() => selectModeAndPrompt('Elaborar briefing')}>
                        <SsIcon id="brief" style={{ color: '#6251af' }} />
                        <span>Elaborar briefing</span>
                      </button>
                      <button type="button" onClick={() => selectModeAndPrompt('Criar ativo')}>
                        <SsIcon id="image" style={{ color: '#3f7654' }} />
                        <span>Criar ativo</span>
                      </button>
                      <button type="button" onClick={() => selectModeAndPrompt('Insights')}>
                        <SsIcon id="inspiration" style={{ color: '#3973a3' }} />
                        <span>Insights</span>
                      </button>
                      <button type="button" onClick={() => selectModeAndPrompt('Gerar relatório')}>
                        <SsIcon id="performance" style={{ color: '#a66b33' }} />
                        <span>Gerar relatório</span>
                      </button>
                    </div>
                    <div className="panel-list">
                      <button type="button" onClick={() => fileInputRef.current?.click()}>
                        <SsIcon id="attachment" />
                        <span>Adicionar fotos e arquivos</span>
                      </button>
                      <button type="button" onClick={() => navigate('/library')}>
                        <SsIcon id="library" />
                        <span>Adicionar da Biblioteca</span>
                      </button>
                      <button type="button" onClick={() => setAddView('brand')}>
                        <SsIcon id="brain" />
                        <span>Referenciar Brand Kit</span>
                        <span className="row-arrow">›</span>
                      </button>
                      <button type="button" onClick={() => setAddView('people')}>
                        <span className="row-icon" aria-hidden="true">@</span>
                        <span>Referenciar projetos e pessoas</span>
                        <span className="row-arrow">›</span>
                      </button>
                    </div>
                  </>
                )}

                {addView === 'brand' && (
                  <div className="reference-view">
                    <header className="panel-header">
                      <button type="button" className="panel-icon" onClick={() => setAddView('main')} aria-label="Voltar">←</button>
                      <h2>Referenciar Brand Kit</h2>
                      <button type="button" onClick={() => navigate('/brand-kit')}>Gerenciar</button>
                    </header>
                    <div className="panel-list">
                      {brands.length === 0 ? (
                        <button type="button" onClick={() => navigate('/brand-kit')}>
                          <span>Configurar marca no Brand Kit</span>
                        </button>
                      ) : (
                        brands.map((brand) => (
                          <button
                            key={brand.id}
                            type="button"
                            onClick={() => appendReferenceToPrompt(`[Marca: ${brand.name}]`)}
                          >
                            <span style={{ width: 10, height: 10, borderRadius: 3, background: brand.color }} />
                            <span>{brand.name}</span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {addView === 'people' && (
                  <div className="reference-view">
                    <header className="panel-header">
                      <button type="button" className="panel-icon" onClick={() => setAddView('main')} aria-label="Voltar">←</button>
                      <h2>Referenciar projetos e pessoas</h2>
                    </header>
                    <div className="panel-list">
                      {projects.length > 0 && <small className="reference-label">Projetos</small>}
                      {projects.slice(0, 4).map((proj) => (
                        <button
                          key={proj.id}
                          type="button"
                          onClick={() => {
                            setLinkedRefProjectId(proj.id)
                            appendReferenceToPrompt(`@${proj.name}`)
                          }}
                        >
                          <SsIcon id="projects" />
                          <span>{proj.name}</span>
                        </button>
                      ))}
                      {members.length > 0 && <small className="reference-label">Pessoas</small>}
                      {members.slice(0, 4).map((member) => (
                        <button
                          key={member.id}
                          type="button"
                          onClick={() => appendReferenceToPrompt(`@${member.name}`)}
                        >
                          <span className="person-mark" aria-hidden="true">{member.avatarInitials || member.name[0]}</span>
                          <span>{member.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            )}

            {openPopover === 'sources' && (
              <section
                id="sources-panel"
                className="floating-panel composer-panel sources-panel"
                aria-label="Fontes de dados"
                role="dialog"
              >
                <header>
                  <strong>Fontes de dados</strong>
                  <button type="button" className="quiet-button" onClick={() => navigate('/conta?tab=fontes')}>
                    Gerenciar ↗
                  </button>
                </header>
                <div className="sources-body">
                  {dataSources.length === 0 ? (
                    <>
                      <p>Nenhuma fonte de dados conectada ainda.</p>
                      <button type="button" className="outline-pill" onClick={() => navigate('/conta?tab=fontes')}>
                        Adicionar fonte de dados
                      </button>
                    </>
                  ) : (
                    <div className="panel-list">
                      {dataSources.map((src) => (
                        <button key={src.id} type="button" onClick={() => appendReferenceToPrompt(`[Fonte: ${src.label}]`)}>
                          <span>{src.label}</span>
                          <small style={{ marginLeft: 'auto' }}>{src.provider}</small>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            )}

            {mentionMatch && mentionCandidates.length > 0 && (
              <div className="prompt-mention-popover" role="listbox" aria-label="Projetos para referenciar">
                <div className="prompt-mention-popover__header">
                  <span>Referenciar projeto no texto</span>
                  <small>Enter para inserir</small>
                </div>
                {mentionCandidates.map((proj, idx) => (
                  <button
                    type="button"
                    key={proj.id}
                    className={`prompt-mention-item ${idx === mentionIndex ? 'is-highlighted' : ''}`}
                    onMouseDown={(e) => {
                      e.preventDefault()
                      insertProjectMention(proj)
                    }}
                  >
                    <SsIcon id="projects" />
                    <div>
                      <strong>{proj.name}</strong>
                      <small>{proj.service}</small>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            hidden
            onChange={(e) => {
              const files = Array.from(e.target.files || [])
              if (files.length > 0) {
                setAttachedFileNames((prev) => [...prev, ...files.map((f) => f.name)])
                notify(`${files.length} arquivo(s) selecionado(s).`)
              }
              e.target.value = ''
            }}
          />

          {attachedFileNames.length > 0 && (
            <div className="attachment-status" aria-live="polite">
              {attachedFileNames.map((fileName, idx) => (
                <span key={`${fileName}-${idx}`} className="attachment-pill">
                  <SsIcon id="attachment" />
                  <span>{fileName}</span>
                  <button
                    type="button"
                    aria-label={`Remover ${fileName}`}
                    onClick={() => setAttachedFileNames((curr) => curr.filter((_, i) => i !== idx))}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}

          {isLaunchingStudio && (
            <div className="attachment-status" role="status">
              <span className="attachment-pill">
                <Loader2 size={13} className="spin" />
                <span>{launchStatusText}</span>
              </span>
            </div>
          )}

          <div className="quick-start-area">
            <div className="quick-starts" role="group" aria-label="Início rápido">
              <button
                type="button"
                data-home-trigger
                aria-controls="create-panel"
                aria-expanded={openPopover === 'create'}
                onClick={(e) => toggleHomePopover('create', e.currentTarget)}
              >
                <SsIcon id="create" />
                <span>Criar</span>
              </button>
              <button
                type="button"
                data-home-trigger
                aria-controls="brief-panel"
                aria-expanded={openPopover === 'brief'}
                onClick={(e) => toggleHomePopover('brief', e.currentTarget)}
              >
                <SsIcon id="brief" />
                <span>Briefing</span>
              </button>
              <button
                type="button"
                data-home-trigger
                aria-controls="analyze-panel"
                aria-expanded={openPopover === 'analyze'}
                onClick={(e) => toggleHomePopover('analyze', e.currentTarget)}
              >
                <SsIcon id="performance" />
                <span>Analisar</span>
              </button>
            </div>

            {openPopover === 'create' && (
              <section id="create-panel" className="floating-panel quick-panel" aria-label="Criar" role="dialog">
                <header className="panel-header">
                  <h2><SsIcon id="create" /> Criar</h2>
                  <button type="button" className="panel-icon" onClick={() => setOpenPopover(null)} aria-label="Fechar Criar">×</button>
                </header>
                <div className="panel-list create-list">
                  <button type="button" onClick={() => selectModeAndPrompt('Criar ativo', 'Gerar imagens alinhadas à marca para campanha')}>
                    <span className="suggestion-icon image-tint"><SsIcon id="image" /></span>
                    <span>
                      Gerar imagens alinhadas à marca
                      <small>Fotos de produto e estilo com a identidade do Brand Kit.</small>
                    </span>
                  </button>
                  <button type="button" onClick={() => selectModeAndPrompt('Gerar relatório', 'Analisar performance de anúncios e criativos')}>
                    <span className="suggestion-icon report-tint"><SsIcon id="performance" /></span>
                    <span>
                      Analisar performance de anúncios
                      <small>O que está convertendo, fadiga criativa e próximos passos.</small>
                    </span>
                  </button>
                  <button type="button" onClick={() => selectModeAndPrompt('Insights', 'Pesquisar referências e oportunidades do mercado')}>
                    <span className="suggestion-icon"><SsIcon id="search" /></span>
                    <span>
                      Pesquisar referências do mercado
                      <small>O que concorrentes estão veiculando e lacunas para explorar.</small>
                    </span>
                  </button>
                </div>
              </section>
            )}

            {openPopover === 'brief' && (
              <section id="brief-panel" className="floating-panel quick-panel brief-panel-catalog" aria-label="Briefing" role="dialog">
                <header className="panel-header">
                  <h2>
                    <SsIcon id="brief" /> Briefing
                    {visibleCatalogProducts.length > 0 && (
                      <small style={{ marginLeft: 6, fontWeight: 400, opacity: 0.65 }}>
                        ({filteredBriefProducts.length} serviços)
                      </small>
                    )}
                  </h2>
                  <div className="brief-controls">
                    <span className="brief-pages" aria-live="polite">
                      {safeBriefPage + 1}/{briefTotalPages}
                    </span>
                    <button type="button" className="panel-icon" disabled={safeBriefPage === 0} aria-label="Serviços anteriores" onClick={() => setBriefPage((p) => Math.max(0, p - 1))}>‹</button>
                    <button type="button" className="panel-icon" disabled={safeBriefPage >= briefTotalPages - 1} aria-label="Próximos serviços" onClick={() => setBriefPage((p) => Math.min(briefTotalPages - 1, p + 1))}>›</button>
                    <button type="button" className="panel-icon" onClick={() => setOpenPopover(null)} aria-label="Fechar Briefing">×</button>
                  </div>
                </header>
                {visibleCatalogProducts.length > 0 && (
                  <div className="brief-search-bar">
                    <input
                      type="search"
                      value={briefSearch}
                      onChange={(e) => {
                        setBriefSearch(e.target.value)
                        setBriefPage(0)
                      }}
                      placeholder={`Buscar entre ${visibleCatalogProducts.length} serviços do catálogo Allyo...`}
                      aria-label="Buscar serviço do catálogo"
                    />
                    <button type="button" className="quiet-button" onClick={() => navigate('/novo-projeto')}>
                      Catálogo completo ↗
                    </button>
                  </div>
                )}
                <div className="brief-services">
                  {visibleCatalogProducts.length > 0 ? (
                    visibleBriefProducts.length === 0 ? (
                      <p className="brief-empty-note">Nenhum serviço encontrado para "{briefSearch}".</p>
                    ) : (
                      visibleBriefProducts.map((product, idx) => {
                        const visual = visualForCatalogProduct(product, idx)
                        return (
                          <button
                            key={product.code}
                            type="button"
                            className="brief-service"
                            title={`${product.name} · ${formatCatalogCredit(product.credits.original)} cr`}
                            onClick={() => handleStartLiveProductInAI(product)}
                          >
                            <span className="brief-thumb" style={{ backgroundColor: visual.color }}>
                              {visual.imageUrl ? (
                                <img src={visual.imageUrl} alt="" className="brief-thumb-cover" />
                              ) : (
                                <img src={visual.fallbackAsset} alt="" />
                              )}
                              <span className="brief-thumb-credit">{formatCatalogCredit(product.credits.original)} cr</span>
                            </span>
                            <span className="brief-label">{product.name}</span>
                            <span className="brief-sublabel">{product.category}</span>
                          </button>
                        )
                      })
                    )
                  ) : (
                    visibleBriefServices.map((srv) => (
                      <button key={srv.slug} type="button" className="brief-service" onClick={() => handleStartCatalogService(srv)}>
                        <span className="brief-thumb" style={{ backgroundColor: srv.color }}>
                          <img src={`/superside-assets/${srv.slug}.webp`} alt="" />
                        </span>
                        <span className="brief-label">{srv.title}</span>
                      </button>
                    ))
                  )}
                </div>
              </section>
            )}

            {openPopover === 'analyze' && (
              <section id="analyze-panel" className="floating-panel quick-panel" aria-label="Analisar" role="dialog">
                <header className="panel-header">
                  <h2><SsIcon id="performance" /> Analisar</h2>
                  <button type="button" className="panel-icon" onClick={() => setOpenPopover(null)} aria-label="Fechar Analisar">×</button>
                </header>
                <div className="panel-list analyze-list" aria-label="Perguntas sobre resultados">
                  {[
                    'O que aconteceu nas campanhas nos últimos 30 dias?',
                    'Quais criativos estão com sinais de fadiga?',
                    'Mostrar os 5 criativos com melhor desempenho',
                    'Quais projetos e campanhas precisam de ajuste agora?',
                  ].map((question) => (
                    <button key={question} type="button" onClick={() => selectModeAndPrompt('Gerar relatório', question)}>
                      {question}
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>

        <small className="ss-hero-credit">Allyo Creative · Espaço de Criação</small>
      </section>

      <section
        className="ss-reports"
        aria-labelledby="reports-title"
        style={{ '--report-accent': reportBannerColor } as React.CSSProperties}
      >
        <h2 id="reports-title" className="ss-reports-heading">Últimos relatórios</h2>
        <article>
          <button type="button" className="ss-report-card market" onClick={() => navigate('/loops')}>
            <span className="ss-report-header">
              <span className="ss-report-title">Relatório Automático de Mercado e Concorrentes</span>
              <span className="ss-report-time">Loop ativo</span>
            </span>
            <span className="ss-report-art" aria-hidden="true">
              <span className="ss-papers">
                <span className="ss-paper"><i /><i /><i /></span>
                <span className="ss-paper"><i /><i /><i /><i /></span>
                <span className="ss-paper"><i /></span>
              </span>
            </span>
          </button>
          <div className="ss-report-footer">
            <span className="ss-report-mark"><SsIcon id="globe" /></span>
            <span className="ss-report-status">
              <strong>Pesquisa de mercado</strong>
              <small>Configure um Loop recorrente ou gere seu briefing</small>
            </span>
            <button type="button" onClick={() => navigate('/library?tab=reports')}>Ver todos</button>
          </div>
        </article>

        <article>
          <div className="ss-report-card">
            <div className="ss-report-header">
              <span className="ss-report-title">Performance</span>
              {dataSources.length === 0 && (
                <span className="ss-lock" aria-label="Requer conexão"><SsIcon id="lock" /></span>
              )}
            </div>
            <button type="button" className="ss-connect" onClick={() => navigate('/conta?tab=fontes')}>
              {dataSources.length === 0 ? 'Conectar fontes de dados' : `${dataSources.length} fonte(s) conectada(s)`}
            </button>
            <div className="ss-report-art" aria-hidden="true">
              <svg viewBox="0 0 300 120" preserveAspectRatio="none" className="ss-chart">
                <line x1="0" x2="300" y1="30" y2="30" className="ss-chart-grid" />
                <line x1="0" x2="300" y1="60" y2="60" className="ss-chart-grid" />
                <line x1="0" x2="300" y1="90" y2="90" className="ss-chart-grid" />
                <path
                  d="M0,96 C21,96 21,88 43,88 C64,88 64,92 86,92 C107,92 107,72 129,72 C150,72 150,68 171,68 C193,68 193,56 214,56 C236,56 236,44 257,44 C279,44 279,16 300,16 L300,120 L0,120 Z"
                  className="ss-chart-area"
                />
                <path
                  d="M0,96 C21,96 21,88 43,88 C64,88 64,92 86,92 C107,92 107,72 129,72 C150,72 150,68 171,68 C193,68 193,56 214,56 C236,56 236,44 257,44 C279,44 279,16 300,16"
                  vectorEffect="non-scaling-stroke"
                  className="ss-chart-line"
                />
              </svg>
              <span className="ss-chart-marker"><SsIcon id="performance" /></span>
            </div>
          </div>
          <div className="ss-report-footer">
            <span className="ss-report-mark muted"><SsIcon id="performance" /></span>
            <span className="ss-report-status">
              <strong>Performance</strong>
              <small>{dataSources.length === 0 ? 'Precisa de uma fonte de dados' : 'Métricas e relatórios ativos'}</small>
            </span>
            <button type="button" onClick={() => navigate('/performance?exemplo=1')}>Ver exemplo</button>
          </div>
        </article>
      </section>

      <section className="ss-services" aria-labelledby="services-title">
        <div className="ss-services-header-row">
          <h2 id="services-title">Crie com a Allyo</h2>
          <div className="ss-services-toolbar">
            <input
              type="search"
              className="ss-services-search"
              value={catalogSearch}
              onChange={(e) => setCatalogSearch(e.target.value)}
              placeholder={`Buscar nos ${visibleCatalogProducts.length || 97} serviços...`}
              aria-label="Buscar serviço na seção Crie com a Allyo"
            />
            <button type="button" className="outline-pill" onClick={() => navigate('/novo-projeto')}>
              Ver catálogo completo ({visibleCatalogProducts.length || 97}) ↗
            </button>
          </div>
        </div>
        <div className="ss-services-layout">
          <div className="ss-offer">
            <h3>Seus créditos, nossa execução criativa</h3>
            <p>Todo o catálogo Allyo disponível sob demanda: do briefing ao arquivo final com sua equipe dedicada.</p>
          </div>
          <div className="ss-catalog">
            <div className="ss-categories" role="tablist" aria-label="Categorias de serviços">
              {catalogCategoryTabs.length > 0 ? (
                catalogCategoryTabs.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={!catalogSearch.trim() && activeCatalogCategory === tab.key}
                    onClick={() => {
                      setCatalogSearch('')
                      setActiveCatalogCategory(tab.key)
                      setShowAllInCategory(false)
                    }}
                  >
                    {tab.label} <small style={{ opacity: 0.65 }}>({tab.count})</small>
                  </button>
                ))
              ) : (
                SERVICE_CATEGORY_TABS.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={false}
                    onClick={() => navigate('/novo-projeto')}
                  >
                    {tab.label}
                  </button>
                ))
              )}
            </div>
            <div className="ss-service-panel" role="tabpanel">
              {visibleCatalogProducts.length > 0 ? (
                <>
                  {displayedSectionProducts.length === 0 ? (
                    <p className="ss-services-empty">Nenhum serviço encontrado para "{catalogSearch}".</p>
                  ) : (
                    <ul className="ss-service-cards ss-service-cards--catalog">
                      {displayedSectionProducts.map((product, idx) => {
                        const visual = visualForCatalogProduct(product, idx)
                        const mediaSrc = visual.imageUrl || visual.fallbackAsset
                        const isVideo = isVideoCatalogUrl(visual.imageUrl)
                        return (
                          <li key={product.code}>
                            <button
                              type="button"
                              className="ss-service-card has-photo"
                              style={{ backgroundColor: visual.color }}
                              aria-label={`Solicitar ${product.name}, ${formatCatalogCredit(product.credits.original)} créditos`}
                              onClick={() => handleOpenLiveProductForm(product)}
                            >
                              {isVideo ? (
                                <video
                                  src={visual.imageUrl!}
                                  autoPlay
                                  loop
                                  muted
                                  playsInline
                                  className="ss-service-card-photo"
                                />
                              ) : (
                                <img src={mediaSrc} alt="" className="ss-service-card-photo" />
                              )}
                              <span className="ss-service-caption">
                                <strong>{product.name}</strong>
                                <span className="ss-service-price">
                                  {formatCatalogCredit(product.credits.original)} cr · {product.billing.label || product.billing.unit || 'por entrega'}
                                </span>
                              </span>
                              <span className="ss-service-brief" aria-hidden="true">Solicitar</span>
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                  {!catalogSearch.trim() && filteredSectionProducts.length > 6 && (
                    <div className="ss-services-more">
                      <button
                        type="button"
                        className="outline-pill"
                        onClick={() => setShowAllInCategory((curr) => !curr)}
                      >
                        {showAllInCategory
                          ? `Mostrar menos de ${activeCatalogCategory}`
                          : `Ver todos os ${filteredSectionProducts.length} serviços de ${activeCatalogCategory}`}
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <ul className="ss-service-cards" data-category="social">
                  {SERVICE_CATALOG.social.map((service) => (
                    <li key={service.slug}>
                      <button
                        type="button"
                        className={`ss-service-card${service.darkInk ? ' dark-ink' : ''}`}
                        style={{ backgroundColor: service.color }}
                        aria-label={`Briefing de ${service.title}, ${resolveCredits(service)} créditos`}
                        onClick={() => handleStartCatalogService(service)}
                      >
                        <img
                          src={`/superside-assets/${service.slug}.webp`}
                          alt=""
                          style={{ height: `${service.zoom * 100}%`, top: `${service.shift}%` }}
                        />
                        <span className="ss-service-caption">
                          <strong>{service.title}</strong>
                          <span className="ss-service-price">{resolveCredits(service)} cr · {service.detail}</span>
                        </span>
                        <span className="ss-service-brief" aria-hidden="true">Briefing</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

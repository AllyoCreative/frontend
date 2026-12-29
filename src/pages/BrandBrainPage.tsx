import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileCode2,
  FileText,
  Folder,
  Globe,
  Image as ImageIcon,
  Info,
  Layers,
  LayoutGrid,
  Link2,
  List,
  ListFilter,
  Loader2,
  MessageSquareText,
  Minus,
  MoreHorizontal,
  MousePointerClick,
  Palette,
  PanelLeft,
  Pencil,
  PenTool,
  Plus,
  Share2,
  Sparkles,
  SwatchBook,
  Trash2,
  Type,
  Upload,
  Users,
  X,
} from 'lucide-react'
import { useApp } from '../AppContext'
import { SsIcon } from '../components/SupersideIcons'
import { api, type BrandBrainKit } from '../services/api'

type DesignSectionId =
  | 'logo'
  | 'logoUsage'
  | 'colours'
  | 'colourPairing'
  | 'typography'
  | 'iconography'
  | 'illustrations'
  | 'buttons'

type StrategySectionId =
  | 'brandStrategy'
  | 'products'
  | 'toneOfVoice'
  | 'audiences'
  | 'proofPoints'

type ActiveSectionId = DesignSectionId | StrategySectionId | 'files'
type DetailTab = 'design' | 'strategy' | 'files'
type OverviewSort = 'updated' | 'name'

const DESIGN_SECTIONS: Array<{ id: DesignSectionId; label: string; icon: typeof ImageIcon; partial?: boolean }> = [
  { id: 'logo', label: 'Logo', icon: ImageIcon },
  { id: 'logoUsage', label: 'Uso do logo', icon: PenTool, partial: true },
  { id: 'colours', label: 'Cores', icon: Palette },
  { id: 'colourPairing', label: 'Combinações de cor', icon: SwatchBook },
  { id: 'typography', label: 'Tipografia', icon: Type },
  { id: 'iconography', label: 'Iconografia', icon: Sparkles },
  { id: 'illustrations', label: 'Ilustrações', icon: FileCode2 },
  { id: 'buttons', label: 'Botões', icon: MousePointerClick },
]

const STRATEGY_SECTIONS: Array<{ id: StrategySectionId; label: string; icon: typeof Compass }> = [
  { id: 'brandStrategy', label: 'Estratégia de marca', icon: Compass },
  { id: 'products', label: 'Produtos e arquitetura', icon: Layers },
  { id: 'toneOfVoice', label: 'Tom de voz', icon: MessageSquareText },
  { id: 'audiences', label: 'Públicos', icon: Users },
  { id: 'proofPoints', label: 'Provas e diferenciais', icon: Award },
]

function relativeUpdated(iso?: string | null) {
  if (!iso) return 'Atualizado recentemente'
  const diffDays = Math.floor((Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60 * 24))
  if (diffDays <= 0) return 'Atualizado hoje'
  if (diffDays === 1) return 'Atualizado ontem'
  if (diffDays < 7) return `Atualizado há ${diffDays} dias`
  if (diffDays < 14) return 'Atualizado na semana passada'
  return `Atualizado em ${new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}`
}

function buildColorScale(hex: string): string[] {
  const [r, g, b] = hexToRgb(hex)
  const mix = (tr: number, tg: number, tb: number, t: number) => {
    const nr = Math.round(r + (tr - r) * t)
    const ng = Math.round(g + (tg - g) * t)
    const nb = Math.round(b + (tb - b) * t)
    return `#${[nr, ng, nb].map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('').toUpperCase()}`
  }
  return [
    mix(255, 255, 255, 0.9),
    mix(255, 255, 255, 0.74),
    mix(255, 255, 255, 0.54),
    mix(255, 255, 255, 0.34),
    mix(255, 255, 255, 0.16),
    mix(r, g, b, 0),
    mix(0, 0, 0, 0.16),
    mix(0, 0, 0, 0.34),
    mix(0, 0, 0, 0.54),
    mix(0, 0, 0, 0.72),
  ]
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim()
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0').slice(0, 6)
  const num = parseInt(full, 16)
  if (Number.isNaN(num)) return [23, 37, 214]
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255]
}

function relativeLuminance(hex: string) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrastRatio(hex1: string, hex2: string) {
  const l1 = relativeLuminance(hex1)
  const l2 = relativeLuminance(hex2)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

function autoTextColor(bgHex: string) {
  return relativeLuminance(bgHex) > 0.45 ? '#16211c' : '#ffffff'
}

function buildSectionMarkdown(kit: BrandBrainKit, sectionId: ActiveSectionId): string {
  const p = kit.profile
  const la = p.logoAssets
  switch (sectionId) {
    case 'logo':
      return `variants:\n  - id: symbol-primary\n    name: "${kit.name} symbol"\n    type: symbol\n    file: "${la?.symbolPrimaryUrl || p.logoUrl || ''}"\n    background: '#ECF1F3'\n  - id: symbol-white\n    name: "${kit.name} symbol, white"\n    type: symbol\n    file: "${la?.symbolWhiteUrl || ''}"\n    background: '${p.primaryColor}'\n  - id: lockup-primary\n    name: "${kit.name} lockup"\n    type: lockup\n    file: "${la?.lockupPrimaryUrl || ''}"\n    background: '#ECF1F3'\n  - id: lockup-white\n    name: "${kit.name} lockup, white"\n    type: lockup\n    file: "${la?.lockupWhiteUrl || ''}"\n    background: '#06074C'\n`
    case 'logoUsage':
      return `clearSpace: "${p.logoUsage.clearSpace}"\ndos:\n${p.logoUsage.dos.map((d) => `  - "${d}"`).join('\n')}\ndonts:\n${p.logoUsage.donts.map((d) => `  - "${d}"`).join('\n')}\n`
    case 'colours':
      return `colors:\n${p.palette.map((c) => `  - { name: "${c.name}", hex: "${c.hex.toUpperCase()}", rgb: [${hexToRgb(c.hex).join(', ')}], group: "${c.group || 'brand'}", role: "${c.role}" }`).join('\n')}\n`
    case 'colourPairing':
      return `pairs:\n${p.colourPairing.map((c) => `  - { name: "${c.name}", background: "${c.background}", foreground: "${c.foreground}", accent: "${c.accent}", usage: "${c.usage}" }`).join('\n')}\n`
    case 'typography':
      return `families:\n${p.fonts.map((f) => `  - name: "${f.name}"\n    role: "${f.role}"${f.files?.length ? `\n    files:\n${f.files.map((ff) => `      - "${ff.filename}"`).join('\n')}` : ''}`).join('\n')}\n`
    case 'iconography':
      return `style: "${p.iconography.style}"\nstroke: "${p.iconography.stroke}"\nguidelines:\n${p.iconography.guidelines.map((g) => `  - "${g}"`).join('\n')}\n`
    case 'illustrations':
      return `style: "${p.illustrations.style}"\nguidelines:\n${p.illustrations.guidelines.map((g) => `  - "${g}"`).join('\n')}\n`
    case 'buttons':
      return `buttons:\n${p.buttons.map((b) => `  - { label: "${b.label}", variant: "${b.variant}", background: "${b.bg}", color: "${b.color}", radius: "${b.radius}" }`).join('\n')}\n`
    case 'brandStrategy':
      return `positioning: "${p.strategy.brandStrategy.positioning}"\ncategory: "${p.strategy.brandStrategy.category || ''}"\nmission: "${p.strategy.brandStrategy.mission}"\npillars:\n${p.strategy.brandStrategy.pillars.map((x) => `  - "${x}"`).join('\n')}\n`
    case 'products':
      return `services:\n${p.strategy.products.map((pr) => `  - name: "${pr.name}"\n    description: "${pr.description}"`).join('\n')}${p.strategy.surfaces?.length ? `\nsurfaces:\n${p.strategy.surfaces.map((s) => `  - "${s}"`).join('\n')}` : ''}\n`
    case 'toneOfVoice':
      return `traits: [${(p.strategy.toneOfVoice.traits || []).map((t) => `"${t}"`).join(', ')}]\nsummary: "${p.strategy.toneOfVoice.summary}"\nprinciples:\n${p.strategy.toneOfVoice.principles.map((pr) => `  - title: "${pr.title}"\n    detail: "${pr.detail}"`).join('\n')}\n`
    case 'audiences':
      return `audiences:\n${p.strategy.audiences.map((a) => `  - segment: "${a.segment}"\n    pain: "${a.pain}"\n    message: "${a.message}"`).join('\n')}\n`
    case 'proofPoints':
      return `stats:\n${p.strategy.proofPoints.map((pp) => `  - { value: "${pp.value}", label: "${pp.label}", status: "${pp.status || 'verified'}", context: "${pp.context}" }`).join('\n')}${p.strategy.clients?.length ? `\nclients: [${p.strategy.clients.map((c) => `"${c}"`).join(', ')}]` : ''}\n`
    default:
      return `brand: "${kit.name}"\ndescription: "${kit.description}"\n`
  }
}

function isImageAssetName(name: string, contentType?: string) {
  if (contentType && contentType.startsWith('image/')) return true
  return /\.(svg|png|jpe?g|webp|gif|ico)$/i.test(name)
}

function isLightColoredAsset(name: string) {
  return /white|branc|negativ|invers|light/i.test(name)
}

function formatFileSizeKb(bytes?: number) {
  if (!bytes || bytes <= 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function buildFullKitMarkdown(kit: BrandBrainKit): string {
  const allIds: ActiveSectionId[] = [
    ...DESIGN_SECTIONS.map((s) => s.id),
    ...STRATEGY_SECTIONS.map((s) => s.id),
  ]
  return `# Brand Brain — ${kit.name}\n\n${kit.profile.websiteUrl ? `Site: ${kit.profile.websiteUrl}\n\n` : ''}${allIds
    .map((id) => buildSectionMarkdown(kit, id))
    .join('\n---\n\n')}`
}

function downloadMarkdown(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

function isTransparentFriendlyImage(url?: string | null) {
  if (!url) return false
  const clean = url.split('?')[0].toLowerCase()
  return !/\.(jpe?g|bmp)$/.test(clean)
}

export function BrandBrainPage() {
  const { notify } = useApp()
  const [searchParams, setSearchParams] = useSearchParams()
  const [lightboxItems, setLightboxItems] = useState<Array<{ name: string; url: string; darkBg?: boolean }>>([])
  const [lightboxIdx, setLightboxIdx] = useState<number>(-1)
  const [lightboxZoom, setLightboxZoom] = useState<number>(100)

  const openAssetLightbox = (items: Array<{ name: string; url: string; darkBg?: boolean }>, index: number) => {
    if (!items[index]) return
    setLightboxItems(items)
    setLightboxIdx(index)
    setLightboxZoom(100)
  }

  useEffect(() => {
    if (lightboxIdx < 0) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(-1)
      else if (e.key === 'ArrowRight') setLightboxIdx((i) => Math.min(lightboxItems.length - 1, i + 1))
      else if (e.key === 'ArrowLeft') setLightboxIdx((i) => Math.max(0, i - 1))
      else if (e.key === '+' || e.key === '=') setLightboxZoom((z) => Math.min(400, z + 25))
      else if (e.key === '-') setLightboxZoom((z) => Math.max(50, z - 25))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lightboxIdx, lightboxItems.length])

  const [kits, setKits] = useState<BrandBrainKit[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshTick, setRefreshTick] = useState(0)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [overviewSort, setOverviewSort] = useState<OverviewSort>('updated')
  const [sortMenuOpen, setSortMenuOpen] = useState(false)

  const [selectedKitId, setSelectedKitId] = useState<string | null>(() => searchParams.get('kit'))
  const [activeTab, setActiveTab] = useState<DetailTab>('design')
  const [activeSection, setActiveSection] = useState<ActiveSectionId>('logo')
  const [codeModeMap, setCodeModeMap] = useState<Record<string, boolean>>({})
  const [openCardMenuId, setOpenCardMenuId] = useState<string | null>(null)
  const [copiedHex, setCopiedHex] = useState<string | null>(null)
  const [uploadingFolderId, setUploadingFolderId] = useState<string | null>(null)

  // Modal state for New / Update Brand Kit
  const [kitModalMode, setKitModalMode] = useState<'new' | 'update' | null>(null)
  const [formWebsite, setFormWebsite] = useState('')
  const [guidelineFiles, setGuidelineFiles] = useState<File[]>([])
  const [submittingKit, setSubmittingKit] = useState(false)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const guidelineInputRef = useRef<HTMLInputElement | null>(null)
  const uploadTargetFolderRef = useRef<string | null>(null)
  const mainScrollRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    let active = true
    api.getBrandBrainKits()
      .then((res) => {
        if (!active) return
        setKits(res.kits || [])
        setLoading(false)
      })
      .catch(() => {
        if (!active) return
        setKits([])
        setLoading(false)
      })
    return () => { active = false }
  }, [refreshTick])

  useEffect(() => {
    const closeMenus = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      if (!target?.closest('.ss-bb-menu-anchor')) {
        setOpenCardMenuId(null)
        setSortMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', closeMenus)
    return () => document.removeEventListener('mousedown', closeMenus)
  }, [])

  const sortedKits = useMemo(() => {
    const copy = [...kits]
    if (overviewSort === 'name') {
      return copy.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    }
    return copy.sort((a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime())
  }, [kits, overviewSort])

  const selectedKit = useMemo(
    () => kits.find((k) => k.id === selectedKitId) || null,
    [kits, selectedKitId],
  )

  useEffect(() => {
    if (!selectedKit || activeTab === 'files') return
    const root = mainScrollRef.current
    if (!root) return
    const sectionIds = activeTab === 'design'
      ? DESIGN_SECTIONS.map((s) => s.id)
      : STRATEGY_SECTIONS.map((s) => s.id)
    const elements = sectionIds
      .map((id) => document.getElementById(`bb-sec-${id}`))
      .filter((el): el is HTMLElement => Boolean(el))
    if (elements.length === 0) return

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) {
          const id = visible[0].target.id.replace(/^bb-sec-/, '') as ActiveSectionId
          setActiveSection(id)
        }
      },
      { root, rootMargin: '-80px 0px -65% 0px', threshold: 0.05 },
    )
    for (const el of elements) observer.observe(el)
    return () => observer.disconnect()
  }, [selectedKit, activeTab])

  const openKit = (kitId: string | null) => {
    setSelectedKitId(kitId)
    setActiveTab('design')
    setActiveSection('logo')
    setCodeModeMap({})
    if (kitId) setSearchParams({ kit: kitId }, { replace: true })
    else setSearchParams({}, { replace: true })
  }

  const jumpToSection = (sectionId: ActiveSectionId) => {
    setActiveSection(sectionId)
    if (sectionId === 'files') {
      setActiveTab('files')
      return
    }
    const isStrategy = STRATEGY_SECTIONS.some((s) => s.id === sectionId)
    setActiveTab(isStrategy ? 'strategy' : 'design')
    requestAnimationFrame(() => {
      document.getElementById(`bb-sec-${sectionId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  const openNewKitModal = () => {
    setFormWebsite('')
    setGuidelineFiles([])
    setKitModalMode('new')
  }

  const openUpdateKitModal = (kit: BrandBrainKit) => {
    setFormWebsite(kit.profile.websiteUrl || '')
    setGuidelineFiles([])
    setKitModalMode('update')
  }

  const hasBuildingKit = useMemo(
    () => kits.some((k) => k.profile.buildStatus === 'building'),
    [kits],
  )
  const prevBuildingIdsRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    const currentBuilding = new Set(kits.filter((k) => k.profile.buildStatus === 'building').map((k) => k.id))
    for (const prevId of prevBuildingIdsRef.current) {
      if (!currentBuilding.has(prevId)) {
        const finished = kits.find((k) => k.id === prevId)
        if (finished) notify(`Brand Kit "${finished.name}" pronto!`)
      }
    }
    prevBuildingIdsRef.current = currentBuilding
  }, [kits, notify])

  useEffect(() => {
    if (!hasBuildingKit) return
    const interval = window.setInterval(() => {
      api.getBrandBrainKits()
        .then((res) => {
          if (res.kits) setKits(res.kits)
        })
        .catch(() => {})
    }, 3500)
    return () => window.clearInterval(interval)
  }, [hasBuildingKit])

  const handleDeleteKit = async (kit: BrandBrainKit) => {
    setOpenCardMenuId(null)
    const confirmed = window.confirm(
      `Excluir o Brand Kit "${kit.name}"? Todos os arquivos e diretrizes salvos neste kit serão removidos.`,
    )
    if (!confirmed) return
    try {
      await api.deleteBrandBrainKit(kit.id)
      setKits((curr) => curr.filter((k) => k.id !== kit.id))
      if (selectedKitId === kit.id) openKit(null)
      notify(`Brand Kit "${kit.name}" excluído.`)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Não foi possível excluir o Brand Kit.')
    }
  }

  const handleSubmitKit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formWebsite.trim() && guidelineFiles.length === 0) return
    setSubmittingKit(true)
    try {
      const uploadedGuidelines: Array<{ name: string; fileKey: string; contentType?: string; sizeBytes?: number }> = []
      for (const file of guidelineFiles) {
        const up = await api.uploadFile(file, 'brand-kit')
        uploadedGuidelines.push({
          name: file.name,
          fileKey: up.fileKey,
          contentType: up.contentType || file.type || undefined,
          sizeBytes: up.sizeBytes || file.size,
        })
      }

      const created = await api.generateBrandBrainKit({
        brandId: kitModalMode === 'update' && selectedKit ? selectedKit.id : undefined,
        name: kitModalMode === 'update' && selectedKit ? selectedKit.name : undefined,
        websiteUrl: formWebsite.trim() || undefined,
        guidelineFiles: uploadedGuidelines.length > 0 ? uploadedGuidelines : undefined,
      })
      notify(
        `Construindo "${created.name}" em segundo plano — você pode continuar usando a plataforma normalmente!`,
      )
      setKitModalMode(null)
      setGuidelineFiles([])
      setRefreshTick((t) => t + 1)
      openKit(created.id)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Não foi possível salvar o Brand Kit.')
    } finally {
      setSubmittingKit(false)
    }
  }

  const handleUploadFileToFolder = async (files: FileList | null) => {
    const folderId = uploadTargetFolderRef.current || selectedKit?.folders?.[0]?.id
    if (!files || files.length === 0 || !folderId) return
    setUploadingFolderId(folderId)
    try {
      for (const file of Array.from(files)) {
        const uploaded = await api.uploadFile(file, 'brand-kit')
        const ext = file.name.match(/\.([a-z0-9]{2,5})$/i)?.[1]?.toUpperCase() || 'ARQUIVO'
        await api.addBrandKitResource({
          folderId,
          name: file.name,
          meta: ext,
          fileKey: uploaded.fileKey,
          contentType: uploaded.contentType || file.type || undefined,
          sizeBytes: uploaded.sizeBytes || file.size,
        })
      }
      notify(`${files.length} arquivo(s) adicionado(s) ao Brand Kit.`)
      setRefreshTick((t) => t + 1)
    } catch {
      notify('Não foi possível enviar o arquivo.')
    } finally {
      setUploadingFolderId(null)
      uploadTargetFolderRef.current = null
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const copyKitLink = (kit: BrandBrainKit) => {
    const url = `${window.location.origin}/brand-brain?kit=${encodeURIComponent(kit.id)}`
    void navigator.clipboard?.writeText(url)
    notify('Link do Brand Kit copiado!')
    setOpenCardMenuId(null)
  }

  const copyHex = (hex: string) => {
    void navigator.clipboard?.writeText(hex)
    setCopiedHex(hex)
    notify(`Cor ${hex.toUpperCase()} copiada!`)
    setTimeout(() => setCopiedHex((curr) => (curr === hex ? null : curr)), 1600)
  }

  const renderBrandCover = (kit: BrandBrainKit, size: 'card' | 'hero' | 'thumb' = 'card') => {
    const la = kit.profile.logoAssets
    const nativeWhite = la?.symbolWhiteUrl || la?.lockupWhiteUrl
    const primaryLogo = la?.lockupPrimaryUrl || la?.symbolPrimaryUrl || la?.appIconUrl || la?.faviconUrl || kit.profile.logoUrl
    const hasOwnBg = Boolean(la?.symbolHasOwnBackground || la?.lockupHasOwnBackground)
    const canInvertToWhite = !nativeWhite && !hasOwnBg && isTransparentFriendlyImage(primaryLogo)
    const imgSrc = nativeWhite || primaryLogo
    const useLightStage = Boolean(imgSrc && !nativeWhite && !canInvertToWhite)
    return (
      <div
        className={`ss-bb-cover is-${size}`}
        style={
          useLightStage
            ? { background: '#F4F6F5', border: '1px solid #E5E9E7' }
            : { background: kit.profile.primaryColor || kit.color || '#1A1FD3' }
        }
      >
        {imgSrc ? (
          <img
            src={imgSrc}
            alt={kit.name}
            className={`ss-bb-cover__img${canInvertToWhite ? ' is-auto-white' : ''}`}
          />
        ) : (
          <span className="ss-bb-cover__monogram">{kit.initials}</span>
        )}
      </div>
    )
  }

  const renderSectionChrome = (
    kit: BrandBrainKit,
    sectionId: DesignSectionId | StrategySectionId,
    title: string,
    partial: boolean | undefined,
    body: React.ReactNode,
  ) => {
    const isCode = Boolean(codeModeMap[sectionId])
    return (
      <section key={sectionId} id={`bb-sec-${sectionId}`} className="ss-bb-section-card">
        <header className="ss-bb-section-card__head">
          <div className="ss-bb-section-card__title">
            <h3>{title}</h3>
            <span className={`ss-bb-status-pill${partial ? ' is-partial' : ''}`}>
              {partial ? 'Parcial' : 'Completo'}
            </span>
          </div>
          <div className="ss-bb-section-card__tools">
            <button
              type="button"
              className="ss-bb-icon-plain"
              title="Copiar Markdown desta seção"
              onClick={() => {
                void navigator.clipboard?.writeText(buildSectionMarkdown(kit, sectionId))
                notify(`Markdown de "${title}" copiado!`)
              }}
            >
              <Copy size={14} />
            </button>
            <div className="ss-lib-view-switch" role="group" aria-label={`Modo visual ou código de ${title}`}>
              <button
                type="button"
                className={!isCode ? 'is-active' : ''}
                title="Visual"
                onClick={() => setCodeModeMap((m) => ({ ...m, [sectionId]: false }))}
              >
                <Eye size={13} />
              </button>
              <button
                type="button"
                className={isCode ? 'is-active' : ''}
                title="Código / Markdown"
                onClick={() => setCodeModeMap((m) => ({ ...m, [sectionId]: true }))}
              >
                <Code2 size={13} />
              </button>
            </div>
          </div>
        </header>

        {isCode ? (
          <pre className="ss-bb-md-view">
            <code>{buildSectionMarkdown(kit, sectionId)}</code>
          </pre>
        ) : (
          body
        )}
      </section>
    )
  }

  const renderDesignSections = (kit: BrandBrainKit) => {
    const p = kit.profile
    const logoFolder = kit.folders?.find((f) => /logo/i.test(f.name))
    const iconFolder = kit.folders?.find((f) => /[ií]con/i.test(f.name))
    const illusFolder = kit.folders?.find((f) => /ilustra/i.test(f.name))

    const la = p.logoAssets
    const symbolPrimary = la?.symbolPrimaryUrl || la?.faviconUrl || p.logoUrl
    const symbolWhite = la?.symbolWhiteUrl
    const canAutoWhiteSymbol = !symbolWhite && !la?.symbolHasOwnBackground && isTransparentFriendlyImage(symbolPrimary)
    const lockupPrimary = la?.lockupPrimaryUrl || p.logoUrl
    const lockupIsSameAsSymbol = Boolean(lockupPrimary && symbolPrimary && lockupPrimary === symbolPrimary)
    const lockupWhite = la?.lockupWhiteUrl || (lockupIsSameAsSymbol ? symbolWhite : undefined)
    const lockupHasBg = Boolean(la?.lockupHasOwnBackground || (lockupIsSameAsSymbol && la?.symbolHasOwnBackground))
    const canAutoWhiteLockup = !lockupWhite && !lockupHasBg && isTransparentFriendlyImage(lockupPrimary)

    // Palette for WCAG 2.1 contrast matrix (up to 6 core colors)
    const matrixColors = p.palette.slice(0, 6)
    const brandPalette = p.palette.filter((c) => !c.group || c.group === 'brand')
    const neutralPalette = p.palette.filter((c) => c.group === 'neutral')
    const surfaceAndOtherPalette = p.palette.filter((c) => c.group === 'surface' || c.group === 'other')

    return (
      <div className="ss-bb-stacked-sections">
        {/* 1. Logo */}
        {renderSectionChrome(
          kit,
          'logo',
          'Logo',
          false,
          <div className="ss-bb-section-stack">
            <div className="ss-bb-subblock">
              <h4>Símbolo {kit.name} <span>{symbolWhite || canAutoWhiteSymbol ? 2 : 1}</span></h4>
              <div className="ss-bb-logo-grid">
                <div className="ss-bb-logo-tile">
                  <div className="ss-bb-logo-tile__stage is-light is-symbol" style={{ color: p.primaryColor }}>
                    {symbolPrimary ? <img src={symbolPrimary} alt={kit.name} /> : <strong>{kit.initials}</strong>}
                  </div>
                  <footer>
                    <span>Principal</span>
                    {symbolPrimary ? (
                      <a href={symbolPrimary} download={`${kit.name.toLowerCase()}-symbol`} title="Baixar símbolo">
                        <Download size={13} />
                      </a>
                    ) : (
                      <button type="button" title="Baixar especificação" onClick={() => downloadMarkdown(`${kit.name}-logo.md`, buildSectionMarkdown(kit, 'logo'))}>
                        <Download size={13} />
                      </button>
                    )}
                  </footer>
                </div>
                {(symbolWhite || canAutoWhiteSymbol) && (
                  <div className="ss-bb-logo-tile">
                    <div className="ss-bb-logo-tile__stage is-symbol" style={{ background: p.primaryColor, color: '#ffffff' }}>
                      {symbolWhite ? (
                        <img src={symbolWhite} alt={`${kit.name} branco`} />
                      ) : (
                        <img src={symbolPrimary!} alt={`${kit.name} branco (sugestão)`} className="is-auto-white" />
                      )}
                    </div>
                    <footer>
                      <span>{symbolWhite ? 'Branco' : 'Branco (sugestão)'}</span>
                      {(symbolWhite || symbolPrimary) && (
                        <a href={symbolWhite || symbolPrimary!} download={`${kit.name.toLowerCase()}-symbol-white`} title="Baixar símbolo branco">
                          <Download size={13} />
                        </a>
                      )}
                    </footer>
                  </div>
                )}
              </div>
            </div>

            <div className="ss-bb-subblock">
              <h4>Lockups <span>{lockupWhite || canAutoWhiteLockup ? 2 : 1}</span></h4>
              <div className="ss-bb-logo-grid">
                <div className="ss-bb-logo-tile">
                  <div className="ss-bb-logo-tile__stage is-light is-lockup" style={{ color: p.primaryColor }}>
                    {lockupPrimary ? (
                      <img src={lockupPrimary} alt={`${kit.name} lockup claro`} />
                    ) : (
                      <span className="ss-bb-lockup-word">{kit.name}</span>
                    )}
                  </div>
                  <footer>
                    <span>Claro</span>
                    {lockupPrimary && (
                      <a href={lockupPrimary} download={`${kit.name.toLowerCase()}-lockup`} title="Baixar lockup claro">
                        <Download size={13} />
                      </a>
                    )}
                  </footer>
                </div>
                {(lockupWhite || canAutoWhiteLockup) && (
                  <div className="ss-bb-logo-tile">
                    <div className="ss-bb-logo-tile__stage is-dark is-lockup">
                      {lockupWhite ? (
                        <img src={lockupWhite} alt={`${kit.name} lockup escuro`} />
                      ) : (
                        <img src={lockupPrimary!} alt={`${kit.name} lockup escuro (sugestão)`} className="is-auto-white" />
                      )}
                    </div>
                    <footer>
                      <span>{lockupWhite ? 'Escuro' : 'Escuro (sugestão)'}</span>
                      {(lockupWhite || lockupPrimary) && (
                        <a href={lockupWhite || lockupPrimary!} download={`${kit.name.toLowerCase()}-lockup-white`} title="Baixar lockup escuro">
                          <Download size={13} />
                        </a>
                      )}
                    </footer>
                  </div>
                )}
              </div>
            </div>

            {(la?.appIconUrl || la?.faviconUrl) && (
              <div className="ss-bb-subblock">
                <h4>App icons & Favicons <span>{[la?.appIconUrl, la?.faviconUrl].filter(Boolean).length}</span></h4>
                <div className="ss-bb-logo-grid">
                  {la?.appIconUrl && (
                    <div className="ss-bb-logo-tile">
                      <div className="ss-bb-logo-tile__stage is-light">
                        <img src={la.appIconUrl} alt={`${kit.name} app icon`} />
                      </div>
                      <footer>
                        <span>App icon</span>
                        <a href={la.appIconUrl} download={`${kit.name.toLowerCase()}-app-icon`} title="Baixar app icon">
                          <Download size={13} />
                        </a>
                      </footer>
                    </div>
                  )}
                  {la?.faviconUrl && (
                    <div className="ss-bb-logo-tile">
                      <div className="ss-bb-logo-tile__stage is-light">
                        <img src={la.faviconUrl} alt={`${kit.name} favicon`} />
                      </div>
                      <footer>
                        <span>Favicon</span>
                        <a href={la.faviconUrl} download={`${kit.name.toLowerCase()}-favicon`} title="Baixar favicon">
                          <Download size={13} />
                        </a>
                      </footer>
                    </div>
                  )}
                </div>
              </div>
            )}

            {logoFolder && logoFolder.resources.length > 0 && (
              <div className="ss-bb-subblock">
                <h4>Arquivos de logo salvos <span>{logoFolder.resources.length}</span></h4>
                <div className="ss-bb-logo-grid">
                  {logoFolder.resources.map((res) => (
                    <div key={res.id} className="ss-bb-logo-tile">
                      <div className="ss-bb-logo-tile__stage is-light">
                        {res.fileUrl ? <img src={res.fileUrl} alt={res.name} /> : <FileText size={22} />}
                      </div>
                      <footer>
                        <span>{res.name}</span>
                        {res.fileUrl && <a href={res.fileUrl} download={res.name}><Download size={13} /></a>}
                      </footer>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>,
        )}

        {/* 2. Logo usage */}
        {renderSectionChrome(
          kit,
          'logoUsage',
          'Uso do logo',
          true,
          <div className="ss-bb-section-stack">
            <div className="ss-bb-subblock">
              <h4>Aplicação de cor</h4>
              <div className="ss-bb-logo-grid">
                <div className="ss-bb-usage-card">
                  <div className="ss-bb-usage-card__top" style={{ background: '#ECF1F3', color: p.primaryColor }}>
                    {lockupPrimary ? (
                      <img src={lockupPrimary} alt={kit.name} style={{ maxHeight: 42, maxWidth: '75%', objectFit: 'contain' }} />
                    ) : (
                      <span className="ss-bb-lockup-word">{kit.name.toLowerCase()}</span>
                    )}
                  </div>
                  <div className="ss-bb-usage-card__bot">
                    <strong>Principal sobre fundo claro</strong>
                    <small>Cor primária sobre superfície neutra</small>
                  </div>
                </div>
                {(lockupWhite || canAutoWhiteLockup) && (
                  <div className="ss-bb-usage-card">
                    <div className="ss-bb-usage-card__top" style={{ background: '#09090B', color: '#ffffff' }}>
                      {lockupWhite ? (
                        <img src={lockupWhite} alt={kit.name} style={{ maxHeight: 42, maxWidth: '75%', objectFit: 'contain' }} />
                      ) : (
                        <img src={lockupPrimary!} alt={kit.name} className="is-auto-white" style={{ maxHeight: 42, maxWidth: '75%', objectFit: 'contain' }} />
                      )}
                    </div>
                    <div className="ss-bb-usage-card__bot">
                      <strong>Branco sobre fundo escuro</strong>
                      <small>Alto contraste em fundos institucionais</small>
                    </div>
                  </div>
                )}
                {(symbolWhite || canAutoWhiteSymbol) && !la?.symbolHasOwnBackground && (
                  <div className="ss-bb-usage-card">
                    <div className="ss-bb-usage-card__top" style={{ background: p.primaryColor, color: '#ffffff' }}>
                      <img
                        src={symbolWhite || symbolPrimary!}
                        alt={kit.name}
                        className={!symbolWhite && canAutoWhiteSymbol ? 'is-auto-white' : undefined}
                        style={{ maxHeight: 48, maxWidth: '60%', objectFit: 'contain' }}
                      />
                    </div>
                    <div className="ss-bb-usage-card__bot">
                      <strong>Símbolo branco sobre cor primária</strong>
                      <small>Assinatura reduzida de alto impacto</small>
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div className="ss-bb-two-col">
              <div className="ss-bb-rule-card is-do">
                <strong>Faça</strong>
                <ul>{p.logoUsage.dos.map((d) => <li key={d}>{d}</li>)}</ul>
              </div>
              <div className="ss-bb-rule-card is-dont">
                <strong>Evite</strong>
                <ul>{p.logoUsage.donts.map((d) => <li key={d}>{d}</li>)}</ul>
              </div>
            </div>
          </div>,
        )}

        {/* 3. Colours (Full-bleed Superside cards) */}
        {renderSectionChrome(
          kit,
          'colours',
          'Cores',
          false,
          <div className="ss-bb-section-stack">
            {[
              { label: 'CORES DA MARCA', isPrimaryGroup: true, items: brandPalette.length > 0 ? brandPalette : p.palette },
              ...(neutralPalette.length > 0 ? [{ label: 'NEUTROS', isPrimaryGroup: false, items: neutralPalette }] : []),
              ...(surfaceAndOtherPalette.length > 0 ? [{ label: 'OUTRAS CORES', isPrimaryGroup: false, items: surfaceAndOtherPalette }] : []),
            ].map((group) => (
              <div key={group.label} className="ss-bb-subblock">
                <span className="ss-bb-upper-label">{group.label}</span>
                <div className="ss-bb-fullbleed-swatches">
                  {group.items.map((c, idx) => {
                    const fg = autoTextColor(c.hex)
                    const rgb = hexToRgb(c.hex).join(' ')
                    const showRamp = group.isPrimaryGroup && idx === 0
                    return (
                      <div key={c.hex + c.name} className="ss-bb-swatch-cell">
                        <button
                          type="button"
                          className="ss-bb-fullbleed-swatch"
                          style={{ background: c.hex, color: fg }}
                          title={`${c.name} (${c.hex.toUpperCase()}) — clique para copiar`}
                          onClick={() => copyHex(c.hex)}
                        >
                          <span className="ss-bb-fullbleed-swatch__name">{c.name}</span>
                          <div className="ss-bb-fullbleed-swatch__codes">
                            <code>{copiedHex === c.hex ? 'Copiado!' : c.hex.toUpperCase()}</code>
                            <small>RGB {rgb}</small>
                          </div>
                        </button>
                        {showRamp && (
                          <div className="ss-bb-color-ramp" aria-label={`Escala tonal de ${c.name}`}>
                            {buildColorScale(c.hex).map((shadeHex, step) => (
                              <button
                                key={step}
                                type="button"
                                style={{ background: shadeHex, color: autoTextColor(shadeHex) }}
                                title={`${c.name} ${step} · ${shadeHex}`}
                                onClick={() => copyHex(shadeHex)}
                              >
                                {step}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>,
        )}

        {/* 4. Colour pairing + WCAG 2.1 Contrast Matrix */}
        {renderSectionChrome(
          kit,
          'colourPairing',
          'Combinações de cor',
          false,
          <div className="ss-bb-section-stack">
            <div className="ss-bb-pairing-grid">
              {p.colourPairing.map((pair) => (
                <div
                  key={pair.name}
                  className="ss-bb-surface-block"
                  style={{ background: pair.background, color: pair.foreground }}
                >
                  <strong>{pair.name}</strong>
                  <span style={{ color: pair.accent }}>Acento sobre {pair.name.toLowerCase()}</span>
                  <small>{pair.usage}</small>
                </div>
              ))}
            </div>

            <div className="ss-bb-subblock">
              <h4>Matriz de contraste <span style={{ fontWeight: 400 }}>fundo ↓ · texto →</span></h4>
              <div className="ss-bb-matrix-wrap">
                <table className="ss-bb-matrix">
                  <thead>
                    <tr>
                      <th />
                      {matrixColors.map((col) => (
                        <th key={col.hex + col.name}>{col.name}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {matrixColors.map((row) => (
                      <tr key={row.hex + row.name}>
                        <th>{row.name}</th>
                        {matrixColors.map((col) => {
                          const same = row.hex.toLowerCase() === col.hex.toLowerCase()
                          const ratio = contrastRatio(row.hex, col.hex)
                          const approved = !same && ratio >= 4.5
                          return (
                            <td key={col.hex + col.name}>
                              {same ? (
                                <div className="ss-bb-matrix-cell is-same" />
                              ) : (
                                <div
                                  className={`ss-bb-matrix-cell${approved ? ' is-approved' : ' is-dim'}`}
                                  style={{ background: row.hex, color: col.hex }}
                                >
                                  {approved && <span className="ss-bb-matrix-check"><Check size={9} /></span>}
                                  <strong>Aa</strong>
                                  <small>{ratio.toFixed(1)}</small>
                                </div>
                              )}
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="ss-bb-matrix-legend">
                <span><i /> Par aprovado</span>
                <span>Razão de contraste WCAG 2.1 (≥ 4.5)</span>
              </div>
            </div>
          </div>,
        )}

        {/* 5. Typography */}
        {renderSectionChrome(
          kit,
          'typography',
          'Tipografia',
          false,
          <div className="ss-bb-section-stack">
            {p.fonts.map((f) => (
              <div key={f.name + f.role} className="ss-bb-font-showcase">
                <div className="ss-bb-font-aa" style={{ fontFamily: `'${f.name}', sans-serif` }}>
                  Aa
                </div>
                <div className="ss-bb-font-details">
                  <strong>{f.name}</strong>
                  <small>{f.role}</small>
                  {f.files && f.files.length > 0 && (
                    <div className="ss-bb-font-files">
                      {f.files.map((ff) => (
                        <a
                          key={ff.fileKey || ff.filename}
                          href={ff.url || '#'}
                          download={ff.filename}
                          className="ss-bb-font-file-chip"
                        >
                          <Download size={11} />
                          <span>{ff.filename}</span>
                        </a>
                      ))}
                    </div>
                  )}
                  <div className="ss-bb-font-weights">
                    {([
                      ['Regular · 400', 400],
                      ['Medium · 500', 500],
                      ['SemiBold · 600', 600],
                      ['Bold · 700', 700],
                    ] as const).map(([label, weight]) => (
                      <div key={label} className="ss-bb-font-weight-row">
                        <span>{label}</span>
                        <span style={{ fontFamily: `'${f.name}', sans-serif`, fontWeight: weight }}>Aa Bb Cc 123</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}

            <div className="ss-bb-subblock">
              <h4>Escala tipográfica</h4>
              <div className="ss-bb-type-scale">
                {p.typeScale && p.typeScale.length > 0 ? (
                  p.typeScale.map((item, idx) => (
                    <div key={item.label + idx}>
                      <p
                        style={{
                          fontSize: item.sizePx ? Math.min(44, Math.max(14, item.sizePx * 0.72)) : idx === 0 ? 36 : idx === 1 ? 24 : 15,
                          fontWeight: item.weight || (idx < 2 ? 600 : 400),
                          letterSpacing: idx < 2 ? '-0.03em' : undefined,
                          fontFamily: `'${p.fonts[0]?.name || 'Plus Jakarta Sans'}', sans-serif`,
                        }}
                      >
                        {item.sample}
                      </p>
                      <small>{item.label}</small>
                    </div>
                  ))
                ) : (
                  <>
                    <div>
                      <p style={{ fontSize: 36, fontWeight: 600, letterSpacing: '-0.03em' }}>{kit.name}. Presença que permanece.</p>
                      <small>Display · 600 · 108% · -3%</small>
                    </div>
                    <div>
                      <p style={{ fontSize: 22, fontWeight: 600, letterSpacing: '-0.02em' }}>{p.tagline}</p>
                      <small>Heading · 600 · 125% · -2%</small>
                    </div>
                    <div>
                      <p style={{ fontSize: 14, fontWeight: 400 }}>Comunicação clara, direta e consistente em todos os pontos de contato digitais e offline.</p>
                      <small>Body · 400 · 150%</small>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>,
        )}

        {/* 6. Iconography */}
        {renderSectionChrome(
          kit,
          'iconography',
          'Iconografia',
          false,
          <div className="ss-bb-section-stack">
            <div className="ss-bb-info-banner">
              <Info size={14} />
              <span>{p.iconography.style} · {p.iconography.stroke}</span>
            </div>
            {iconFolder && iconFolder.resources.length > 0 ? (
              <div className="ss-bb-logo-grid">
                {iconFolder.resources.map((res) => (
                  <div key={res.id} className="ss-bb-logo-tile">
                    <div className="ss-bb-logo-tile__stage is-light">
                      {res.fileUrl ? <img src={res.fileUrl} alt={res.name} /> : <Sparkles size={22} />}
                    </div>
                    <footer><span>{res.name}</span></footer>
                  </div>
                ))}
              </div>
            ) : (
              <ul className="ss-bb-bullet-list">
                {p.iconography.guidelines.map((g) => <li key={g}>{g}</li>)}
              </ul>
            )}
          </div>,
        )}

        {/* 7. Illustrations */}
        {renderSectionChrome(
          kit,
          'illustrations',
          'Ilustrações',
          false,
          <div className="ss-bb-section-stack">
            <div className="ss-bb-info-banner">
              <Info size={14} />
              <span>{p.illustrations.style}</span>
            </div>
            {illusFolder && illusFolder.resources.length > 0 ? (
              <div className="ss-bb-illus-grid">
                {illusFolder.resources.map((res) => (
                  <div key={res.id} className="ss-bb-illus-tile">
                    {res.fileUrl ? <img src={res.fileUrl} alt={res.name} /> : <FileCode2 size={24} />}
                  </div>
                ))}
              </div>
            ) : (
              <ul className="ss-bb-bullet-list">
                {p.illustrations.guidelines.map((g) => <li key={g}>{g}</li>)}
              </ul>
            )}
          </div>,
        )}

        {/* 8. Buttons */}
        {renderSectionChrome(
          kit,
          'buttons',
          'Botões',
          false,
          <div className="ss-bb-section-stack">
            <div className="ss-bb-info-banner">
              <Info size={14} />
              <span>Botões em formato pílula (999px) com alto contraste para CTAs principais e secundários.</span>
            </div>
            <div className="ss-bb-buttons-surface">
              <small className="ss-bb-muted-sub" style={{ marginBottom: 12, display: 'block' }}>Botões do site</small>
              <div className="ss-bb-buttons-showcase">
                {p.buttons.map((b) => (
                  <div key={b.label} className="ss-bb-button-spec">
                    <button
                      type="button"
                      style={{
                        background: b.bg,
                        color: b.color,
                        borderRadius: b.radius,
                        border: b.variant === 'outline' ? `1.5px solid ${b.color}` : 'none',
                      }}
                    >
                      {b.label}
                    </button>
                    <small>{b.variant === 'primary' ? 'Primário' : b.variant === 'secondary' ? 'Secundário' : 'Contorno'}</small>
                  </div>
                ))}
              </div>
            </div>
          </div>,
        )}
      </div>
    )
  }

  const renderStrategySections = (kit: BrandBrainKit) => {
    const s = kit.profile.strategy
    return (
      <div className="ss-bb-stacked-sections">
        {/* 1. Brand strategy */}
        {renderSectionChrome(
          kit,
          'brandStrategy',
          'Estratégia de marca',
          false,
          <div className="ss-bb-section-stack">
            <div>
              <span className="ss-bb-upper-label">POSICIONAMENTO</span>
              <p className="ss-bb-positioning-lead">{s.brandStrategy.positioning}</p>
            </div>
            {s.brandStrategy.category && (
              <div className="ss-bb-kv-row">
                <strong>Categoria</strong>
                <span>{s.brandStrategy.category}</span>
              </div>
            )}
            <div className="ss-bb-kv-row">
              <strong>Missão</strong>
              <span>{s.brandStrategy.mission}</span>
            </div>
            {s.brandStrategy.taglines && s.brandStrategy.taglines.length > 0 && (
              <div>
                <span className="ss-bb-upper-label">TAGLINES & HEADLINES</span>
                <div className="ss-bb-taglines-grid">
                  {s.brandStrategy.taglines.map((tg, idx) => (
                    <div key={tg.text + idx} className="ss-bb-tagline-card">
                      <small>{tg.context}</small>
                      <strong>{tg.text}</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {s.brandStrategy.pillarDetails && s.brandStrategy.pillarDetails.length > 0 ? (
              <div>
                <span className="ss-bb-upper-label">PILARES</span>
                <div className="ss-bb-mechanics" style={{ marginTop: 8 }}>
                  {s.brandStrategy.pillarDetails.map((pd) => (
                    <div key={pd.title} className="ss-bb-kv-row">
                      <strong>{pd.title}</strong>
                      <span>{pd.detail}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
            <div>
              <span className="ss-bb-upper-label">DIRECIONADORES DE VALOR</span>
              <div className="ss-bb-pillars" style={{ marginTop: 8 }}>
                {(s.brandStrategy.valueDrivers?.length ? s.brandStrategy.valueDrivers : s.brandStrategy.pillars).map((pillar) => (
                  <span key={pillar} className="ss-bb-pillar-pill">{pillar}</span>
                ))}
              </div>
            </div>
          </div>,
        )}

        {/* 2. Products and architecture */}
        {renderSectionChrome(
          kit,
          'products',
          'Produtos e arquitetura',
          false,
          <div className="ss-bb-section-stack">
            <div>
              <span className="ss-bb-upper-label">SERVIÇOS E PRODUTOS</span>
              <div className="ss-bb-check-list" style={{ marginTop: 8 }}>
                {s.products.map((prod) => (
                  <div key={prod.name} className="ss-bb-check-row">
                    <span className="ss-bb-check-icon"><Check size={13} /></span>
                    <div>
                      <strong>{prod.name}</strong>
                      <p>{prod.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            {s.surfaces && s.surfaces.length > 0 && (
              <div>
                <span className="ss-bb-upper-label">SUPERFÍCIES E PROGRAMAS</span>
                <div className="ss-bb-check-list" style={{ marginTop: 8 }}>
                  {s.surfaces.map((surf) => (
                    <div key={surf} className="ss-bb-check-row">
                      <span className="ss-bb-check-icon"><Check size={13} /></span>
                      <div><strong>{surf}</strong></div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {s.parentCompany && (
              <div className="ss-bb-note-box">
                <strong>Ecossistema / Empresa mãe</strong>
                <p>{s.parentCompany}</p>
              </div>
            )}
          </div>,
        )}

        {/* 3. Tone of voice */}
        {renderSectionChrome(
          kit,
          'toneOfVoice',
          'Tom de voz',
          false,
          <div className="ss-bb-section-stack">
            <div>
              <span className="ss-bb-upper-label">TRAÇOS DE VOZ</span>
              <div className="ss-bb-trait-pills">
                {(s.toneOfVoice.traits?.length ? s.toneOfVoice.traits : s.toneOfVoice.principles.map((pr) => pr.title)).map((trait) => (
                  <span key={trait}>{trait}</span>
                ))}
              </div>
            </div>
            <div>
              <span className="ss-bb-upper-label">MECÂNICA DE ESCRITA</span>
              <div className="ss-bb-mechanics" style={{ marginTop: 8 }}>
                {s.toneOfVoice.principles.map((pr) => (
                  <div key={pr.title} className="ss-bb-kv-row">
                    <strong>{pr.title}</strong>
                    <span>{pr.detail}</span>
                  </div>
                ))}
              </div>
            </div>
            {s.toneOfVoice.dos?.length || s.toneOfVoice.donts?.length ? (
              <div className="ss-bb-two-col">
                {s.toneOfVoice.dos && s.toneOfVoice.dos.length > 0 && (
                  <div className="ss-bb-rule-card is-do">
                    <strong>Faça</strong>
                    <ul>{s.toneOfVoice.dos.map((d) => <li key={d}>{d}</li>)}</ul>
                  </div>
                )}
                {s.toneOfVoice.donts && s.toneOfVoice.donts.length > 0 && (
                  <div className="ss-bb-rule-card is-dont">
                    <strong>Evite</strong>
                    <ul>{s.toneOfVoice.donts.map((d) => <li key={d}>{d}</li>)}</ul>
                  </div>
                )}
              </div>
            ) : null}
            {s.toneOfVoice.toneByChannel && s.toneOfVoice.toneByChannel.length > 0 && (
              <div>
                <span className="ss-bb-upper-label">TOM POR CANAL</span>
                <div className="ss-bb-mechanics" style={{ marginTop: 8 }}>
                  {s.toneOfVoice.toneByChannel.map((tc) => (
                    <div key={tc.channel} className="ss-bb-kv-row">
                      <strong>{tc.channel}</strong>
                      <span>{tc.guidance}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="ss-bb-note-box">
              <strong>Resumo</strong>
              <p>{s.toneOfVoice.summary}</p>
            </div>
          </div>,
        )}

        {/* 4. Audiences */}
        {renderSectionChrome(
          kit,
          'audiences',
          'Públicos',
          false,
          <div className="ss-bb-audience-table-wrap">
            <table className="ss-bb-audience-table">
              <thead>
                <tr>
                  <th>Persona</th>
                  <th>Dor principal</th>
                  <th>O que precisam ouvir</th>
                </tr>
              </thead>
              <tbody>
                {s.audiences.map((aud) => (
                  <tr key={aud.segment}>
                    <td><strong>{aud.segment}</strong></td>
                    <td>{aud.pain}</td>
                    <td>{aud.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>,
        )}

        {/* 5. Proof points */}
        {renderSectionChrome(
          kit,
          'proofPoints',
          'Provas e diferenciais',
          false,
          <div className="ss-bb-section-stack">
            <div className="ss-bb-info-banner">
              <Info size={14} />
              <span>Fonte de verdade: {kit.profile.websiteUrl ? kit.profile.websiteUrl.replace(/^https?:\/\//, '') : kit.name} · {relativeUpdated(kit.updatedAt)}</span>
            </div>
            <div className="ss-bb-stats-grid">
              {s.proofPoints.map((pp) => (
                <div key={pp.label} className="ss-bb-stat-card">
                  <strong>{pp.value}</strong>
                  <span>{pp.label}</span>
                  <small>{pp.context}</small>
                  <em className={`ss-bb-status-pill${pp.status === 'check_first' ? ' is-partial' : ''}`}>
                    {pp.status === 'check_first' ? 'Confirmar antes' : 'Verificado'}
                  </em>
                </div>
              ))}
            </div>
            {s.clients && s.clients.length > 0 && (
              <div>
                <span className="ss-bb-upper-label">CLIENTES</span>
                <div className="ss-bb-pillars" style={{ marginTop: 8 }}>
                  {s.clients.map((client) => (
                    <span key={client} className="ss-bb-pillar-pill">{client}</span>
                  ))}
                </div>
              </div>
            )}
          </div>,
        )}
      </div>
    )
  }

  return (
    <div className="ss-bb-layout">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        hidden
        onChange={(e) => void handleUploadFileToFolder(e.target.files)}
      />

      {/* Left Inner Sidebar */}
      {!sidebarCollapsed && (
        <aside className="ss-bb-sidebar" aria-label="Navegação do Brand Brain">
          <div className="ss-bb-sidebar__head">
            <button
              type="button"
              className="ss-bb-icon-plain"
              aria-label="Recolher menu do Brand Brain"
              onClick={() => setSidebarCollapsed(true)}
            >
              <PanelLeft size={16} />
            </button>
            <strong>Brand Brain</strong>
          </div>

          <button
            type="button"
            className={`ss-bb-nav-item${!selectedKit ? ' is-active' : ''}`}
            onClick={() => openKit(null)}
          >
            <LayoutGrid size={15} />
            <span>Visão geral</span>
          </button>

          <div className="ss-bb-sidebar__group-label">Brand kits</div>

          <div className="ss-bb-kit-tree">
            {sortedKits.map((kit) => {
              const isOpen = selectedKit?.id === kit.id
              return (
                <div key={kit.id} className="ss-bb-kit-branch">
                  <button
                    type="button"
                    className={`ss-bb-nav-item${isOpen ? ' is-open' : ''}`}
                    onClick={() => openKit(kit.id)}
                  >
                    <span className="ss-bb-kit-icon" aria-hidden="true"><SsIcon id="brain" /></span>
                    <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{kit.name}</span>
                    {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  </button>

                  {isOpen && (
                    <div className="ss-bb-kit-subnav">
                      <span className="ss-bb-subnav-heading">Design</span>
                      {DESIGN_SECTIONS.map(({ id, label, icon: Icon }) => (
                        <button
                          key={id}
                          type="button"
                          className={activeSection === id && activeTab === 'design' ? 'is-active' : ''}
                          onClick={() => jumpToSection(id)}
                        >
                          <Icon size={13} />
                          <span>{label}</span>
                        </button>
                      ))}

                      <span className="ss-bb-subnav-heading">Estratégia</span>
                      {STRATEGY_SECTIONS.map(({ id, label, icon: Icon }) => (
                        <button
                          key={id}
                          type="button"
                          className={activeSection === id && activeTab === 'strategy' ? 'is-active' : ''}
                          onClick={() => jumpToSection(id)}
                        >
                          <Icon size={13} />
                          <span>{label}</span>
                        </button>
                      ))}

                      <button
                        type="button"
                        className={`ss-bb-subnav-files${activeTab === 'files' ? ' is-active' : ''}`}
                        onClick={() => jumpToSection('files')}
                      >
                        <Folder size={13} />
                        <span>Arquivos</span>
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </aside>
      )}

      {/* Main Content */}
      <main ref={mainScrollRef} className="ss-bb-main">
        {!selectedKit ? (
          /* OVERVIEW */
          <>
            <header className="ss-bb-topbar">
              <div className="ss-bb-topbar__left">
                {sidebarCollapsed && (
                  <button type="button" className="ss-bb-icon-plain" onClick={() => setSidebarCollapsed(false)}>
                    <PanelLeft size={16} />
                  </button>
                )}
                <h1>Brand Brain</h1>
              </div>
              <button type="button" className="ss-bb-primary-btn" onClick={openNewKitModal}>
                <Plus size={15} /> Novo brand kit
              </button>
            </header>

            <div className="ss-bb-overview-wrap">
              <div className="ss-bb-overview-bar">
                <span className="ss-bb-overview-count">
                  Brand kits <strong>{sortedKits.length}</strong>
                </span>
                <div className="ss-bb-overview-controls">
                  <div className="ss-bb-menu-anchor">
                    <button
                      type="button"
                      className={`ss-lib-icon-btn${sortMenuOpen ? ' is-active' : ''}`}
                      aria-label="Ordenar brand kits"
                      title="Ordenar"
                      onClick={() => setSortMenuOpen((o) => !o)}
                    >
                      <ListFilter size={14} />
                    </button>
                    {sortMenuOpen && (
                      <div className="ss-bb-dropdown" role="menu">
                        <span className="ss-lib-popover__title">Ordenar por</span>
                        <button
                          type="button"
                          role="menuitemradio"
                          aria-checked={overviewSort === 'updated'}
                          onClick={() => { setOverviewSort('updated'); setSortMenuOpen(false) }}
                        >
                          <span style={{ flex: 1 }}>Atualizado recentemente</span>
                          {overviewSort === 'updated' && <Check size={13} />}
                        </button>
                        <button
                          type="button"
                          role="menuitemradio"
                          aria-checked={overviewSort === 'name'}
                          onClick={() => { setOverviewSort('name'); setSortMenuOpen(false) }}
                        >
                          <span style={{ flex: 1 }}>Nome</span>
                          {overviewSort === 'name' && <Check size={13} />}
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="ss-lib-view-switch" role="group" aria-label="Visualização">
                    <button type="button" className={viewMode === 'grid' ? 'is-active' : ''} onClick={() => setViewMode('grid')}>
                      <LayoutGrid size={14} />
                    </button>
                    <button type="button" className={viewMode === 'list' ? 'is-active' : ''} onClick={() => setViewMode('list')}>
                      <List size={14} />
                    </button>
                  </div>
                </div>
              </div>

              {loading ? (
                <p style={{ color: '#6b7570', fontSize: 13 }}>Carregando Brand Kits...</p>
              ) : viewMode === 'grid' ? (
                <div className="ss-bb-cards-grid">
                  {sortedKits.map((kit) => {
                    const menuOpen = openCardMenuId === kit.id
                    return (
                      <article
                        key={kit.id}
                        className="ss-bb-kit-card"
                        onClick={() => openKit(kit.id)}
                        role="button"
                        tabIndex={0}
                      >
                        <div className="ss-bb-kit-card__cover-wrap">
                          {renderBrandCover(kit, 'card')}
                          <div className="ss-bb-menu-anchor" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              className="ss-bb-card-more"
                              aria-label={`Opções de ${kit.name}`}
                              aria-expanded={menuOpen}
                              onClick={() => setOpenCardMenuId(menuOpen ? null : kit.id)}
                            >
                              <MoreHorizontal size={15} />
                            </button>
                            {menuOpen && (
                              <div className="ss-bb-dropdown" role="menu">
                                <button type="button" role="menuitem" onClick={() => copyKitLink(kit)}>
                                  <Link2 size={14} /> Copiar link
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    downloadMarkdown(`${kit.name.toLowerCase().replace(/\s+/g, '-')}-brand-brain.md`, buildFullKitMarkdown(kit))
                                    notify('Arquivos .md baixados!')
                                    setOpenCardMenuId(null)
                                  }}
                                >
                                  <Download size={14} /> Baixar arquivos .md
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  style={{ color: '#c82333' }}
                                  onClick={() => void handleDeleteKit(kit)}
                                >
                                  <Trash2 size={14} /> Excluir brand kit
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="ss-bb-kit-card__body">
                          <div className="ss-bb-kit-card__row">
                            <strong>{kit.name}</strong>
                            <div className="ss-bb-dots">
                              {kit.profile.palette.slice(0, 4).map((c) => (
                                <i key={c.hex + c.name} style={{ background: c.hex }} />
                              ))}
                            </div>
                          </div>
                          <small>
                            {kit.profile.buildStatus === 'building'
                              ? 'Configurando em segundo plano...'
                              : `${kit.assetsCount} assets · ${kit.sectionsCount} seções · ${relativeUpdated(kit.updatedAt)}`}
                          </small>
                        </div>
                      </article>
                    )
                  })}

                  <button type="button" className="ss-bb-add-card" onClick={openNewKitModal} aria-label="Criar novo brand kit">
                    <span><Plus size={18} /></span>
                  </button>
                </div>
              ) : (
                <div className="ss-bb-list-table">
                  <div className="ss-bb-list-table__head">
                    <span>Nome</span>
                    <span>Paleta</span>
                    <span>Seções</span>
                    <span>Assets</span>
                    <span>Status</span>
                  </div>
                  {sortedKits.map((kit) => (
                    <button key={kit.id} type="button" className="ss-bb-list-table__row" onClick={() => openKit(kit.id)}>
                      <span className="ss-bb-list-name">
                        {renderBrandCover(kit, 'thumb')}
                        <strong>{kit.name}</strong>
                      </span>
                      <span className="ss-bb-dots">
                        {kit.profile.palette.slice(0, 4).map((c) => (
                          <i key={c.hex + c.name} style={{ background: c.hex }} />
                        ))}
                      </span>
                      <span>{kit.sectionsCount} seções</span>
                      <span>{kit.assetsCount}</span>
                      <span className="ss-bb-list-status">{relativeUpdated(kit.updatedAt)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : (
          /* DETAIL VIEW */
          <>
            <header className="ss-bb-detail-topbar">
              <div className="ss-bb-topbar__left">
                {sidebarCollapsed && (
                  <button type="button" className="ss-bb-icon-plain" onClick={() => setSidebarCollapsed(false)}>
                    <PanelLeft size={16} />
                  </button>
                )}
                <nav className="ss-bb-breadcrumb">
                  <button type="button" onClick={() => openKit(null)}>Brand Kit</button>
                  <span>›</span>
                  <strong>{selectedKit.name}</strong>
                </nav>
              </div>

              <div className="ss-bb-detail-actions">
                {selectedKit.profile.buildStatus === 'building' ? (
                  <span className="ss-bb-setting-up-pill">
                    <Loader2 size={13} className="spin" /> Configurando
                  </span>
                ) : (
                  <>
                    <button type="button" className="ss-bb-outline-btn" onClick={() => openUpdateKitModal(selectedKit)}>
                      <Pencil size={13} /> Atualizar
                    </button>
                    <button type="button" className="ss-bb-primary-btn" onClick={() => copyKitLink(selectedKit)}>
                      <Share2 size={13} /> Compartilhar
                    </button>
                  </>
                )}
                <div className="ss-bb-menu-anchor">
                  <button
                    type="button"
                    className="ss-lib-icon-btn"
                    aria-label="Mais opções"
                    onClick={() => setOpenCardMenuId(openCardMenuId === 'detail-more' ? null : 'detail-more')}
                  >
                    <MoreHorizontal size={15} />
                  </button>
                  {openCardMenuId === 'detail-more' && (
                    <div className="ss-bb-dropdown" role="menu">
                      <button type="button" role="menuitem" onClick={() => copyKitLink(selectedKit)}>
                        <Link2 size={14} /> Copiar link
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          downloadMarkdown(`${selectedKit.name.toLowerCase().replace(/\s+/g, '-')}-brand-brain.md`, buildFullKitMarkdown(selectedKit))
                          notify('Brand Brain (.md) baixado!')
                          setOpenCardMenuId(null)
                        }}
                      >
                        <Download size={14} /> Baixar arquivos .md
                      </button>
                      <button type="button" role="menuitem" onClick={() => { setOpenCardMenuId(null); openUpdateKitModal(selectedKit) }}>
                        <Pencil size={14} /> Reconstruir kit
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        style={{ color: '#c82333' }}
                        onClick={() => void handleDeleteKit(selectedKit)}
                      >
                        <Trash2 size={14} /> Excluir brand kit
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </header>

            <div className="ss-bb-detail-wrap">
              {selectedKit.profile.buildStatus === 'building' ? (
                /* Background Building State (Superside-style non-blocking skeleton) */
                <div className="ss-bb-building-state">
                  <section className="ss-bb-hero">
                    <div className="ss-bb-cover is-hero ss-bb-cover--dots" />
                    <div className="ss-bb-hero__info">
                      <h2>{selectedKit.name}</h2>
                      <div className="ss-bb-skel-bar" style={{ width: '62%', height: 14 }} />
                      <div className="ss-bb-hero__meta" style={{ marginTop: 12 }}>
                        <div className="ss-bb-dots">
                          <i style={{ background: '#e5e7eb' }} />
                          <i style={{ background: '#e5e7eb' }} />
                          <i style={{ background: '#e5e7eb' }} />
                          <i style={{ background: '#e5e7eb' }} />
                        </div>
                        <span>Lendo seu site em segundo plano · você pode navegar livremente pela plataforma</span>
                      </div>
                    </div>
                  </section>

                  <div className="ss-bb-guideline-banner">
                    <div className="ss-bb-guideline-banner__left">
                      <Loader2 size={18} className="spin" style={{ color: '#3b82f6', flexShrink: 0 }} />
                      <div>
                        <strong>Envie seu Brand Guideline</strong>
                        <p>Enviando o manual da marca (PDF, PNG ou documento), garantimos ainda mais precisão na identidade visual.</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="ss-bb-primary-btn"
                      onClick={() => openUpdateKitModal(selectedKit)}
                    >
                      <Upload size={13} /> Enviar diretrizes
                    </button>
                  </div>

                  <div className="ss-bb-detail-grid">
                    <div className="ss-bb-stacked-sections">
                      <section className="ss-bb-section-card">
                        <header className="ss-bb-section-card__head">
                          <div className="ss-bb-section-card__title">
                            <ImageIcon size={16} />
                            <h3>Logo</h3>
                          </div>
                          <span className="ss-bb-loading-label"><Loader2 size={12} className="spin" /> Carregando</span>
                        </header>
                        <div className="ss-bb-skel-grid-3">
                          <div className="ss-bb-skel-box" />
                          <div className="ss-bb-skel-box" />
                          <div className="ss-bb-skel-box" />
                        </div>
                      </section>

                      <section className="ss-bb-section-card">
                        <header className="ss-bb-section-card__head">
                          <div className="ss-bb-section-card__title">
                            <Palette size={16} />
                            <h3>Cores</h3>
                          </div>
                          <span className="ss-bb-loading-label"><Loader2 size={12} className="spin" /> Carregando</span>
                        </header>
                        <div className="ss-bb-skel-grid-5">
                          <div className="ss-bb-skel-box" />
                          <div className="ss-bb-skel-box" />
                          <div className="ss-bb-skel-box" />
                          <div className="ss-bb-skel-box" />
                          <div className="ss-bb-skel-box" />
                        </div>
                      </section>
                    </div>

                    <aside className="ss-bb-sources-rail">
                      <div className="ss-bb-sources-card">
                        <strong>Fontes</strong>
                        <div className="ss-bb-source-item" style={{ marginTop: 10 }}>
                          <Globe size={14} />
                          <div>
                            <strong>{selectedKit.profile.websiteUrl ? selectedKit.profile.websiteUrl.replace(/^https?:\/\//, '') : 'Seu site'}</strong>
                            <small style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                              <Loader2 size={11} className="spin" /> Lendo páginas, CSS, fontes e assets...
                            </small>
                          </div>
                        </div>
                      </div>
                    </aside>
                  </div>
                </div>
              ) : (
                <>
              {/* Brand Hero */}
              <section className="ss-bb-hero">
                {renderBrandCover(selectedKit, 'hero')}
                <div className="ss-bb-hero__info">
                  <h2>{selectedKit.name}</h2>
                  {selectedKit.profile.websiteUrl && (
                    <a href={selectedKit.profile.websiteUrl} target="_blank" rel="noreferrer" className="ss-bb-hero__site">
                      {selectedKit.profile.websiteUrl.replace(/^https?:\/\//, '')} <ExternalLink size={12} />
                    </a>
                  )}
                  <p>{selectedKit.profile.tagline || selectedKit.description}</p>
                  <div className="ss-bb-hero__meta">
                    <div className="ss-bb-dots">
                      {selectedKit.profile.palette.map((c) => (
                        <i key={c.hex + c.name} style={{ background: c.hex }} />
                      ))}
                    </div>
                    <span>
                      {selectedKit.assetsCount} assets · {selectedKit.sectionsCount} seções · {relativeUpdated(selectedKit.updatedAt)}
                    </span>
                  </div>
                </div>
              </section>

              {/* Detail Tabs */}
              <div className="ss-bb-detail-tabs">
                <button
                  type="button"
                  className={activeTab === 'design' ? 'is-active' : ''}
                  onClick={() => { setActiveTab('design'); setActiveSection('logo') }}
                >
                  Design <small>8</small>
                </button>
                <button
                  type="button"
                  className={activeTab === 'strategy' ? 'is-active' : ''}
                  onClick={() => { setActiveTab('strategy'); setActiveSection('brandStrategy') }}
                >
                  Estratégia <small>5</small>
                </button>
                <button
                  type="button"
                  className={activeTab === 'files' ? 'is-active' : ''}
                  onClick={() => { setActiveTab('files'); setActiveSection('files') }}
                >
                  Arquivos
                </button>
              </div>

              {activeTab === 'files' ? (
                /* Full-width Files Tab (no Sources rail) */
                <div className="ss-bb-files-full">
                  <header className="ss-bb-files-full__head">
                    <strong>Arquivos <span>{selectedKit.assetsCount}</span></strong>
                    <button
                      type="button"
                      className="ss-bb-outline-btn"
                      onClick={() => {
                        uploadTargetFolderRef.current = selectedKit.folders?.[0]?.id || null
                        fileInputRef.current?.click()
                      }}
                    >
                      <Upload size={13} /> Enviar arquivos
                    </button>
                  </header>
                  <div className="ss-bb-files-groups">
                    {(selectedKit.folders || [])
                      .filter((f) => f.resources.length > 0 || ['logos', 'icons', 'illustrations', 'type'].includes(f.preview))
                      .map((folder) => {
                        const visualResources = folder.resources.filter((r) => r.fileUrl && isImageAssetName(r.name, r.contentType))
                        const lightboxList = visualResources.map((r) => ({
                          name: r.name,
                          url: r.fileUrl!,
                          darkBg: isLightColoredAsset(r.name),
                        }))
                        const isVisualFolder = visualResources.length > 0 && folder.preview !== 'type'
                        return (
                          <section key={folder.id} className="ss-bb-file-group-card">
                            <header>
                              <strong>{folder.name} <span>{folder.resources.length}</span></strong>
                              <button
                                type="button"
                                className="ss-bb-outline-btn"
                                disabled={uploadingFolderId === folder.id}
                                onClick={() => {
                                  uploadTargetFolderRef.current = folder.id
                                  fileInputRef.current?.click()
                                }}
                              >
                                <Upload size={12} /> {uploadingFolderId === folder.id ? 'Enviando...' : 'Adicionar'}
                              </button>
                            </header>
                            {folder.resources.length === 0 ? (
                              <p className="ss-bb-file-group-empty">Nenhum arquivo nesta pasta ainda.</p>
                            ) : isVisualFolder ? (
                              <div className="ss-bb-files-visual-grid">
                                {folder.resources.map((res) => {
                                  const darkBg = isLightColoredAsset(res.name)
                                  const lbIdx = visualResources.findIndex((vr) => vr.id === res.id)
                                  return (
                                    <button
                                      key={res.id}
                                      type="button"
                                      className="ss-bb-file-visual-card"
                                      onClick={() => {
                                        if (lbIdx >= 0) openAssetLightbox(lightboxList, lbIdx)
                                      }}
                                    >
                                      <span className={`ss-bb-file-visual-stage${darkBg ? ' is-dark' : ''}`}>
                                        {res.fileUrl && isImageAssetName(res.name, res.contentType) ? (
                                          <img src={res.fileUrl} alt={res.name} />
                                        ) : (
                                          <FileText size={22} />
                                        )}
                                      </span>
                                      <span className="ss-bb-file-visual-name" title={res.name}>{res.name}</span>
                                    </button>
                                  )
                                })}
                              </div>
                            ) : (
                              <div className="ss-bb-file-rows">
                                {folder.resources.map((res) => (
                                  <div key={res.id} className="ss-bb-file-row">
                                    <span className="ss-bb-file-row__icon">
                                      {folder.preview === 'type' ? <Type size={13} /> : <FileText size={13} />}
                                    </span>
                                    <strong>{res.name}</strong>
                                    <small>{formatFileSizeKb(res.sizeBytes) || res.meta}</small>
                                    {res.fileUrl && (
                                      <a href={res.fileUrl} download={res.name} title="Baixar">
                                        <Download size={13} />
                                      </a>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </section>
                        )
                      })}
                  </div>
                </div>
              ) : (
                /* Two-column Body: Stacked Sections + Sticky Sources Rail */
                <div className="ss-bb-detail-grid">
                  <div>
                    {activeTab === 'design' ? renderDesignSections(selectedKit) : renderStrategySections(selectedKit)}
                  </div>

                  <aside className="ss-bb-sources-card is-sticky">
                    <header>
                      <strong>Fontes</strong>
                      <span>{selectedKit.profile.sources.length}</span>
                    </header>
                    <div className="ss-bb-sources-list">
                      {selectedKit.profile.sources.map((src, idx) => (
                        <a
                          key={`${src.title}-${idx}`}
                          href={src.url || '#'}
                          target={src.url ? '_blank' : undefined}
                          rel={src.url ? 'noreferrer' : undefined}
                          className="ss-bb-source-item"
                          onClick={(e) => { if (!src.url) e.preventDefault() }}
                        >
                          <span className="ss-bb-source-icon">
                            {src.kind === 'file' ? <FileText size={13} /> : <Globe size={13} />}
                          </span>
                          <div>
                            <strong>{src.title}</strong>
                            <small>{src.subtitle}</small>
                          </div>
                        </a>
                      ))}
                    </div>
                  </aside>
                </div>
              )}
                </>
              )}
            </div>
          </>
        )}
      </main>

      {/* New / Update Brand Kit Modal (1:1 Superside) */}
      {kitModalMode && (
        <div className="ss-lib-modal-backdrop" onClick={() => setKitModalMode(null)}>
          <form
            className="ss-lib-modal ss-bb-new-modal"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleSubmitKit(e)}
          >
            <input
              ref={guidelineInputRef}
              type="file"
              multiple
              accept=".pdf,.png,.jpg,.jpeg,.svg,.webp,.pptx,.docx,.txt,.md,.zip"
              hidden
              onChange={(e) => {
                const picked = Array.from(e.target.files || [])
                if (picked.length > 0) {
                  setGuidelineFiles((prev) => [...prev, ...picked])
                }
                e.currentTarget.value = ''
              }}
            />

            <header>
              <strong>{kitModalMode === 'update' ? 'Atualizar brand kit' : 'Novo brand kit'}</strong>
              <button type="button" aria-label="Fechar" onClick={() => setKitModalMode(null)}>
                <X size={16} />
              </button>
            </header>

            <label>
              <span>Website</span>
              <input
                autoFocus
                value={formWebsite}
                onChange={(e) => setFormWebsite(e.target.value)}
                placeholder="suamarca.com.br"
              />
            </label>

            <div className="ss-bb-guidelines-field">
              <span>Diretrizes da marca</span>
              <button
                type="button"
                className="ss-bb-add-files-pill"
                onClick={() => guidelineInputRef.current?.click()}
              >
                Adicionar arquivos
              </button>
              {guidelineFiles.length > 0 && (
                <div className="ss-bb-guideline-chips">
                  {guidelineFiles.map((file, idx) => (
                    <span key={`${file.name}-${idx}`} className="ss-bb-guideline-chip">
                      <FileText size={12} />
                      <span>{file.name}</span>
                      <button
                        type="button"
                        aria-label={`Remover ${file.name}`}
                        onClick={() => setGuidelineFiles((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <footer className="ss-bb-new-modal__foot">
              <button type="button" className="ss-bb-cancel-text" onClick={() => setKitModalMode(null)}>
                Cancelar
              </button>
              <button
                type="submit"
                className="ss-bb-build-btn"
                disabled={submittingKit || (!formWebsite.trim() && guidelineFiles.length === 0)}
              >
                {submittingKit ? 'Construindo...' : 'Construir kit'}
              </button>
            </footer>
          </form>
        </div>
      )}

      {/* Fullscreen Asset Lightbox (Zoom + Prev/Next Navigation) */}
      {lightboxIdx >= 0 && lightboxItems[lightboxIdx] && (
        <div
          className="ss-bb-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={lightboxItems[lightboxIdx].name}
          onClick={() => setLightboxIdx(-1)}
        >
          <header className="ss-bb-lightbox__top" onClick={(e) => e.stopPropagation()}>
            <strong>{lightboxItems[lightboxIdx].name}</strong>
            <div className="ss-bb-lightbox__nav">
              <button
                type="button"
                disabled={lightboxIdx <= 0}
                onClick={() => setLightboxIdx((i) => Math.max(0, i - 1))}
                aria-label="Arquivo anterior"
              >
                <ArrowLeft size={15} />
              </button>
              <button
                type="button"
                disabled={lightboxIdx >= lightboxItems.length - 1}
                onClick={() => setLightboxIdx((i) => Math.min(lightboxItems.length - 1, i + 1))}
                aria-label="Próximo arquivo"
              >
                <ArrowRight size={15} />
              </button>
              <a
                href={lightboxItems[lightboxIdx].url}
                download={lightboxItems[lightboxIdx].name}
                aria-label="Baixar arquivo"
              >
                <Download size={15} />
              </a>
              <button type="button" onClick={() => setLightboxIdx(-1)} aria-label="Fechar visualizador">
                <X size={15} />
              </button>
            </div>
          </header>

          <div className="ss-bb-lightbox__canvas" onClick={(e) => e.stopPropagation()}>
            <div
              className={`ss-bb-lightbox__frame${lightboxItems[lightboxIdx].darkBg ? ' is-dark' : ''}`}
              style={{ transform: `scale(${lightboxZoom / 100})` }}
            >
              <img src={lightboxItems[lightboxIdx].url} alt={lightboxItems[lightboxIdx].name} />
            </div>
          </div>

          <div className="ss-bb-lightbox__zoom" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setLightboxZoom((z) => Math.max(50, z - 25))} aria-label="Diminuir zoom">
              <Minus size={13} />
            </button>
            <span>{lightboxZoom}%</span>
            <button type="button" onClick={() => setLightboxZoom((z) => Math.min(400, z + 25))} aria-label="Aumentar zoom">
              <Plus size={13} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

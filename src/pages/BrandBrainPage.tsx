import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Award,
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
  Layers,
  LayoutGrid,
  Link2,
  List,
  ListFilter,
  MessageSquareText,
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
  Type,
  Upload,
  Users,
  X,
} from 'lucide-react'
import { useApp } from '../AppContext'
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

const DESIGN_SECTIONS: Array<{ id: DesignSectionId; label: string; icon: typeof ImageIcon }> = [
  { id: 'logo', label: 'Logo', icon: ImageIcon },
  { id: 'logoUsage', label: 'Uso do logo', icon: PenTool },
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

function buildSectionMarkdown(kit: BrandBrainKit, sectionId: ActiveSectionId): string {
  const p = kit.profile
  switch (sectionId) {
    case 'logo':
      return `# Logo — ${kit.name}\n\n- **Cor primária:** \`${p.primaryColor}\`\n- **Assinatura:** ${kit.name}\n- **Logo URL:** ${p.logoUrl || 'Enviado no Brand Kit'}\n`
    case 'logoUsage':
      return `# Uso do logo — ${kit.name}\n\n## Boas práticas\n${p.logoUsage.dos.map((d) => `- ${d}`).join('\n')}\n\n## Evitar\n${p.logoUsage.donts.map((d) => `- ${d}`).join('\n')}\n\n## Área de respiro\n${p.logoUsage.clearSpace}\n`
    case 'colours':
      return `# Cores — ${kit.name}\n\n${p.palette.map((c) => `- **${c.name}**: \`${c.hex}\` — ${c.role}`).join('\n')}\n`
    case 'colourPairing':
      return `# Combinações de cor — ${kit.name}\n\n${p.colourPairing.map((c) => `### ${c.name}\n- Fundo: \`${c.background}\` | Texto: \`${c.foreground}\` | Acento: \`${c.accent}\`\n- Uso: ${c.usage}`).join('\n\n')}\n`
    case 'typography':
      return `# Tipografia — ${kit.name}\n\n${p.fonts.map((f) => `- **${f.name}** (${f.role}): "${f.sample}"`).join('\n')}\n`
    case 'iconography':
      return `# Iconografia — ${kit.name}\n\n- **Estilo:** ${p.iconography.style}\n- **Traço:** ${p.iconography.stroke}\n${p.iconography.guidelines.map((g) => `- ${g}`).join('\n')}\n`
    case 'illustrations':
      return `# Ilustrações — ${kit.name}\n\n- **Direção:** ${p.illustrations.style}\n${p.illustrations.guidelines.map((g) => `- ${g}`).join('\n')}\n`
    case 'buttons':
      return `# Botões — ${kit.name}\n\n${p.buttons.map((b) => `- **${b.label}** (${b.variant}): bg \`${b.bg}\`, texto \`${b.color}\`, radius \`${b.radius}\``).join('\n')}\n`
    case 'brandStrategy':
      return `# Estratégia de marca — ${kit.name}\n\n## Missão\n${p.strategy.brandStrategy.mission}\n\n## Posicionamento\n${p.strategy.brandStrategy.positioning}\n\n## Pilares\n${p.strategy.brandStrategy.pillars.map((x) => `- ${x}`).join('\n')}\n`
    case 'products':
      return `# Produtos e arquitetura — ${kit.name}\n\n${p.strategy.products.map((pr) => `### ${pr.name}\n${pr.description}`).join('\n\n')}\n`
    case 'toneOfVoice':
      return `# Tom de voz — ${kit.name}\n\n${p.strategy.toneOfVoice.summary}\n\n${p.strategy.toneOfVoice.principles.map((pr) => `- **${pr.title}:** ${pr.detail}`).join('\n')}\n`
    case 'audiences':
      return `# Públicos — ${kit.name}\n\n${p.strategy.audiences.map((a) => `### ${a.segment}\n- Dor: ${a.pain}\n- Mensagem: ${a.message}`).join('\n\n')}\n`
    case 'proofPoints':
      return `# Provas e diferenciais — ${kit.name}\n\n${p.strategy.proofPoints.map((pp) => `- **${pp.label} (${pp.value}):** ${pp.context}`).join('\n')}\n`
    default:
      return `# ${kit.name}\n\n${kit.description}\n`
  }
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

export function BrandBrainPage() {
  const { notify } = useApp()
  const [searchParams, setSearchParams] = useSearchParams()

  const [kits, setKits] = useState<BrandBrainKit[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshTick, setRefreshTick] = useState(0)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [selectedKitId, setSelectedKitId] = useState<string | null>(() => searchParams.get('kit'))
  const [activeSection, setActiveSection] = useState<ActiveSectionId>('logo')
  const [sectionViewMode, setSectionViewMode] = useState<'visual' | 'markdown'>('visual')
  const [openCardMenuId, setOpenCardMenuId] = useState<string | null>(null)
  const [copiedHex, setCopiedHex] = useState<string | null>(null)
  const [uploadingFolderId, setUploadingFolderId] = useState<string | null>(null)

  // Modal state for New / Update Brand Kit
  const [kitModalMode, setKitModalMode] = useState<'new' | 'update' | null>(null)
  const [formName, setFormName] = useState('')
  const [formWebsite, setFormWebsite] = useState('')
  const [formDescription, setFormDescription] = useState('')
  const [formColor, setFormColor] = useState('#1725d6')
  const [submittingKit, setSubmittingKit] = useState(false)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const uploadTargetFolderRef = useRef<string | null>(null)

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
      if (!target?.closest('.ss-bb-menu-anchor')) setOpenCardMenuId(null)
    }
    document.addEventListener('mousedown', closeMenus)
    return () => document.removeEventListener('mousedown', closeMenus)
  }, [])

  const selectedKit = useMemo(
    () => kits.find((k) => k.id === selectedKitId) || null,
    [kits, selectedKitId],
  )

  const activeDetailTab: DetailTab = useMemo(() => {
    if (activeSection === 'files') return 'files'
    if (STRATEGY_SECTIONS.some((s) => s.id === activeSection)) return 'strategy'
    return 'design'
  }, [activeSection])

  const openKit = (kitId: string | null) => {
    setSelectedKitId(kitId)
    setActiveSection('logo')
    setSectionViewMode('visual')
    if (kitId) setSearchParams({ kit: kitId }, { replace: true })
    else setSearchParams({}, { replace: true })
  }

  const openNewKitModal = () => {
    setFormName('')
    setFormWebsite('')
    setFormDescription('')
    setFormColor('#1725d6')
    setKitModalMode('new')
  }

  const openUpdateKitModal = (kit: BrandBrainKit) => {
    setFormName(kit.name)
    setFormWebsite(kit.profile.websiteUrl || '')
    setFormDescription(kit.profile.tagline || kit.description || '')
    setFormColor(kit.profile.primaryColor || kit.color || '#1725d6')
    setKitModalMode('update')
  }

  const handleSubmitKit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formName.trim()) return
    setSubmittingKit(true)
    try {
      const created = await api.generateBrandBrainKit({
        brandId: kitModalMode === 'update' && selectedKit ? selectedKit.id : undefined,
        name: formName.trim(),
        websiteUrl: formWebsite.trim() || undefined,
        description: formDescription.trim() || undefined,
        primaryColor: formColor || undefined,
      })
      notify(
        kitModalMode === 'update'
          ? `Brand Kit "${created.name}" atualizado com sucesso.`
          : `Brand Kit "${created.name}" criado e analisado no Brand Brain!`,
      )
      setKitModalMode(null)
      setRefreshTick((t) => t + 1)
      openKit(created.id)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Não foi possível salvar o Brand Kit.')
    } finally {
      setSubmittingKit(false)
    }
  }

  const handleUploadFileToFolder = async (files: FileList | null) => {
    const folderId = uploadTargetFolderRef.current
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
    notify(`Cor ${hex} copiada!`)
    setTimeout(() => setCopiedHex((curr) => (curr === hex ? null : curr)), 1600)
  }

  const activeSectionMeta =
    DESIGN_SECTIONS.find((s) => s.id === activeSection) ||
    STRATEGY_SECTIONS.find((s) => s.id === activeSection) ||
    { id: 'files' as const, label: 'Arquivos' }

  const renderBrandCover = (kit: BrandBrainKit, compact = false) => (
    <div
      className={`ss-bb-cover${compact ? ' is-compact' : ''}`}
      style={{ background: kit.profile.primaryColor || kit.color || '#1725d6' }}
    >
      {kit.profile.logoUrl ? (
        <img src={kit.profile.logoUrl} alt={kit.name} className="ss-bb-cover__img" />
      ) : (
        <span className="ss-bb-cover__monogram">{kit.initials}</span>
      )}
    </div>
  )

  const renderSectionBody = (kit: BrandBrainKit) => {
    const p = kit.profile
    if (sectionViewMode === 'markdown') {
      return (
        <pre className="ss-bb-md-view">
          <code>{buildSectionMarkdown(kit, activeSection)}</code>
        </pre>
      )
    }

    switch (activeSection) {
      case 'logo': {
        const logoFolder = kit.folders?.find((f) => /logo/i.test(f.name))
        return (
          <div className="ss-bb-section-stack">
            <div className="ss-bb-subblock">
              <h4>Símbolo {kit.name} <span>2</span></h4>
              <div className="ss-bb-logo-grid">
                <div className="ss-bb-logo-tile">
                  <div className="ss-bb-logo-tile__stage is-light" style={{ color: p.primaryColor }}>
                    {p.logoUrl ? <img src={p.logoUrl} alt={kit.name} /> : <strong>{kit.initials}</strong>}
                  </div>
                  <footer>
                    <span>Principal</span>
                    <button type="button" title="Baixar especificação" onClick={() => downloadMarkdown(`${kit.name}-logo.md`, buildSectionMarkdown(kit, 'logo'))}>
                      <Download size={13} />
                    </button>
                  </footer>
                </div>
                <div className="ss-bb-logo-tile">
                  <div className="ss-bb-logo-tile__stage" style={{ background: p.primaryColor, color: '#ffffff' }}>
                    {p.logoUrl ? <img src={p.logoUrl} alt={kit.name} /> : <strong>{kit.initials}</strong>}
                  </div>
                  <footer>
                    <span>Branco</span>
                    <button type="button" title="Baixar especificação" onClick={() => downloadMarkdown(`${kit.name}-logo.md`, buildSectionMarkdown(kit, 'logo'))}>
                      <Download size={13} />
                    </button>
                  </footer>
                </div>
              </div>
            </div>

            <div className="ss-bb-subblock">
              <h4>Assinaturas (Lockups) <span>2</span></h4>
              <div className="ss-bb-logo-grid">
                <div className="ss-bb-logo-tile">
                  <div className="ss-bb-logo-tile__stage is-light" style={{ color: p.primaryColor }}>
                    <span className="ss-bb-lockup-word">{kit.name.toLowerCase()}</span>
                  </div>
                  <footer><span>Claro</span></footer>
                </div>
                <div className="ss-bb-logo-tile">
                  <div className="ss-bb-logo-tile__stage is-dark">
                    <span className="ss-bb-lockup-word">{kit.name.toLowerCase()}</span>
                  </div>
                  <footer><span>Escuro</span></footer>
                </div>
              </div>
            </div>

            {logoFolder && logoFolder.resources.length > 0 && (
              <div className="ss-bb-subblock">
                <h4>Arquivos de logo enviados <span>{logoFolder.resources.length}</span></h4>
                <div className="ss-bb-logo-grid">
                  {logoFolder.resources.map((res) => (
                    <div key={res.id} className="ss-bb-logo-tile">
                      <div className="ss-bb-logo-tile__stage is-light">
                        {res.fileUrl ? <img src={res.fileUrl} alt={res.name} /> : <FileText size={24} />}
                      </div>
                      <footer>
                        <span>{res.name}</span>
                        {res.fileUrl && (
                          <a href={res.fileUrl} download={res.name} title="Baixar">
                            <Download size={13} />
                          </a>
                        )}
                      </footer>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )
      }

      case 'logoUsage':
        return (
          <div className="ss-bb-section-stack">
            <div className="ss-bb-two-col">
              <div className="ss-bb-rule-card is-do">
                <strong>Faça</strong>
                <ul>
                  {p.logoUsage.dos.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </div>
              <div className="ss-bb-rule-card is-dont">
                <strong>Evite</strong>
                <ul>
                  {p.logoUsage.donts.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </div>
            </div>
            <div className="ss-bb-note-box">
              <strong>Área de respiro</strong>
              <p>{p.logoUsage.clearSpace}</p>
            </div>
          </div>
        )

      case 'colours':
        return (
          <div className="ss-bb-swatch-grid">
            {p.palette.map((c) => (
              <button
                key={c.hex + c.name}
                type="button"
                className="ss-bb-swatch-card"
                onClick={() => copyHex(c.hex)}
              >
                <div className="ss-bb-swatch-card__color" style={{ background: c.hex }} />
                <div className="ss-bb-swatch-card__meta">
                  <strong>{c.name}</strong>
                  <code>{copiedHex === c.hex ? 'Copiado!' : c.hex.toUpperCase()}</code>
                  <small>{c.role}</small>
                </div>
              </button>
            ))}
          </div>
        )

      case 'colourPairing':
        return (
          <div className="ss-bb-pairing-grid">
            {p.colourPairing.map((pair) => (
              <div key={pair.name} className="ss-bb-pairing-card">
                <div
                  className="ss-bb-pairing-card__preview"
                  style={{ background: pair.background, color: pair.foreground }}
                >
                  <span style={{ color: pair.accent }}>Aa</span>
                  <strong>{pair.name}</strong>
                  <p>{kit.name} — contraste aprovado para produção.</p>
                </div>
                <div className="ss-bb-pairing-card__foot">
                  <small>{pair.usage}</small>
                  <div>
                    <code>{pair.background}</code>
                    <code>{pair.foreground}</code>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )

      case 'typography':
        return (
          <div className="ss-bb-section-stack">
            {p.fonts.map((f) => (
              <div key={f.name + f.role} className="ss-bb-type-card">
                <div className="ss-bb-type-card__head">
                  <strong>{f.name}</strong>
                  <span>{f.role}</span>
                </div>
                <p className="ss-bb-type-card__sample" style={{ fontFamily: `'${f.name}', sans-serif` }}>
                  {f.sample}
                </p>
                <div className="ss-bb-type-card__glyphs">
                  Aa Bb Cc Dd Ee Ff Gg Hh Ii Jj Kk Ll Mm Nn Oo Pp Qq Rr Ss Tt Uu Vv Ww Xx Yy Zz · 0123456789
                </div>
              </div>
            ))}
          </div>
        )

      case 'iconography':
        return (
          <div className="ss-bb-section-stack">
            <div className="ss-bb-note-box">
              <strong>{p.iconography.style}</strong>
              <p>{p.iconography.stroke}</p>
            </div>
            <ul className="ss-bb-bullet-list">
              {p.iconography.guidelines.map((g) => <li key={g}>{g}</li>)}
            </ul>
          </div>
        )

      case 'illustrations':
        return (
          <div className="ss-bb-section-stack">
            <div className="ss-bb-note-box">
              <strong>Direção ilustrativa</strong>
              <p>{p.illustrations.style}</p>
            </div>
            <ul className="ss-bb-bullet-list">
              {p.illustrations.guidelines.map((g) => <li key={g}>{g}</li>)}
            </ul>
          </div>
        )

      case 'buttons':
        return (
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
                <small>{b.variant} · {b.bg} · radius {b.radius}</small>
              </div>
            ))}
          </div>
        )

      case 'brandStrategy':
        return (
          <div className="ss-bb-section-stack">
            <div className="ss-bb-note-box">
              <strong>Missão</strong>
              <p>{p.strategy.brandStrategy.mission}</p>
            </div>
            <div className="ss-bb-note-box">
              <strong>Posicionamento</strong>
              <p>{p.strategy.brandStrategy.positioning}</p>
            </div>
            <div className="ss-bb-pillars">
              {p.strategy.brandStrategy.pillars.map((pillar) => (
                <span key={pillar} className="ss-bb-pillar-pill">{pillar}</span>
              ))}
            </div>
          </div>
        )

      case 'products':
        return (
          <div className="ss-bb-section-stack">
            {p.strategy.products.map((prod) => (
              <div key={prod.name} className="ss-bb-note-box">
                <strong>{prod.name}</strong>
                <p>{prod.description}</p>
              </div>
            ))}
          </div>
        )

      case 'toneOfVoice':
        return (
          <div className="ss-bb-section-stack">
            <div className="ss-bb-note-box">
              <strong>Resumo do tom de voz</strong>
              <p>{p.strategy.toneOfVoice.summary}</p>
            </div>
            <div className="ss-bb-two-col">
              {p.strategy.toneOfVoice.principles.map((pr) => (
                <div key={pr.title} className="ss-bb-note-box">
                  <strong>{pr.title}</strong>
                  <p>{pr.detail}</p>
                </div>
              ))}
            </div>
          </div>
        )

      case 'audiences':
        return (
          <div className="ss-bb-section-stack">
            {p.strategy.audiences.map((aud) => (
              <div key={aud.segment} className="ss-bb-note-box">
                <strong>{aud.segment}</strong>
                <p><strong>Dor:</strong> {aud.pain}</p>
                <p><strong>Mensagem-chave:</strong> {aud.message}</p>
              </div>
            ))}
          </div>
        )

      case 'proofPoints':
        return (
          <div className="ss-bb-two-col">
            {p.strategy.proofPoints.map((pp) => (
              <div key={pp.label} className="ss-bb-note-box">
                <small style={{ color: '#6b7570' }}>{pp.label}</small>
                <strong style={{ fontSize: 18, display: 'block', margin: '4px 0' }}>{pp.value}</strong>
                <p>{pp.context}</p>
              </div>
            ))}
          </div>
        )

      case 'files':
        return (
          <div className="ss-bb-files-grid">
            {(kit.folders || []).map((folder) => (
              <div key={folder.id} className="ss-bb-folder-row">
                <div>
                  <strong><Folder size={14} /> {folder.name}</strong>
                  <small>{folder.resources.length === 0 ? 'Pasta vazia' : `${folder.resources.length} arquivo(s)`}</small>
                </div>
                <button
                  type="button"
                  className="ss-bb-outline-btn"
                  disabled={uploadingFolderId === folder.id}
                  onClick={() => {
                    uploadTargetFolderRef.current = folder.id
                    fileInputRef.current?.click()
                  }}
                >
                  <Upload size={13} /> {uploadingFolderId === folder.id ? 'Enviando...' : 'Enviar'}
                </button>
              </div>
            ))}
          </div>
        )
    }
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
            {kits.map((kit) => {
              const isOpen = selectedKit?.id === kit.id
              return (
                <div key={kit.id} className="ss-bb-kit-branch">
                  <button
                    type="button"
                    className={`ss-bb-nav-item${isOpen ? ' is-open' : ''}`}
                    onClick={() => openKit(kit.id)}
                  >
                    <span className="ss-bb-kit-dot" style={{ borderColor: kit.profile.primaryColor || kit.color }} />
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
                          className={activeSection === id ? 'is-active' : ''}
                          onClick={() => setActiveSection(id)}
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
                          className={activeSection === id ? 'is-active' : ''}
                          onClick={() => setActiveSection(id)}
                        >
                          <Icon size={13} />
                          <span>{label}</span>
                        </button>
                      ))}

                      <button
                        type="button"
                        className={`ss-bb-subnav-files${activeSection === 'files' ? ' is-active' : ''}`}
                        onClick={() => setActiveSection('files')}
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
      <main className="ss-bb-main">
        {!selectedKit ? (
          /* OVERVIEW (Prints 1, 2, 3) */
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
                  Brand kits <strong>{kits.length}</strong>
                </span>
                <div className="ss-bb-overview-controls">
                  <button type="button" className="ss-lib-icon-btn" aria-label="Filtrar" title="Filtrar">
                    <ListFilter size={14} />
                  </button>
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
              ) : (
                <div className={viewMode === 'grid' ? 'ss-bb-cards-grid' : 'ss-bb-cards-list'}>
                  {kits.map((kit) => {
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
                          {renderBrandCover(kit)}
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
                            {kit.assetsCount} assets · {kit.sectionsCount} seções · {relativeUpdated(kit.updatedAt)}
                          </small>
                        </div>
                      </article>
                    )
                  })}

                  <button type="button" className="ss-bb-add-card" onClick={openNewKitModal} aria-label="Criar novo brand kit">
                    <span><Plus size={18} /></span>
                  </button>
                </div>
              )}
            </div>
          </>
        ) : (
          /* BRAND KIT DETAIL VIEW (Print 4) */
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
                <button type="button" className="ss-bb-outline-btn" onClick={() => openUpdateKitModal(selectedKit)}>
                  <Pencil size={13} /> Atualizar
                </button>
                <button type="button" className="ss-bb-primary-btn" onClick={() => copyKitLink(selectedKit)}>
                  <Share2 size={13} /> Compartilhar
                </button>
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
                    </div>
                  )}
                </div>
              </div>
            </header>

            <div className="ss-bb-detail-wrap">
              {/* Brand Hero */}
              <section className="ss-bb-hero">
                {renderBrandCover(selectedKit, true)}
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
                  className={activeDetailTab === 'design' ? 'is-active' : ''}
                  onClick={() => setActiveSection('logo')}
                >
                  Design <small>8</small>
                </button>
                <button
                  type="button"
                  className={activeDetailTab === 'strategy' ? 'is-active' : ''}
                  onClick={() => setActiveSection('brandStrategy')}
                >
                  Estratégia <small>5</small>
                </button>
                <button
                  type="button"
                  className={activeDetailTab === 'files' ? 'is-active' : ''}
                  onClick={() => setActiveSection('files')}
                >
                  Arquivos
                </button>
              </div>

              {/* Two-column Body: Active Section + Sources Rail */}
              <div className="ss-bb-detail-grid">
                <section className="ss-bb-section-card">
                  <header className="ss-bb-section-card__head">
                    <div className="ss-bb-section-card__title">
                      <h3>{activeSectionMeta.label}</h3>
                      <span className="ss-bb-complete-pill">Completo</span>
                    </div>
                    {activeSection !== 'files' && (
                      <div className="ss-bb-section-card__tools">
                        <button
                          type="button"
                          className="ss-bb-icon-plain"
                          title="Copiar Markdown desta seção"
                          onClick={() => {
                            void navigator.clipboard?.writeText(buildSectionMarkdown(selectedKit, activeSection))
                            notify('Markdown da seção copiado!')
                          }}
                        >
                          <Copy size={14} />
                        </button>
                        <div className="ss-lib-view-switch" role="group" aria-label="Modo Visual ou Markdown">
                          <button
                            type="button"
                            className={sectionViewMode === 'visual' ? 'is-active' : ''}
                            title="Visual"
                            onClick={() => setSectionViewMode('visual')}
                          >
                            <Eye size={13} />
                          </button>
                          <button
                            type="button"
                            className={sectionViewMode === 'markdown' ? 'is-active' : ''}
                            title="Markdown"
                            onClick={() => setSectionViewMode('markdown')}
                          >
                            <Code2 size={13} />
                          </button>
                        </div>
                      </div>
                    )}
                  </header>

                  {renderSectionBody(selectedKit)}
                </section>

                <aside className="ss-bb-sources-card">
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
            </div>
          </>
        )}
      </main>

      {/* New / Update Brand Kit Modal */}
      {kitModalMode && (
        <div className="ss-lib-modal-backdrop" onClick={() => setKitModalMode(null)}>
          <form className="ss-lib-modal" onClick={(e) => e.stopPropagation()} onSubmit={(e) => void handleSubmitKit(e)}>
            <header>
              <strong>{kitModalMode === 'update' ? 'Atualizar Brand Kit' : 'Novo Brand Kit'}</strong>
              <button type="button" aria-label="Fechar" onClick={() => setKitModalMode(null)}>
                <X size={16} />
              </button>
            </header>
            <label>
              <span>Nome da marca</span>
              <input
                autoFocus
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Ex.: Asterysko, Fauves, Allyo..."
              />
            </label>
            <label>
              <span>Site oficial (opcional — extraímos cores, fontes e páginas)</span>
              <input
                value={formWebsite}
                onChange={(e) => setFormWebsite(e.target.value)}
                placeholder="https://suamarca.com.br"
              />
            </label>
            <label>
              <span>Resumo / proposta de valor</span>
              <input
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Uma frase que resume o que a marca faz"
              />
            </label>
            <label>
              <span>Cor principal</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <input
                  type="color"
                  value={formColor}
                  onChange={(e) => setFormColor(e.target.value)}
                  style={{ width: 44, height: 36, padding: 2, cursor: 'pointer' }}
                />
                <input
                  value={formColor}
                  onChange={(e) => setFormColor(e.target.value)}
                  style={{ flex: 1 }}
                />
              </div>
            </label>
            <footer>
              <button type="button" className="ss-lib-upload-btn" onClick={() => setKitModalMode(null)}>
                Cancelar
              </button>
              <button type="submit" className="ss-bb-primary-btn" disabled={submittingKit || !formName.trim()}>
                {submittingKit ? 'Analisando...' : kitModalMode === 'update' ? 'Salvar alterações' : 'Criar Brand Kit'}
              </button>
            </footer>
          </form>
        </div>
      )}
    </div>
  )
}

import { type FormEvent, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Download, FileText, FolderPlus, LayoutGrid, List, Palette, PanelLeft, Search, Trash2, Upload, X } from 'lucide-react'
import { useApp } from '../AppContext'
import { figmaAsset } from '../assets/figma'
import { SsIcon } from '../components/SupersideIcons'
import { api, type BrandKitFolder as ApiBrandKitFolder } from '../services/api'

type FolderPreview = 'logos' | 'colors' | 'type' | 'images' | 'ui'
type BrandResource = ApiBrandKitFolder['resources'][number]
type BrandFolder = Omit<ApiBrandKitFolder, 'preview'> & { preview: FolderPreview }

const folderPreviews: FolderPreview[] = ['logos', 'colors', 'type', 'images', 'ui']
const folderTypeOptions: Array<{ value: FolderPreview; label: string }> = [
  { value: 'images', label: 'Imagens e referências' },
  { value: 'logos', label: 'Logotipos' },
  { value: 'colors', label: 'Cores' },
  { value: 'type', label: 'Tipografias' },
  { value: 'ui', label: 'Componentes de UI' },
]

const DESIGN_SECTIONS = ['Logo', 'Uso do logo', 'Cores', 'Combinações', 'Tipografia', 'Iconografia', 'Ilustrações', 'Botões']
const STRATEGY_SECTIONS = ['Estratégia de marca', 'Produtos e arquitetura', 'Tom de voz', 'Públicos', 'Provas de valor']
const DEFAULT_KIT_COLORS: Array<[string, string]> = [
  ['Azul', '#1A1FD3'],
  ['Marinho', '#06074C'],
  ['Celeste', '#85D4FF'],
  ['Fundo', '#ECF1F3'],
  ['Tinta', '#1E1E1E'],
  ['Neutro', '#707C87'],
]

function BrandFolderArt({ preview }: { preview: FolderPreview }) {
  return (
    <div className={`brand-art brand-art--${preview}`} aria-hidden="true">
      {preview === 'logos' && (
        <div className="brand-art__logo-files">
          <img className="brand-art__logo-file brand-art__logo-file--ai" src={figmaAsset('brand.imgGroup1410119722')} alt="" />
          <img className="brand-art__logo-file brand-art__logo-file--png" src={figmaAsset('brand.imgGroup1410119721')} alt="" />
          <span className="brand-art__extension brand-art__extension--ai">.ai</span>
          <span className="brand-art__extension brand-art__extension--png">.png</span>
        </div>
      )}
      {preview === 'colors' && (
        <div className="brand-art__folder-stack">
          <i className="brand-art__card brand-art__card--sage" />
          <i className="brand-art__card brand-art__card--lime" />
          <i className="brand-art__card brand-art__card--ink" />
          <i className="brand-art__folder-glass" />
          <img className="brand-art__folder-front" src={figmaAsset('brand.imgGroup1410119725')} alt="" />
        </div>
      )}
      {preview === 'type' && (
        <div className="brand-art__folder-stack brand-art__folder-stack--type">
          <i className="brand-art__card brand-art__card--blue"><b>Aa</b></i>
          <i className="brand-art__card brand-art__card--lime"><img src="/assets/figma/brand_season_ampersand.png" alt="" /></i>
          <i className="brand-art__card brand-art__card--sky"><b>Aa</b></i>
          <i className="brand-art__folder-glass" />
          <img className="brand-art__folder-front" src={figmaAsset('brand.imgGroup1410119725')} alt="" />
        </div>
      )}
      {preview === 'images' && (
        <div className="brand-art__image-stack"><i /><i /><i /><i /></div>
      )}
      {preview === 'ui' && (
        <div className="brand-art__ui-stack">
          <i className="brand-art__ui-card brand-art__ui-card--season"><img src="/assets/figma/brand_season_aa.png" alt="" /></i>
          <i className="brand-art__ui-card brand-art__ui-card--jakarta">Aa</i>
        </div>
      )}
    </div>
  )
}

const fileExtension = (name: string) => (name.includes('.') ? name.split('.').pop()!.toUpperCase().slice(0, 5) : 'ARQ')
const formatSize = (bytes: number) => bytes >= 1024 * 1024
  ? `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(bytes / 1024 / 1024)} MB`
  : `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(Math.max(1, bytes / 1024))} KB`

function ResourcePreview({ folder, resource }: { folder: BrandFolder; resource: BrandResource }) {
  if (resource.fileUrl && resource.contentType?.startsWith('image/')) return <img className="brand-resource__uploaded-image" src={resource.fileUrl} alt="" />
  if (folder.preview === 'colors' || resource.tone) return <span className="brand-resource__color" style={{ background: resource.tone }} />
  if (resource.fileUrl) return <span className="bk-ext-badge"><FileText size={26} strokeWidth={1.5} />{fileExtension(resource.name)}</span>
  if (folder.preview === 'type') return <span className="brand-resource__type">Aa</span>
  if (folder.preview === 'images') return <span className="brand-resource__image" />
  if (folder.preview === 'ui') return <span className="brand-resource__ui"><i /><i /><i /></span>
  return <span className="brand-resource__logo">allyo</span>
}

export function BrandKitPage() {
  const navigate = useNavigate()
  const { notify, brands } = useApp()
  const [searchParams, setSearchParams] = useSearchParams()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [folderState, setFolderState] = useState<{ brandId: string; folder: string } | null>(null)
  const [folderResult, setFolderResult] = useState<{ brandId: string; items: BrandFolder[] } | null>(null)
  const [uploading, setUploading] = useState(false)
  const [showNewFolder, setShowNewFolder] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const [newFolderType, setNewFolderType] = useState<FolderPreview>('images')
  const [showNewColor, setShowNewColor] = useState(false)
  const [newColorName, setNewColorName] = useState('')
  const [newColorHex, setNewColorHex] = useState('#004c46')
  const [saving, setSaving] = useState(false)
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [sortOrder, setSortOrder] = useState<'recent' | 'name'>('recent')
  const [sectionTab, setSectionTab] = useState<'design' | 'strategy' | 'files'>('design')
  const [selectedSubsection, setSelectedSubsection] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [dragging, setDragging] = useState(false)
  const dragDepth = useRef(0)
  const fileInput = useRef<HTMLInputElement>(null)
  const selectedBrandId = searchParams.get('marca')
  const folders = folderResult?.brandId === selectedBrandId ? folderResult.items : []
  const loadingFolders = Boolean(selectedBrandId && folderResult?.brandId !== selectedBrandId)
  const activeFolder = folderState?.brandId === selectedBrandId ? folderState.folder : null
  const selectedFolder = folders.find((folder) => folder.id === activeFolder)
  const selectedBrand = brands.find((brand) => brand.id === selectedBrandId)

  const sortedBrands = sortOrder === 'name'
    ? [...brands].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    : brands

  useEffect(() => {
    let active = true
    if (!selectedBrandId) return () => { active = false }
    api.getBrandKit(selectedBrandId)
      .then((items) => {
        if (!active) return
        setFolderResult({
          brandId: selectedBrandId,
          items: items.filter((item) => folderPreviews.includes(item.preview as FolderPreview)) as BrandFolder[],
        })
      })
      .catch(() => {
        if (active) {
          setFolderResult({ brandId: selectedBrandId, items: [] })
          notify('Não foi possível carregar os recursos desta marca')
        }
      })
    return () => { active = false }
  }, [notify, selectedBrandId])

  const selectBrand = (brandId: string | null) => {
    setFolderState(null)
    setSelectedSubsection(null)
    setSectionTab('design')
    setSearchParams(brandId ? { marca: brandId } : {})
  }

  const reloadFolders = async (brandId: string) => {
    const items = await api.getBrandKit(brandId)
    setFolderResult({
      brandId,
      items: items.filter((item) => folderPreviews.includes(item.preview as FolderPreview)) as BrandFolder[],
    })
  }

  const createFolder = async (event: FormEvent) => {
    event.preventDefault()
    if (!selectedBrandId || !newFolderName.trim()) return
    setSaving(true)
    try {
      await api.createBrandKitFolder({ brandId: selectedBrandId, name: newFolderName.trim(), preview: newFolderType })
      await reloadFolders(selectedBrandId)
      setNewFolderName('')
      setNewFolderType('images')
      setShowNewFolder(false)
      notify('Pasta criada no Brand Kit')
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Não foi possível criar a pasta')
    } finally {
      setSaving(false)
    }
  }

  const addColor = async (event: FormEvent) => {
    event.preventDefault()
    if (!selectedFolder || !selectedBrandId || !newColorName.trim()) return
    setSaving(true)
    try {
      await api.addBrandKitResource({
        folderId: selectedFolder.id,
        name: newColorName.trim(),
        meta: newColorHex.toUpperCase(),
        tone: newColorHex,
      })
      await reloadFolders(selectedBrandId)
      setNewColorName('')
      setShowNewColor(false)
      notify('Cor adicionada ao Brand Kit')
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Não foi possível adicionar a cor')
    } finally {
      setSaving(false)
    }
  }

  const removeResource = async (resource: BrandResource) => {
    if (!selectedBrandId || !window.confirm(`Remover "${resource.name}" do Brand Kit?`)) return
    try {
      await api.deleteBrandKitResource(resource.id)
      await reloadFolders(selectedBrandId)
      notify('Item removido')
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Não foi possível remover o item')
    }
  }

  const removeFolder = async (folder: BrandFolder) => {
    if (!selectedBrandId || !window.confirm(`Excluir a pasta "${folder.name}" e todos os itens dela?`)) return
    try {
      await api.deleteBrandKitFolder(folder.id)
      setFolderState(null)
      await reloadFolders(selectedBrandId)
      notify('Pasta excluída')
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Não foi possível excluir a pasta')
    }
  }

  const changeFolder = (folder: string | null) => {
    setFolderState(folder && selectedBrandId ? { brandId: selectedBrandId, folder } : null)
  }

  const uploadFiles = async (fileList?: FileList | File[] | null) => {
    const files = Array.from(fileList || [])
    if (files.length === 0 || !selectedFolder || !selectedBrandId) return
    setUploading(true)
    let sent = 0
    try {
      for (const file of files) {
        notify(`Enviando ${file.name}${files.length > 1 ? ` (${sent + 1}/${files.length})` : ''}...`)
        const uploaded = await api.uploadFile(file, 'brand-kit')
        await api.addBrandKitResource({
          folderId: selectedFolder.id,
          name: file.name,
          meta: `${fileExtension(file.name)} · ${formatSize(file.size)}`,
          fileKey: uploaded.fileKey,
          contentType: uploaded.contentType,
          sizeBytes: uploaded.sizeBytes,
        })
        sent += 1
      }
      notify(sent === 1 ? 'Arquivo adicionado ao Brand Kit' : `${sent} arquivos adicionados ao Brand Kit`)
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Não foi possível enviar o arquivo')
    } finally {
      if (sent > 0) await reloadFolders(selectedBrandId)
      setUploading(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  const copyText = (text: string, label: string) => {
    void navigator.clipboard?.writeText(text)
    notify(`${label} copiado.`)
  }

  const realColorResources = folders
    .filter((f) => f.preview === 'colors')
    .flatMap((f) => f.resources.filter((r) => Boolean(r.tone)))
  const kitColors: Array<[string, string]> = realColorResources.length > 0
    ? realColorResources.map((r) => [r.name, r.tone || r.meta])
    : DEFAULT_KIT_COLORS

  const visibleResources = selectedFolder
    ? selectedFolder.resources.filter((resource) => `${resource.name} ${resource.meta}`.toLowerCase().includes(query.trim().toLowerCase()))
    : []

  const activeSections = (sectionTab === 'strategy' ? STRATEGY_SECTIONS : DESIGN_SECTIONS).filter(
    (item) => !selectedSubsection || selectedSubsection === item
  )

  return (
    <div className="page-split">
      <aside className={`section-sidebar${sidebarCollapsed ? ' collapsed' : ''}`} aria-label="Brand Kit">
        <header>
          <button
            type="button"
            className="ui-icon"
            aria-label={sidebarCollapsed ? 'Mostrar barra lateral' : 'Ocultar barra lateral'}
            onClick={() => setSidebarCollapsed((c) => !c)}
          >
            <PanelLeft size={16} strokeWidth={1.7} />
          </button>
          <h2>Brand Kit</h2>
        </header>

        <div className="sidebar-body">
          <button
            type="button"
            className={`side-link${!selectedBrand ? ' is-active' : ''}`}
            onClick={() => selectBrand(null)}
          >
            <SsIcon id="library" />
            <span>Visão geral</span>
          </button>

          <small className="nav-caption">Brand kits</small>
          {brands.map((brand) => (
            <button
              key={brand.id}
              type="button"
              className={`side-link${selectedBrandId === brand.id && !selectedSubsection && !activeFolder ? ' is-active' : ''}`}
              onClick={() => selectBrand(brand.id)}
            >
              <SsIcon id="brain" />
              <span>{brand.name}</span>
            </button>
          ))}

          {selectedBrand && (
            <>
              <small className="nav-caption">Design</small>
              {DESIGN_SECTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`side-link${sectionTab === 'design' && selectedSubsection === item && !activeFolder ? ' is-active' : ''}`}
                  onClick={() => {
                    changeFolder(null)
                    setSectionTab('design')
                    setSelectedSubsection(selectedSubsection === item ? null : item)
                  }}
                >
                  <SsIcon id="brief" />
                  <span>{item}</span>
                </button>
              ))}

              <small className="nav-caption">Estratégia</small>
              {STRATEGY_SECTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`side-link${sectionTab === 'strategy' && selectedSubsection === item && !activeFolder ? ' is-active' : ''}`}
                  onClick={() => {
                    changeFolder(null)
                    setSectionTab('strategy')
                    setSelectedSubsection(selectedSubsection === item ? null : item)
                  }}
                >
                  <SsIcon id="brief" />
                  <span>{item}</span>
                </button>
              ))}

              <button
                type="button"
                className={`side-link${sectionTab === 'files' && !activeFolder ? ' is-active' : ''}`}
                style={{ marginTop: 8 }}
                onClick={() => {
                  changeFolder(null)
                  setSelectedSubsection(null)
                  setSectionTab('files')
                }}
              >
                <SsIcon id="projects" />
                <span>Arquivos ({folders.length})</span>
              </button>
            </>
          )}
        </div>
      </aside>

      <section className="page-body">
        {!selectedBrand ? (
          <>
            <header className="page-heading">
              <h1>Brand Kit</h1>
              <div className="ui-tools">
                <button type="button" className="ui-button primary" onClick={() => navigate('/conta?tab=marcas')}>
                  <SsIcon id="add" /> Novo Brand Kit
                </button>
              </div>
            </header>

            <div className="brand-width">
              <div className="ui-bar">
                <div className="ui-tools">
                  <strong>Brand kits</strong>
                  <span className="ui-badge">{brands.length}</span>
                </div>
                <div className="ui-tools">
                  <details className="ui-dropdown">
                    <summary className="ui-button">
                      <SsIcon id="chevron" /> {sortOrder === 'name' ? 'Nome (A–Z)' : 'Mais recentes'}
                    </summary>
                    <div className="ui-menu">
                      <button type="button" aria-pressed={sortOrder === 'recent'} onClick={(e) => { setSortOrder('recent'); e.currentTarget.closest('details')?.removeAttribute('open') }}>
                        <span>Mais recentes</span><span aria-hidden="true">{sortOrder === 'recent' ? '✓' : ''}</span>
                      </button>
                      <button type="button" aria-pressed={sortOrder === 'name'} onClick={(e) => { setSortOrder('name'); e.currentTarget.closest('details')?.removeAttribute('open') }}>
                        <span>Nome (A–Z)</span><span aria-hidden="true">{sortOrder === 'name' ? '✓' : ''}</span>
                      </button>
                    </div>
                  </details>

                  <div className="ui-tabs" role="group" aria-label="Modo de visualização">
                    <button type="button" className="ui-tab" aria-pressed={viewMode === 'grid'} onClick={() => setViewMode('grid')}>Grade</button>
                    <button type="button" className="ui-tab" aria-pressed={viewMode === 'list'} onClick={() => setViewMode('list')}>Lista</button>
                  </div>
                </div>
              </div>

              <div className={`brand-tiles${viewMode === 'list' ? ' list-mode' : ''}`}>
                {sortedBrands.map((brand) => (
                  <button key={brand.id} type="button" className="brand-tile" onClick={() => selectBrand(brand.id)}>
                    <div className="sample-mark" style={{ background: brand.color || '#1a1fd3' }}>
                      <span>{brand.initials}</span>
                    </div>
                    <div className="tile-caption">
                      <strong>{brand.name}</strong>
                      <small>{brand.description || '13 seções · Atualizado recentemente'}</small>
                    </div>
                  </button>
                ))}
                <button type="button" className="brand-tile new-kit" aria-label="Novo Brand Kit" onClick={() => navigate('/conta?tab=marcas')}>
                  ＋
                </button>
              </div>
            </div>
          </>
        ) : !selectedFolder ? (
          <>
            <header className="page-breadcrumb" style={{ margin: '-28px -36px 24px' }}>
              <div>
                <button type="button" className="breadcrumb-link" onClick={() => selectBrand(null)}>Brand Kit</button>
                <span aria-hidden="true">›</span>
                <strong>{selectedBrand.name}</strong>
              </div>
              <div className="ui-tools">
                <button type="button" className="ui-button" onClick={() => setShowNewFolder(true)}>
                  <SsIcon id="brief" /> Nova pasta
                </button>
                <button type="button" className="ui-button primary" onClick={() => copyText(window.location.href, 'Link do Brand Kit')}>
                  <SsIcon id="attachment" /> Compartilhar
                </button>
              </div>
            </header>

            <div className="brand-width">
              <div className="brand-banner">
                <div className="sample-mark" style={{ background: selectedBrand.color || '#1a1fd3' }}>
                  <span>{selectedBrand.initials}</span>
                </div>
                <div>
                  <h1>{selectedBrand.name}</h1>
                  <p style={{ margin: '6px 0', color: 'var(--muted)' }}>{selectedBrand.description || 'Identidade visual e estratégia da marca'}</p>
                  <small style={{ color: 'var(--muted)' }}>{folders.length} pastas · 13 seções · Atualizado recentemente</small>
                </div>
              </div>

              <div className="ui-tabs brand-tabs" role="tablist" aria-label="Seções do Brand Kit">
                <button
                  type="button"
                  role="tab"
                  aria-selected={sectionTab === 'design'}
                  className={`ui-tab${sectionTab === 'design' ? ' selected' : ''}`}
                  onClick={() => { setSectionTab('design'); setSelectedSubsection(null) }}
                >
                  Design 8
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={sectionTab === 'strategy'}
                  className={`ui-tab${sectionTab === 'strategy' ? ' selected' : ''}`}
                  onClick={() => { setSectionTab('strategy'); setSelectedSubsection(null) }}
                >
                  Estratégia 5
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={sectionTab === 'files'}
                  className={`ui-tab${sectionTab === 'files' ? ' selected' : ''}`}
                  onClick={() => { setSectionTab('files'); setSelectedSubsection(null) }}
                >
                  Arquivos ({folders.length})
                </button>
              </div>

              <div className="brand-columns">
                <div>
                  {sectionTab === 'files' ? (
                    loadingFolders ? (
                      <div className="page-card">Carregando recursos...</div>
                    ) : folders.length === 0 ? (
                      <div className="ui-empty boxed">
                        <div className="empty-icon"><SsIcon id="projects" /></div>
                        <h2>Arquivos da marca</h2>
                        <p>Crie pastas e envie referências oficiais para este Brand Kit.</p>
                        <button type="button" className="ui-button primary" onClick={() => setShowNewFolder(true)}>
                          <SsIcon id="add" /> Nova pasta
                        </button>
                      </div>
                    ) : (
                      <div className="brand-folder-grid" aria-label="Pastas do Brand Kit">
                        {folders.map((folder) => (
                          <button
                            type="button"
                            key={folder.id}
                            className={`brand-folder brand-folder--${folder.preview}`}
                            onClick={() => changeFolder(folder.id)}
                            aria-label={`Abrir ${folder.name}: ${folder.description}`}
                          >
                            <BrandFolderArt preview={folder.preview} />
                            <span className="brand-folder__label">{folder.name}</span>
                            <span className="brand-folder__meta">{folder.count}</span>
                          </button>
                        ))}
                        <button type="button" className="brand-folder brand-folder--new" onClick={() => setShowNewFolder(true)} aria-label="Criar nova pasta">
                          <span className="brand-folder__new-art"><FolderPlus size={34} strokeWidth={1.6} /></span>
                          <span className="brand-folder__label">Nova pasta</span>
                          <span className="brand-folder__meta">Organize seus arquivos</span>
                        </button>
                      </div>
                    )
                  ) : (
                    activeSections.map((heading) => (
                      <section key={heading} className="page-card">
                        <div className="section-title">
                          <h2>{heading}</h2>
                          <span className="ui-badge">Completo</span>
                          <button type="button" className="ui-icon" aria-label={`Copiar ${heading}`} onClick={() => copyText(`${selectedBrand.name} · ${heading}`, heading)}>
                            <SsIcon id="library" />
                          </button>
                        </div>

                        {heading === 'Logo' ? (
                          <>
                            <p>Variações principais de {selectedBrand.name}</p>
                            <div className="brand-swatches">
                              {([
                                ['blue', 'Símbolo claro'],
                                ['', 'Símbolo principal'],
                                ['blue', 'Lockup claro'],
                                ['navy', 'Lockup escuro'],
                              ] as const).map(([mode, label], idx) => (
                                <button key={label} type="button" className="brand-swatch" onClick={() => setSectionTab('files')}>
                                  <div className={`sample-mark ${mode}`} style={mode === '' ? { background: selectedBrand.color || '#1a1fd3' } : undefined}>
                                    <span>{selectedBrand.initials}</span>
                                    {idx >= 2 && <em style={{ fontStyle: 'normal', fontSize: 18, marginLeft: 8 }}>{selectedBrand.name}</em>}
                                  </div>
                                  <small>{label}</small>
                                </button>
                              ))}
                            </div>
                          </>
                        ) : heading === 'Cores' || heading === 'Combinações' ? (
                          <div className="color-swatches">
                            {kitColors.map(([label, hex]) => (
                              <button key={`${label}-${hex}`} type="button" className="color-swatch" onClick={() => copyText(hex, hex)} title={`Copiar ${hex}`}>
                                <span style={{ background: hex }} />
                                <strong>{label}</strong>
                                <small>{hex}</small>
                              </button>
                            ))}
                          </div>
                        ) : heading === 'Tipografia' ? (
                          <>
                            <div className="type-sample">Aa <small>Inter</small></div>
                            <p>Use hierarquia clara, contraste legível e espaçamento consistente entre títulos e corpo.</p>
                          </>
                        ) : heading === 'Botões' ? (
                          <div className="ui-tools">
                            <span className="ui-button primary">Botão primário</span>
                            <span className="ui-button">Botão secundário</span>
                          </div>
                        ) : (
                          <p>
                            {sectionTab === 'strategy'
                              ? `Diretrizes estratégicas de ${selectedBrand.name}. Mantenha um tom direto, consistente e apoiado em provas concretas.`
                              : `Aplique os ativos visuais de ${selectedBrand.name} de forma consistente em todos os formatos e verifique contraste antes da publicação.`}
                          </p>
                        )}
                      </section>
                    ))
                  )}
                </div>

                <aside>
                  <section className="page-card">
                    <h2>Fontes</h2>
                    <p>Site oficial da marca</p>
                    <p>Diretrizes visuais</p>
                    <p>Ativos de design e tipografia</p>
                    {folders.length > 0 && (
                      <button type="button" className="ui-button" style={{ marginTop: 10 }} onClick={() => setSectionTab('files')}>
                        Ver {folders.length} pasta(s)
                      </button>
                    )}
                  </section>
                </aside>
              </div>
            </div>
          </>
        ) : (
          <section
            className={`bk-view${dragging ? ' is-dragging' : ''}`}
            aria-label={selectedFolder.name}
            onDragEnter={(event) => { if (!event.dataTransfer.types.includes('Files')) return; event.preventDefault(); dragDepth.current += 1; setDragging(true) }}
            onDragOver={(event) => { if (event.dataTransfer.types.includes('Files')) event.preventDefault() }}
            onDragLeave={() => { dragDepth.current = Math.max(0, dragDepth.current - 1); if (dragDepth.current === 0) setDragging(false) }}
            onDrop={(event) => { event.preventDefault(); dragDepth.current = 0; setDragging(false); void uploadFiles(event.dataTransfer.files) }}
          >
            <header className="bk-bar">
              <nav className="bk-crumbs" aria-label="Navegação do Brand Kit">
                <button type="button" onClick={() => { setQuery(''); changeFolder(null); selectBrand(null) }}>Brand Kit</button>
                <span aria-hidden="true">›</span>
                <button type="button" onClick={() => { setQuery(''); changeFolder(null) }}>{selectedBrand.name}</button>
                <span aria-hidden="true">›</span>
                <strong aria-current="page"><span className={`bk-crumbs__dot bk-crumbs__dot--${selectedFolder.preview}`} />{selectedFolder.name}</strong>
                <em>{selectedFolder.count}</em>
              </nav>
              <div className="bk-bar__tools">
                <label className="bk-search">
                  <Search size={15} />
                  <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar nesta pasta" aria-label="Buscar nesta pasta" />
                </label>
                <div className="bk-toggle" role="group" aria-label="Modo de visualização">
                  <button type="button" className={viewMode === 'grid' ? 'is-active' : ''} onClick={() => setViewMode('grid')} aria-label="Grade" title="Grade"><LayoutGrid size={16} /></button>
                  <button type="button" className={viewMode === 'list' ? 'is-active' : ''} onClick={() => setViewMode('list')} aria-label="Lista" title="Lista"><List size={16} /></button>
                </div>
                {selectedFolder.preview === 'colors' && (
                  <button type="button" className="bk-btn" onClick={() => setShowNewColor(true)}><Palette size={16} /> Cor</button>
                )}
                <button type="button" className="bk-btn bk-btn--primary" disabled={uploading} onClick={() => fileInput.current?.click()}>
                  <Upload size={16} /> {uploading ? 'Enviando...' : 'Enviar'}
                </button>
                <button type="button" className="bk-icon-btn" onClick={() => void removeFolder(selectedFolder)} aria-label="Excluir pasta" title="Excluir pasta">
                  <Trash2 size={16} />
                </button>
              </div>
              <input ref={fileInput} type="file" hidden multiple accept="image/*,video/*,.pdf,.zip,.ai,.eps,.svg,.woff,.woff2,.otf,.ttf,.txt,.psd,.fig" onChange={(event) => void uploadFiles(event.target.files)} />
            </header>

            {selectedFolder.resources.length === 0 ? (
              <button type="button" className="bk-empty" onClick={() => fileInput.current?.click()}>
                <span className="bk-empty__art"><BrandFolderArt preview={selectedFolder.preview} /></span>
                <strong>{selectedFolder.name} está vazia</strong>
                <span>Arraste arquivos para cá ou clique para enviar. {selectedFolder.description}.</span>
              </button>
            ) : visibleResources.length === 0 ? (
              <div className="brand-kit-empty"><strong>Nada encontrado</strong><span>Nenhum item corresponde a "{query}".</span></div>
            ) : viewMode === 'grid' ? (
              <div className="bk-grid">
                {visibleResources.map((resource) => (
                  <article className="bk-card" key={resource.id}>
                    <button type="button" className="bk-card__open" disabled={!resource.fileUrl} onClick={() => resource.fileUrl && window.open(resource.fileUrl, '_blank', 'noopener,noreferrer')} aria-label={`Abrir ${resource.name}`}>
                      <span className="bk-card__preview"><ResourcePreview folder={selectedFolder} resource={resource} /></span>
                      <span className="bk-card__copy"><strong title={resource.name}>{resource.name}</strong><small>{resource.meta}</small></span>
                    </button>
                    <span className="bk-card__actions">
                      {resource.fileUrl && <a href={resource.fileUrl} download={resource.name} target="_blank" rel="noreferrer" aria-label={`Baixar ${resource.name}`} title="Baixar"><Download size={14} /></a>}
                      <button type="button" onClick={() => void removeResource(resource)} aria-label={`Remover ${resource.name}`} title="Remover"><Trash2 size={14} /></button>
                    </span>
                  </article>
                ))}
              </div>
            ) : (
              <div className="bk-list" role="table">
                <div className="bk-list__head" role="row"><span>Nome</span><span>Detalhes</span><span /></div>
                {visibleResources.map((resource) => (
                  <div className="bk-list__row" role="row" key={resource.id}>
                    <button type="button" className="bk-list__name" disabled={!resource.fileUrl} onClick={() => resource.fileUrl && window.open(resource.fileUrl, '_blank', 'noopener,noreferrer')}>
                      <span className="bk-list__thumb"><ResourcePreview folder={selectedFolder} resource={resource} /></span>
                      <strong title={resource.name}>{resource.name}</strong>
                    </button>
                    <span className="bk-list__meta">{resource.meta}</span>
                    <span className="bk-list__actions">
                      {resource.fileUrl && <a href={resource.fileUrl} download={resource.name} target="_blank" rel="noreferrer" aria-label={`Baixar ${resource.name}`} title="Baixar"><Download size={15} /></a>}
                      <button type="button" onClick={() => void removeResource(resource)} aria-label={`Remover ${resource.name}`} title="Remover"><Trash2 size={15} /></button>
                    </span>
                  </div>
                ))}
              </div>
            )}

            {dragging && <div className="bk-drop" aria-hidden="true"><Upload size={30} /><strong>Solte para enviar para {selectedFolder.name}</strong></div>}
          </section>
        )}
      </section>

      {showNewFolder && createPortal(
        <div className="account-modal" role="dialog" aria-modal="true" aria-labelledby="new-folder-title" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowNewFolder(false) }}>
          <form onSubmit={createFolder}>
            <header><div><h2 id="new-folder-title">Nova pasta</h2><p>Crie uma pasta para organizar os recursos de {selectedBrand?.name}.</p></div><button type="button" onClick={() => setShowNewFolder(false)} aria-label="Fechar"><X size={18} /></button></header>
            <label>Nome da pasta<input value={newFolderName} onChange={(event) => setNewFolderName(event.target.value)} placeholder="Ex.: Campanhas 2026" required autoFocus /></label>
            <label>Tipo de conteúdo<select value={newFolderType} onChange={(event) => setNewFolderType(event.target.value as FolderPreview)}>{folderTypeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
            <footer><button type="button" className="ui-button" onClick={() => setShowNewFolder(false)}>Cancelar</button><button type="submit" className="ui-button primary" disabled={saving || !newFolderName.trim()}>{saving ? 'Criando...' : 'Criar pasta'}</button></footer>
          </form>
        </div>,
        document.body
      )}

      {showNewColor && selectedFolder && createPortal(
        <div className="account-modal" role="dialog" aria-modal="true" aria-labelledby="new-color-title" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowNewColor(false) }}>
          <form onSubmit={addColor}>
            <header><div><h2 id="new-color-title">Adicionar cor</h2><p>Registre uma cor oficial em {selectedFolder.name}.</p></div><button type="button" onClick={() => setShowNewColor(false)} aria-label="Fechar"><X size={18} /></button></header>
            <label>Nome da cor<input value={newColorName} onChange={(event) => setNewColorName(event.target.value)} placeholder="Ex.: Verde principal" required autoFocus /></label>
            <label>Cor<div className="color-field"><input type="color" value={newColorHex} onChange={(event) => setNewColorHex(event.target.value)} /><span>{newColorHex.toUpperCase()}</span></div></label>
            <footer><button type="button" className="ui-button" onClick={() => setShowNewColor(false)}>Cancelar</button><button type="submit" className="ui-button primary" disabled={saving || !newColorName.trim()}>{saving ? 'Salvando...' : 'Adicionar cor'}</button></footer>
          </form>
        </div>,
        document.body
      )}
    </div>
  )
}

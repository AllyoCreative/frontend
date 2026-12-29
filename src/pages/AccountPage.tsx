import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowLeftRight,
  ArrowUpDown,
  ArrowUpRight,
  BookOpen,
  Box,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  CircleDashed,
  CircleUser,
  Clock,
  Contrast,
  Copy,
  CreditCard,
  Download,
  Equal,
  File,
  FileText,
  Film,
  Folder,
  Globe,
  Image,
  Info,
  LayoutGrid,
  ListFilter,
  Megaphone,
  MessageSquare,
  Minus,
  MoreVertical,
  PanelLeft,
  Pencil,
  PieChart,
  Plug,
  Plus,
  Radio,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  TrendingUp,
  Unlink,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useApp } from '../AppContext'
import { api, type AccountAnalyticsSummary, type DataSourceConnectionItem, type ManagedBrandSummary } from '../services/api'
import type { ProjectStatus } from '../types'
import { buildMonthlyBalanceSummary, buildUsageGroups, formatCredits } from '../utils/balanceSummary'
import { extractProjectTeams } from '../utils/projectFilters'

type AccountTab =
  | 'visao'
  | 'analytics'
  | 'creditos'
  | 'uso'
  | 'marcas'
  | 'time'
  | 'integracoes'
  | 'fontes'
  | 'detalhamentos'
  | 'contratos'
  | 'faturas'
  | 'pagamento'

const TEAM_COLORS = ['#cfe8df', '#d9defb', '#f7d5e8', '#f8e5bd', '#cfe5f4', '#dcebc8']

const ACCOUNT_GROUPS: Array<{ caption: string; items: Array<{ id: AccountTab; icon: LucideIcon; label: string }> }> = [
  {
    caption: 'Visão geral',
    items: [
      { id: 'visao', icon: LayoutGrid, label: 'Visão geral' },
      { id: 'analytics', icon: TrendingUp, label: 'Analytics' },
      { id: 'creditos', icon: ArrowLeftRight, label: 'Saldo' },
      { id: 'uso', icon: PieChart, label: 'Uso' },
      { id: 'marcas', icon: CircleUser, label: 'Perfil' },
      { id: 'time', icon: Users, label: 'Membros' },
    ],
  },
  {
    caption: 'Conectores',
    items: [
      { id: 'integracoes', icon: Plug, label: 'Integrações' },
      { id: 'fontes', icon: Radio, label: 'Fontes de dados' },
      { id: 'detalhamentos', icon: Box, label: 'Detalhamentos' },
    ],
  },
  {
    caption: 'Cobrança e faturas',
    items: [
      { id: 'contratos', icon: File, label: 'Plano' },
      { id: 'faturas', icon: FileText, label: 'Faturas' },
      { id: 'pagamento', icon: CreditCard, label: 'Pagamento' },
    ],
  },
]

const ALL_TABS = ACCOUNT_GROUPS.flatMap((g) => g.items)

const RATE_CARD_CATEGORIES = [
  {
    id: 'video-ia',
    label: 'Vídeo com IA',
    items: [
      { icon: Video, title: 'Vídeo conceitual com IA', subtitle: 'Roteiro, cenas geradas por IA e edição final (15–30s)', credits: '12 cr' },
      { icon: Sparkles, title: 'Variações de criativo em vídeo', subtitle: 'Adaptações de ganchos, legendas e formatos 9:16 / 1:1', credits: '6 cr' },
    ],
  },
  {
    id: 'social',
    label: 'Social & display',
    items: [
      { icon: Image, title: 'Carrossel para redes sociais', subtitle: 'Até 8 slides com direção de arte, copy e arquivos editáveis', credits: '4 cr' },
      { icon: LayoutGrid, title: 'Kit de peças estáticas', subtitle: 'Conjunto de 4 peças adaptadas para Feed, Stories e LinkedIn', credits: '5 cr' },
    ],
  },
  {
    id: 'anuncios',
    label: 'Anúncios',
    items: [
      { icon: Megaphone, title: 'Pacote de criativos para mídia paga', subtitle: '6 variações de alto impacto para Meta Ads e Google Display', credits: '8 cr' },
      { icon: TrendingUp, title: 'Iteração orientada a performance', subtitle: 'Novos ângulos visuais baseados nos dados de conversão', credits: '5 cr' },
    ],
  },
  {
    id: 'motion',
    label: 'Motion & vídeo',
    items: [
      { icon: Film, title: 'Motion graphics animado', subtitle: 'Animação de produto ou campanha com trilha e sound design', credits: '10 cr' },
    ],
  },
  {
    id: 'web',
    label: 'Web & documentos',
    items: [
      { icon: Globe, title: 'Landing page de campanha', subtitle: 'Design completo em Figma responsivo (desktop + mobile)', credits: '14 cr' },
      { icon: FileText, title: 'Apresentação executiva / Pitch deck', subtitle: 'Até 15 slides com narrativa visual e gráficos sob medida', credits: '9 cr' },
    ],
  },
] as const

const INDUSTRIES = [
  'Selecione o segmento',
  'Tecnologia e SaaS',
  'E-commerce e Varejo',
  'Serviços Financeiros',
  'Saúde e Bem-estar',
  'Educação',
  'Marketing e Agência',
  'Indústria e Logística',
]

function formatDate(value: string | null | undefined, includeTime = false) {
  if (!value) return 'Não informado'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Não informado'
  return new Intl.DateTimeFormat('pt-BR', includeTime ? { dateStyle: 'short', timeStyle: 'short' } : { dateStyle: 'short' }).format(date)
}

function formatMonthLabel(date: Date) {
  const raw = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(date)
  return raw.charAt(0).toUpperCase() + raw.slice(1).replace(' de ', ' ')
}

function formatCurrency(cents: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100)
}

function Modal({ children, className = '', onClose, labelId }: { children: ReactNode; className?: string; onClose: () => void; labelId: string }) {
  return createPortal(
    <div className={`account-modal ${className}`.trim()} role="dialog" aria-modal="true" aria-labelledby={labelId} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      {children}
    </div>,
    document.body
  )
}

function ProviderBrandIcon({ provider, large }: { provider: string; large?: boolean }) {
  const size = large ? 20 : 15
  const cls = `ds-provider-icon${large ? ' is-lg' : ''}`
  if (provider === 'google-analytics') {
    return (
      <span className={cls} aria-hidden="true">
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <rect x="16" y="4" width="4" height="16" rx="2" fill="#F9AB00" />
          <rect x="10" y="10" width="4" height="10" rx="2" fill="#E37400" />
          <circle cx="6" cy="18" r="2" fill="#E37400" />
        </svg>
      </span>
    )
  }
  if (provider === 'meta-ads') {
    return (
      <span className={cls} aria-hidden="true">
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <path d="M5.5 16.5c-1.8 0-3-1.6-3-4 0-3.2 1.9-6 4.4-6 1.9 0 3.3 1.4 5.1 4.2 1.8-2.8 3.2-4.2 5.1-4.2 2.5 0 4.4 2.8 4.4 6 0 2.4-1.2 4-3 4-1.7 0-2.9-1.2-4.9-4.3l-1.6-2.5-1.6 2.5c-2 3.1-3.2 4.3-4.9 4.3Z" stroke="#0866FF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    )
  }
  if (provider === 'google-ads') {
    return (
      <span className={cls} aria-hidden="true">
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <path d="M12 5a7 7 0 1 0 6.7 9H12v-3.5h10.2c.2.8.3 1.6.3 2.5A10.5 10.5 0 1 1 12 1.5c2.8 0 5.3 1 7.2 2.8l-2.6 2.6A6.9 6.9 0 0 0 12 5Z" fill="#4285F4" />
        </svg>
      </span>
    )
  }
  if (provider === 'linkedin-ads') {
    return (
      <span className={cls} aria-hidden="true">
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <rect x="3" y="3" width="18" height="18" rx="3" fill="#0A66C2" />
          <path d="M8 10v7M8 7.5v.1M12 17v-4a2 2 0 1 1 4 0v4M12 10v7" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      </span>
    )
  }
  if (provider === 'tiktok-ads') {
    return (
      <span className={cls} aria-hidden="true">
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <rect x="3" y="3" width="18" height="18" rx="4" fill="#111111" />
          <path d="M14 7v7.5a2.5 2.5 0 1 1-2-2.45M14 7c.5 1.8 1.8 2.8 3.5 3" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    )
  }
  if (provider === 'reddit-ads') {
    return (
      <span className={cls} aria-hidden="true">
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="9" fill="#FF4500" />
          <circle cx="9.2" cy="12.2" r="1.1" fill="#fff" />
          <circle cx="14.8" cy="12.2" r="1.1" fill="#fff" />
          <path d="M9 15.2c.9.8 2 1.1 3 1.1s2.1-.3 3-1.1" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      </span>
    )
  }
  if (provider === 'northbeam') {
    return (
      <span className={cls} aria-hidden="true">
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="9" fill="#5B5CE6" />
          <path d="M8 15V9l8 6V9" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    )
  }
  return (
    <span className={cls} aria-hidden="true">
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <rect x="3" y="3" width="18" height="18" rx="4" fill="#18181B" />
        <path d="M8 16l4-8 4 8M9.5 13.5h5" stroke="#34D399" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  )
}

export function AccountPage({ onLogout }: { onLogout: () => void }) {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { workspace, currentUser, projects, members, brands, account, addMember, addBrand, updateBrand, archiveBrand, refreshAccount, notify } = useApp()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try { return window.localStorage.getItem('allyo-sidebar-collapsed:conta') === '1' } catch { return false }
  })
  useEffect(() => {
    try { window.localStorage.setItem('allyo-sidebar-collapsed:conta', sidebarCollapsed ? '1' : '0') } catch {}
  }, [sidebarCollapsed])

  const requestedTab = searchParams.get('tab')
  const normalizedTab = requestedTab === 'perfil' ? 'marcas' : requestedTab
  const tab: AccountTab = ALL_TABS.some((item) => item.id === normalizedTab) ? (normalizedTab as AccountTab) : 'visao'

  // Modals
  const [showInvite, setShowInvite] = useState(false)
  const [showBrand, setShowBrand] = useState(false)
  const [editingBrandId, setEditingBrandId] = useState<string | null>(null)
  const [showTeam, setShowTeam] = useState(false)
  const [showCredits, setShowCredits] = useState(false)
  const [editingTeamId, setEditingTeamId] = useState<string | null>(null)
  const [teamMemberDraft, setTeamMemberDraft] = useState<string[]>([])

  // Forms
  const [inviteName, setInviteName] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState('Membro')
  const [brandName, setBrandName] = useState('')
  const [brandDescription, setBrandDescription] = useState('')
  const [brandColor, setBrandColor] = useState('#004c46')
  const [newTeam, setNewTeam] = useState('')
  const [teamColor, setTeamColor] = useState(TEAM_COLORS[0])
  const [saving, setSaving] = useState(false)

  // Data & sub-view UI states
  const [dataSources, setDataSources] = useState<DataSourceConnectionItem[]>([])
  const [oauthProviders, setOauthProviders] = useState<Array<{
    provider: string
    label: string
    category: 'ads' | 'analytics'
    group: 'ads' | 'third_party'
    authType: 'oauth' | 'api_key'
    configured: boolean
    missingEnvHint?: string
  }>>([])
  const [syncingSourceId, setSyncingSourceId] = useState<string | null>(null)
  const [analytics, setAnalytics] = useState<AccountAnalyticsSummary | null>(null)
  const [connectingProvider, setConnectingProvider] = useState<string | null>(null)

  // Dashboard state
  const [teamFilter, setTeamFilter] = useState<'all' | 'mine' | 'other'>('all')

  // Analytics state
  const [analyticsRange, setAnalyticsRange] = useState<'3m' | '6m' | '12m'>('3m')
  const [analyticsHelpful, setAnalyticsHelpful] = useState<'up' | 'down' | null>(null)

  // Balance state
  const [monthOffset, setMonthOffset] = useState(0)
  const [openStarting, setOpenStarting] = useState(true)
  const [openUsed, setOpenUsed] = useState(true)
  const [openInProgress, setOpenInProgress] = useState(true)

  // Usage state
  const [usageSortDesc, setUsageSortDesc] = useState(true)
  const [usageStatusFilter, setUsageStatusFilter] = useState<ProjectStatus | ''>('')
  const [usageTeamFilter, setUsageTeamFilter] = useState('')
  const [usageFilterMenuOpen, setUsageFilterMenuOpen] = useState(false)
  const [collapsedUsageGroups, setCollapsedUsageGroups] = useState<Record<string, boolean>>({})

  // Profile state
  const [accountNameDraft, setAccountNameDraft] = useState<string | null>(null)
  const [industryDraft, setIndustryDraft] = useState(INDUSTRIES[0])
  const [privacyMode, setPrivacyMode] = useState<'private' | 'request' | 'public'>('request')
  const [domainInput, setDomainInput] = useState('')
  const [verifiedDomains, setVerifiedDomains] = useState<string[]>([])
  const [profileDirty, setProfileDirty] = useState(false)
  const [showDeleteAccount, setShowDeleteAccount] = useState(false)
  const [deleteConfirmInput, setDeleteConfirmInput] = useState('')
  const [deletingAccount, setDeletingAccount] = useState(false)

  // Members state
  const [memberSearch, setMemberSearch] = useState('')

  // Data sources state
  const [sourceSearch, setSourceSearch] = useState('')
  const [sourceTab, setSourceTab] = useState<'all' | 'ads' | 'third_party'>('all')
  const [collapsedSourceGroups, setCollapsedSourceGroups] = useState<Record<string, boolean>>({})
  const [propertyPickerConn, setPropertyPickerConn] = useState<DataSourceConnectionItem | null>(null)
  const [selectedPropertyDraft, setSelectedPropertyDraft] = useState('')
  const [savingProperty, setSavingProperty] = useState(false)

  // Plan state
  const [rateCategory, setRateCategory] = useState<string>(RATE_CARD_CATEGORIES[0].id)

  // Invoices state
  const [invoiceFilter, setInvoiceFilter] = useState<'all' | 'paid' | 'open'>('all')

  // Payment details state
  const [billingCompanyDraft, setBillingCompanyDraft] = useState<string | null>(null)
  const [billingStreet, setBillingStreet] = useState('')
  const [billingZip, setBillingZip] = useState('')
  const [billingCity, setBillingCity] = useState('')
  const [billingCountry, setBillingCountry] = useState('Brasil')
  const [contactFirstDraft, setContactFirstDraft] = useState<string | null>(null)
  const [contactLastDraft, setContactLastDraft] = useState<string | null>(null)
  const [contactEmailDraft, setContactEmailDraft] = useState<string | null>(null)

  const accountNameValue = accountNameDraft ?? workspace?.name ?? ''
  const billingCompany = billingCompanyDraft ?? workspace?.name ?? ''
  const contactFirst = contactFirstDraft ?? (currentUser?.name || '').split(' ')[0] ?? ''
  const contactLast = contactLastDraft ?? (currentUser?.name || '').split(' ').slice(1).join(' ') ?? ''
  const contactEmail = contactEmailDraft ?? currentUser?.email ?? ''

  const accountWorkspace = account?.workspace
  const teams = useMemo(() => account?.teams ?? [], [account?.teams])
  const contracts = account?.contracts ?? []
  const creditEntries = useMemo(() => account?.creditTransactions ?? [], [account?.creditTransactions])
  const creditPackages = account?.creditPackages ?? []
  const credits = accountWorkspace?.creditsAvailable ?? workspace?.credits ?? 0
  const allowance = accountWorkspace?.creditAllowance ?? 0
  const creditBank = accountWorkspace?.creditBank ?? 0
  const creditsUsed = accountWorkspace?.creditsUsed ?? 0
  const boosters = accountWorkspace?.monthlyBoosterUnits ?? accountWorkspace?.boosters ?? 0
  const plan = accountWorkspace?.plan ?? workspace?.plan ?? 'Enterprise'
  const isLiteBrandLimitReached = plan.trim().toLocaleLowerCase('pt-BR') === 'lite' && brands.length >= 1
  const planUsage = allowance > 0 ? Math.min(100, Math.round((creditsUsed / allowance) * 100)) : 0
  const activeProjectsCount = projects.filter((p) => p.status !== 'Concluído').length
  const editingTeam = teams.find((team) => team.id === editingTeamId)
  const hasOpenModal = showInvite || showBrand || showTeam || showCredits || Boolean(editingTeam)

  const selectedBalanceDate = useMemo(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth() + monthOffset, 1)
  }, [monthOffset])

  const nextBalanceDate = useMemo(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth() + monthOffset + 1, 1)
  }, [monthOffset])

  const selectedMonthLabel = formatMonthLabel(selectedBalanceDate)
  const nextMonthLabel = formatMonthLabel(nextBalanceDate)

  const balanceSummary = useMemo(
    () => buildMonthlyBalanceSummary({
      allowance,
      creditBank,
      creditsAvailable: credits,
      creditsUsed,
      projects,
      creditTransactions: creditEntries,
      workspaceName: accountWorkspace?.name ?? workspace?.name ?? '',
      selectedMonth: selectedBalanceDate,
      isCurrentMonth: monthOffset === 0,
    }),
    [accountWorkspace?.name, allowance, creditBank, creditEntries, credits, creditsUsed, monthOffset, projects, selectedBalanceDate, workspace?.name],
  )

  useEffect(() => {
    const connected = searchParams.get('connected')
    const oauthErr = searchParams.get('oauth_error')
    if (connected) {
      notify(`Fonte ${connected} conectada com sucesso!`)
      api.getDataSources().then((res) => {
        const list = res.connections || []
        setDataSources(list)
        const justConnected = list.find((c) => c.provider === connected && c.availableAccounts && c.availableAccounts.length > 1)
        if (justConnected) {
          setPropertyPickerConn(justConnected)
          setSelectedPropertyDraft(justConnected.selectedAccountId || justConnected.availableAccounts![0].id)
        }
      }).catch(() => {})
      const next = new URLSearchParams(searchParams)
      next.delete('connected')
      setSearchParams(next, { replace: true })
    } else if (oauthErr) {
      notify(`Erro ao conectar fonte: ${oauthErr}`)
      const next = new URLSearchParams(searchParams)
      next.delete('oauth_error')
      setSearchParams(next, { replace: true })
    }
  }, [notify, searchParams, setSearchParams])

  useEffect(() => {
    if (tab !== 'fontes' && tab !== 'integracoes' && tab !== 'analytics' && tab !== 'uso') return
    let active = true
    if (tab === 'fontes' || tab === 'integracoes') {
      Promise.all([api.getDataSources(), api.getDataSourcesOAuthStatus()])
        .then(([dsRes, statusRes]) => {
          if (!active) return
          setDataSources(dsRes.connections || [])
          setOauthProviders(statusRes.providers || [])
        })
        .catch(() => {
          if (active) setDataSources([])
        })
    } else if (tab === 'analytics' || tab === 'uso') {
      api.getAccountAnalytics().then((res) => {
        if (active) setAnalytics(res)
      }).catch(() => {
        if (active) setAnalytics(null)
      })
    }
    return () => { active = false }
  }, [tab])

  const handleConnectLiveSource = async (provider: string, label: string, authType: 'oauth' | 'api_key', configured: boolean, missingEnvHint?: string) => {
    if (authType === 'api_key' && (provider === 'northbeam' || provider === 'appsflyer')) {
      const apiKey = window.prompt(`Cole a API Key da sua conta ${label}:`)?.trim()
      if (!apiKey) return
      const clientId = window.prompt(`ID da conta / App ID ${label} (opcional):`)?.trim() || undefined
      setConnectingProvider(provider)
      try {
        await api.connectApiKeyDataSource({ provider, apiKey, clientId })
        const res = await api.getDataSources()
        setDataSources(res.connections || [])
        notify(`${label} conectado com sucesso.`)
      } catch (err) {
        notify(err instanceof Error ? err.message : `Não foi possível conectar ${label}.`)
      } finally {
        setConnectingProvider(null)
      }
      return
    }

    if (!configured) {
      notify(missingEnvHint || `${label} ainda precisa de credenciais OAuth configuradas no backend.`)
      return
    }

    setConnectingProvider(provider)
    try {
      const { authUrl } = await api.startDataSourceOAuth(provider, '/conta?tab=fontes')
      window.location.href = authUrl
    } catch (err) {
      notify(err instanceof Error ? err.message : `Não foi possível iniciar OAuth de ${label}.`)
      setConnectingProvider(null)
    }
  }

  const handleSyncSource = async (id: string, label: string, accountId?: string) => {
    setSyncingSourceId(id)
    try {
      const updated = await api.syncDataSource(id, accountId)
      setDataSources((curr) => curr.map((c) => (c.id === id ? updated : c)))
      notify(`Dados de ${label} atualizados.`)
    } catch (err) {
      notify(err instanceof Error ? err.message : `Não foi possível sincronizar ${label}.`)
    } finally {
      setSyncingSourceId(null)
    }
  }

  useEffect(() => {
    if (!hasOpenModal) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previousOverflow }
  }, [hasOpenModal])

  const openTab = (nextTab: AccountTab) => {
    setSearchParams(nextTab === 'visao' ? {} : { tab: nextTab }, { replace: true })
  }

  const handleConnectSandboxSource = async (provider: string, label: string, category: string) => {
    setConnectingProvider(provider)
    try {
      await api.connectDataSource({ provider, label, category, accountIdentifier: `Sandbox · ${workspace?.name || 'Allyo'}` })
      const res = await api.getDataSources()
      setDataSources(res.connections || [])
      notify(`${label} conectado em modo sandbox.`)
    } catch {
      notify(`Não foi possível conectar ${label}.`)
    } finally {
      setConnectingProvider(null)
    }
  }

  const handleDisconnectSource = async (id: string, label: string) => {
    try {
      await api.disconnectDataSource(id)
      setDataSources((curr) => curr.filter((item) => item.id !== id))
      notify(`${label} desconectado.`)
    } catch {
      notify(`Não foi possível desconectar ${label}.`)
    }
  }

  const submitInvite = async (event: FormEvent) => {
    event.preventDefault()
    if (!inviteName.trim() || !inviteEmail.trim()) return
    setSaving(true)
    try {
      await addMember({ name: inviteName.trim(), email: inviteEmail.trim(), jobTitle: inviteRole })
      setInviteName('')
      setInviteEmail('')
      setInviteRole('Membro')
      setShowInvite(false)
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Não foi possível convidar o usuário')
    } finally {
      setSaving(false)
    }
  }

  const openNewBrand = () => {
    setEditingBrandId(null)
    setBrandName('')
    setBrandDescription('')
    setBrandColor('#004c46')
    setShowBrand(true)
  }

  const openBrandEditor = (brand: ManagedBrandSummary) => {
    setEditingBrandId(brand.id)
    setBrandName(brand.name)
    setBrandDescription(brand.description)
    setBrandColor(brand.color)
    setShowBrand(true)
  }

  const submitBrand = async (event: FormEvent) => {
    event.preventDefault()
    if (!brandName.trim()) return
    setSaving(true)
    try {
      if (editingBrandId) await updateBrand(editingBrandId, { name: brandName.trim(), description: brandDescription.trim(), color: brandColor })
      else await addBrand({ name: brandName.trim(), description: brandDescription.trim(), color: brandColor })
      setShowBrand(false)
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Erro ao salvar marca')
    } finally {
      setSaving(false)
    }
  }

  const removeBrand = async (brand: ManagedBrandSummary) => {
    if (!window.confirm(`Arquivar a marca "${brand.name}"?`)) return
    try {
      await archiveBrand(brand.id)
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Erro ao arquivar marca')
    }
  }

  const createTeam = async (event: FormEvent) => {
    event.preventDefault()
    if (!newTeam.trim()) return
    setSaving(true)
    try {
      await api.createTeam({ name: newTeam.trim(), color: teamColor })
      await refreshAccount()
      setNewTeam('')
      setShowTeam(false)
      notify('Equipe criada')
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Erro ao criar equipe')
    } finally {
      setSaving(false)
    }
  }

  const openTeamEditor = (teamId: string) => {
    const team = teams.find((item) => item.id === teamId)
    setEditingTeamId(teamId)
    setTeamMemberDraft(team?.memberIds ?? [])
  }

  const toggleTeamMember = (memberId: string) => {
    setTeamMemberDraft((curr) => curr.includes(memberId) ? curr.filter((id) => id !== memberId) : [...curr, memberId])
  }

  const saveTeam = async () => {
    if (!editingTeam) return
    setSaving(true)
    try {
      await api.updateTeamMembers(editingTeam.id, teamMemberDraft)
      await refreshAccount()
      setEditingTeamId(null)
      notify('Membros da equipe atualizados')
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Erro ao atualizar equipe')
    } finally {
      setSaving(false)
    }
  }

  const purchaseCredits = async (packageId: string, packageName: string) => {
    setSaving(true)
    try {
      await api.purchaseCredits(packageId)
      await refreshAccount()
      setShowCredits(false)
      notify(`Pacote ${packageName} contratado e saldo atualizado`)
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Erro ao contratar créditos')
    } finally {
      setSaving(false)
    }
  }

  const copyMcpUrl = async () => {
    const url = 'https://mcp.allyo.space/mcp'
    try {
      await navigator.clipboard.writeText(url)
      notify('URL do conector MCP copiada.')
    } catch {
      notify(url)
    }
  }

  const handleAddDomain = () => {
    const cleaned = domainInput.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '')
    if (!cleaned || !cleaned.includes('.')) return notify('Informe um domínio válido (ex.: suaempresa.com.br).')
    if (verifiedDomains.includes(cleaned)) return notify('Domínio já adicionado.')
    setVerifiedDomains((curr) => [...curr, cleaned])
    setDomainInput('')
    setProfileDirty(true)
  }

  const handleSaveProfile = () => {
    setProfileDirty(false)
    notify('Configurações de perfil salvas.')
  }

  const handleCancelProfile = () => {
    setAccountNameDraft(null)
    setIndustryDraft(INDUSTRIES[0])
    setPrivacyMode('request')
    setProfileDirty(false)
  }

  // Filtered teams for Dashboard
  const visibleTeams = useMemo(() => {
    if (teamFilter === 'mine' && currentUser) {
      return teams.filter((t) => t.memberIds.includes(currentUser.id))
    }
    if (teamFilter === 'other' && currentUser) {
      return teams.filter((t) => !t.memberIds.includes(currentUser.id))
    }
    return teams
  }, [teams, teamFilter, currentUser])

  // Filtered members for Members tab
  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase()
    if (!q) return members
    return members.filter((m) => m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q))
  }, [members, memberSearch])

  const adminMembers = useMemo(
    () => filteredMembers.filter((m) => m.role === 'ADMIN' || m.id === currentUser?.id || (m.jobTitle || '').toLowerCase().includes('admin') || (m.jobTitle || '').toLowerCase().includes('gestor')),
    [filteredMembers, currentUser]
  )
  const regularMembers = useMemo(
    () => filteredMembers.filter((m) => !adminMembers.some((a) => a.id === m.id)),
    [filteredMembers, adminMembers]
  )

  const usageTeamOptions = useMemo(() => extractProjectTeams(projects), [projects])

  const usageGroups = useMemo(
    () => buildUsageGroups({
      projects,
      workspaceName: accountWorkspace?.name ?? workspace?.name ?? '',
      fallbackOwnerName: currentUser?.name ?? '',
      selectedMonth: selectedBalanceDate,
      isCurrentMonth: monthOffset === 0,
      statusFilter: usageStatusFilter,
      teamFilter: usageTeamFilter,
      sortDesc: usageSortDesc,
    }),
    [accountWorkspace?.name, currentUser?.name, monthOffset, projects, selectedBalanceDate, usageSortDesc, usageStatusFilter, usageTeamFilter, workspace?.name],
  )

  const exportUsageCsv = () => {
    const rows = usageGroups.flatMap((group) => group.rows)
    if (rows.length === 0) {
      notify('Não há projetos de consumo para exportar neste período.')
      return
    }
    const header = ['Projeto', 'Codigo', 'Status', 'Time', 'Responsavel', 'Entrega', 'Coberto']
    const lines = [
      header.join(';'),
      ...rows.map((row) => [
        `"${row.name.replace(/"/g, '""')}"`,
        `"${row.code}"`,
        `"${row.status}"`,
        `"${row.teamName.replace(/"/g, '""')}"`,
        `"${row.ownerName.replace(/"/g, '""')}"`,
        `"${row.deliveryLabel}"`,
        `"${formatCredits(row.coveredCredits)}"`,
      ].join(';')),
    ]
    const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `allyo-uso-${selectedBalanceDate.getFullYear()}-${String(selectedBalanceDate.getMonth() + 1).padStart(2, '0')}.csv`
    link.click()
    URL.revokeObjectURL(url)
    notify('CSV de uso exportado com sucesso.')
  }

  // Filtered data sources
  const activeDataSources = useMemo(() => {
    const q = sourceSearch.trim().toLowerCase()
    return dataSources.filter((src) => {
      if (src.status !== 'conectado') return false
      if (sourceTab === 'ads' && src.category !== 'ads') return false
      if (sourceTab === 'third_party' && src.category === 'ads') return false
      if (q && !src.label.toLowerCase().includes(q) && !src.provider.toLowerCase().includes(q)) return false
      return true
    })
  }, [dataSources, sourceSearch, sourceTab])

  const activeRateGroup = RATE_CARD_CATEGORIES.find((c) => c.id === rateCategory) ?? RATE_CARD_CATEGORIES[0]
  const currentHeading = ALL_TABS.find((t) => t.id === tab)?.label || 'Conta'
  const workspaceInitial = (accountNameValue || workspace?.name || 'A')[0]?.toUpperCase() || 'A'
  const primaryTeam = teams[0]
  const monthsLabel = analyticsRange === '3m' ? 'últimos 3 meses' : analyticsRange === '6m' ? 'últimos 6 meses' : 'últimos 12 meses'

  return (
    <div className="page-split">
      <aside className={`section-sidebar${sidebarCollapsed ? ' collapsed' : ''}`} aria-label="Conta">
        <header>
          <button
            type="button"
            className="ui-icon"
            aria-label={sidebarCollapsed ? 'Mostrar barra lateral' : 'Ocultar barra lateral'}
            onClick={() => setSidebarCollapsed((c) => !c)}
          >
            <PanelLeft size={16} strokeWidth={1.7} />
          </button>
          <h2>{workspace?.name || 'Conta'}</h2>
        </header>

        <div className="sidebar-body">
          {ACCOUNT_GROUPS.map((group) => (
            <div key={group.caption}>
              <small className="nav-caption">{group.caption}</small>
              {group.items.map(({ id, icon: Icon, label }) => (
                <button
                  key={id}
                  type="button"
                  className={`side-link${tab === id ? ' is-active' : ''}`}
                  aria-current={tab === id ? 'page' : undefined}
                  onClick={() => openTab(id)}
                >
                  <Icon size={16} strokeWidth={1.7} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      </aside>

      <section className="page-body">
        <header className="page-heading">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {sidebarCollapsed && (
              <button
                type="button"
                className="ui-icon"
                aria-label="Mostrar barra lateral"
                title="Mostrar barra lateral"
                onClick={() => setSidebarCollapsed(false)}
              >
                <PanelLeft size={16} strokeWidth={1.7} />
              </button>
            )}
            <h1>{currentHeading}</h1>
          </div>
          <div className="ui-tools">
            {tab === 'analytics' && (
              <div className="acc-segmented" role="group" aria-label="Período">
                {(['3m', '6m', '12m'] as const).map((period) => (
                  <button
                    key={period}
                    type="button"
                    className={analyticsRange === period ? 'is-active' : ''}
                    onClick={() => setAnalyticsRange(period)}
                  >
                    {period}
                  </button>
                ))}
              </div>
            )}

            {tab === 'uso' && (
              <>
                <button
                  type="button"
                  className="ui-icon"
                  aria-label="Filtrar uso"
                  aria-expanded={usageFilterMenuOpen}
                  onClick={() => setUsageFilterMenuOpen((open) => !open)}
                >
                  <ListFilter size={15} />
                </button>
                <button
                  type="button"
                  className="ui-icon"
                  aria-label="Ordenar uso"
                  onClick={() => setUsageSortDesc((v) => !v)}
                  title={usageSortDesc ? 'Mais recentes primeiro' : 'Mais antigos primeiro'}
                >
                  <ArrowUpDown size={15} />
                </button>
                <button type="button" className="ui-button" onClick={exportUsageCsv}>
                  <Download size={14} /> Exportar CSV
                </button>
              </>
            )}

            {tab === 'marcas' && (
              <>
                <button type="button" className="ui-button" disabled={!profileDirty} onClick={handleCancelProfile}>
                  Cancelar
                </button>
                <button type="button" className="ui-button primary" disabled={!profileDirty} onClick={handleSaveProfile}>
                  Salvar alterações
                </button>
              </>
            )}

            {tab === 'time' && (
              <>
                <button type="button" className="ui-icon" aria-label="Filtrar membros" onClick={() => notify('Exibindo todos os papéis.')}>
                  <SlidersHorizontal size={15} />
                </button>
                <label className="ui-search" aria-label="Buscar por nome ou e-mail">
                  <Search size={14} />
                  <input
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Buscar por nome ou e-mail"
                  />
                </label>
                <button type="button" className="ui-button primary" onClick={() => setShowInvite(true)}>
                  <UserPlus size={14} /> Convidar membros
                </button>
              </>
            )}

            {tab === 'fontes' && (
              <>
                <label className="ui-search" aria-label="Buscar fontes">
                  <Search size={14} />
                  <input
                    value={sourceSearch}
                    onChange={(e) => setSourceSearch(e.target.value)}
                    placeholder="Buscar fontes"
                  />
                </label>
                <details className="ui-dropdown">
                  <summary className="ui-button primary">
                    Conectar fonte <ChevronDown size={14} />
                  </summary>
                  <div className="ui-menu ds-menu">
                    <div className="ds-menu__group">Contas de anúncios</div>
                    {(oauthProviders.length > 0
                      ? oauthProviders.filter((p) => p.group === 'ads')
                      : [
                          { provider: 'meta-ads', label: 'Meta', category: 'ads' as const, group: 'ads' as const, authType: 'oauth' as const, configured: false },
                          { provider: 'tiktok-ads', label: 'TikTok', category: 'ads' as const, group: 'ads' as const, authType: 'oauth' as const, configured: false },
                          { provider: 'linkedin-ads', label: 'LinkedIn', category: 'ads' as const, group: 'ads' as const, authType: 'oauth' as const, configured: false },
                          { provider: 'google-ads', label: 'Google', category: 'ads' as const, group: 'ads' as const, authType: 'oauth' as const, configured: false },
                          { provider: 'reddit-ads', label: 'Reddit', category: 'ads' as const, group: 'ads' as const, authType: 'oauth' as const, configured: false },
                        ]
                    ).map((src) => (
                      <button
                        key={src.provider}
                        type="button"
                        className="ds-menu__item"
                        disabled={connectingProvider === src.provider}
                        onClick={() => void handleConnectLiveSource(src.provider, src.label, src.authType, src.configured, src.missingEnvHint)}
                      >
                        <span className="ds-menu__item-left">
                          <ProviderBrandIcon provider={src.provider} />
                          <span>{src.label}</span>
                        </span>
                        <span className={`ds-menu__status${src.configured ? '' : ' is-soon'}`}>
                          {connectingProvider === src.provider ? 'Abrindo...' : src.configured ? 'Conectar' : 'Em breve'}
                        </span>
                      </button>
                    ))}
                    <div className="ds-menu__divider" />
                    <div className="ds-menu__group">Terceiros</div>
                    {(oauthProviders.length > 0
                      ? oauthProviders.filter((p) => p.group === 'third_party')
                      : [
                          { provider: 'google-analytics', label: 'Google Analytics', category: 'analytics' as const, group: 'third_party' as const, authType: 'oauth' as const, configured: false },
                          { provider: 'northbeam', label: 'Northbeam', category: 'analytics' as const, group: 'third_party' as const, authType: 'api_key' as const, configured: true },
                          { provider: 'appsflyer', label: 'AppsFlyer', category: 'analytics' as const, group: 'third_party' as const, authType: 'api_key' as const, configured: true },
                        ]
                    ).map((src) => (
                      <button
                        key={src.provider}
                        type="button"
                        className="ds-menu__item"
                        disabled={connectingProvider === src.provider}
                        onClick={() => void handleConnectLiveSource(src.provider, src.label, src.authType, src.configured, src.missingEnvHint)}
                      >
                        <span className="ds-menu__item-left">
                          <ProviderBrandIcon provider={src.provider} />
                          <span>{src.label}</span>
                        </span>
                        <span className={`ds-menu__status${src.configured ? '' : ' is-soon'}`}>
                          {connectingProvider === src.provider ? 'Abrindo...' : src.configured ? 'Conectar' : 'Configurar'}
                        </span>
                      </button>
                    ))}
                  </div>
                </details>
              </>
            )}

            {tab === 'faturas' && (
              <details className="ui-dropdown">
                <summary className="ui-button">
                  {invoiceFilter === 'all' ? 'Todas as faturas' : invoiceFilter === 'paid' ? 'Pagas' : 'Em aberto'} <ChevronDown size={14} />
                </summary>
                <div className="ui-menu">
                  <button type="button" aria-pressed={invoiceFilter === 'all'} onClick={() => setInvoiceFilter('all')}>Todas as faturas</button>
                  <button type="button" aria-pressed={invoiceFilter === 'paid'} onClick={() => setInvoiceFilter('paid')}>Pagas</button>
                  <button type="button" aria-pressed={invoiceFilter === 'open'} onClick={() => setInvoiceFilter('open')}>Em aberto</button>
                </div>
              </details>
            )}
          </div>
        </header>

        {/* 1. DASHBOARD */}
        {tab === 'visao' && (
          <>
            <div className="account-summary">
              <section>
                <p><ArrowLeftRight size={15} strokeWidth={1.7} /> Saldo</p>
                <strong>{credits} cr</strong>
                <small>Disponível para projetos</small>
                <button type="button" onClick={() => openTab('creditos')}>Ver saldo</button>
              </section>
              <section>
                <p><PieChart size={15} strokeWidth={1.7} /> Uso</p>
                <strong>{creditsUsed} cr</strong>
                <small>{activeProjectsCount} projeto(s) em andamento</small>
                <button type="button" onClick={() => navigate('/projetos')}>Ver projetos</button>
              </section>
              <section>
                <p><TrendingUp size={15} strokeWidth={1.7} /> Analytics</p>
                <div className="acc-mini-bar">
                  <strong>{planUsage}%</strong>
                  <span className="acc-mini-bar__track">
                    <span className="acc-mini-bar__fill" style={{ width: `${planUsage}%` }} />
                  </span>
                </div>
                <small>Uso de saldo no ciclo atual</small>
                <button type="button" onClick={() => openTab('analytics')}>Ver analytics</button>
              </section>
            </div>

            <section className="teams-section">
              <div className="ui-bar">
                <h2>Equipes</h2>
                <button type="button" className="ui-button" onClick={() => setShowTeam(true)}>
                  <Plus size={14} /> Criar equipe
                </button>
              </div>

              <div className="acc-tabs-row" role="tablist" aria-label="Filtro de equipes">
                <button type="button" className={`acc-tab-pill${teamFilter === 'all' ? ' is-active' : ''}`} onClick={() => setTeamFilter('all')}>Todas as equipes</button>
                <button type="button" className={`acc-tab-pill${teamFilter === 'mine' ? ' is-active' : ''}`} onClick={() => setTeamFilter('mine')}>Minhas equipes</button>
                <button type="button" className={`acc-tab-pill${teamFilter === 'other' ? ' is-active' : ''}`} onClick={() => setTeamFilter('other')}>Outras equipes</button>
              </div>

              <section className="page-card muted-card">
                <div className="acc-shared-head">
                  <h2>Equipes com saldo compartilhado</h2>
                  <div className="acc-shared-bal">
                    <strong>{credits} cr</strong>
                    <small>Disponível</small>
                  </div>
                </div>

                <div className="team-tiles">
                  {visibleTeams.length === 0 ? (
                    <button type="button" className="team-tile" onClick={() => setShowTeam(true)}>
                      <div className="acc-team-tile-head">
                        <span className="acc-team-sq" style={{ background: '#e7ece6' }}>{workspaceInitial}</span>
                        <span>
                          <strong>{workspace?.name || 'Equipe principal'}</strong>
                          <small>{activeProjectsCount} projeto(s) em andamento</small>
                        </span>
                        <span className="acc-team-count"><Users size={13} /> {members.length || 1}</span>
                      </div>
                      <strong>{creditsUsed} cr</strong>
                      <small>Total usado</small>
                    </button>
                  ) : (
                    visibleTeams.map((team) => (
                      <button
                        key={team.id}
                        type="button"
                        className="team-tile"
                        onClick={() => openTeamEditor(team.id)}
                      >
                        <div className="acc-team-tile-head">
                          <span className="acc-team-sq" style={{ background: team.color || '#e7ece6' }}>{team.name[0]?.toUpperCase()}</span>
                          <span>
                            <strong>{team.name}</strong>
                            <small>{activeProjectsCount} projeto(s) em andamento</small>
                          </span>
                          <span className="acc-team-count"><Users size={13} /> {team.memberIds.length}</span>
                        </div>
                        <strong>{team.creditsUsed} cr</strong>
                        <small>Total usado</small>
                      </button>
                    ))
                  )}
                </div>

                <div className="end-row">
                  <button type="button" className="breadcrumb-link" onClick={() => openTab('creditos')}>
                    Detalhes do saldo →
                  </button>
                </div>
              </section>
            </section>

            <section className="acc-resources-sec">
              <h2>Recursos</h2>
              <div className="acc-resources-grid">
                <button type="button" className="acc-resource-card" onClick={() => openTab('contratos')}>
                  <span className="acc-resource-icon"><BookOpen size={17} strokeWidth={1.7} /></span>
                  <span>
                    <strong>Guia de equipes e saldo</strong>
                    <small>Entenda como os créditos e equipes funcionam no seu plano.</small>
                  </span>
                </button>
                <button type="button" className="acc-resource-card" onClick={() => navigate('/inbox')}>
                  <span className="acc-resource-icon"><MessageSquare size={17} strokeWidth={1.7} /></span>
                  <span>
                    <strong>Compartilhe seu feedback</strong>
                    <small>Converse com nossa equipe e ajude a evoluir o Allyo Space.</small>
                  </span>
                </button>
              </div>
            </section>
          </>
        )}

        {/* 2. ANALYTICS */}
        {tab === 'analytics' && (() => {
          const totalProjectsCount = analytics?.projectsCount ?? projects.length
          const totalCreditsConsumed = analytics?.creditsUsed ?? creditsUsed
          const avgProjectCredits = totalProjectsCount > 0
            ? Math.round((totalCreditsConsumed / totalProjectsCount) * 10) / 10
            : 0
          const durationsInDays = projects
            .map((p) => {
              if (!p.createdAt) return null
              const start = new Date(p.createdAt).getTime()
              const end = new Date(p.updatedAt || p.deadline || '').getTime()
              if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null
              return Math.max(1, Math.round((end - start) / 86_400_000))
            })
            .filter((d): d is number => d !== null)
          const avgDurationDays = durationsInDays.length > 0
            ? Math.round(durationsInDays.reduce((acc, d) => acc + d, 0) / durationsInDays.length)
            : null

          return (
            <>
              <div className="analytic-grid">
                <section className="page-card chart-card chart-large acc-chart-card">
                  <div className="acc-chart-card__head">
                    <div>
                      <h2>Uso da conta</h2>
                      <span className="acc-chart-card__sub">
                        Saldo usado sobre saldo contratado ({monthsLabel}) <Info size={13} />
                      </span>
                    </div>
                  </div>
                  {totalCreditsConsumed > 0 ? (
                    <div className="example-bars" aria-label="Evolução do consumo">
                      <i style={{ height: `${Math.max(18, Math.min(92, planUsage))}%` }} />
                      <i style={{ height: '42%' }} />
                      <i style={{ height: '65%' }} />
                      <i style={{ height: '50%' }} />
                    </div>
                  ) : (
                    <div className="acc-chart-empty">
                      <Folder size={15} strokeWidth={1.6} />
                      <span>Aparece aqui assim que projetos utilizarem o saldo.</span>
                    </div>
                  )}
                </section>

                <section className="page-card chart-card chart-medium acc-chart-card">
                  <div className="acc-chart-card__head">
                    <div>
                      <h2>Atividade de projetos</h2>
                      <span className="acc-chart-card__sub">{monthsLabel.charAt(0).toUpperCase() + monthsLabel.slice(1)}</span>
                    </div>
                  </div>
                  <div className="acc-activity-stats">
                    <div className="acc-activity-stat">
                      <strong>{totalProjectsCount}</strong>
                      <span>Projetos</span>
                    </div>
                    <div className="acc-activity-stat">
                      <strong>{formatCredits(avgProjectCredits)}</strong>
                      <span>Tamanho médio</span>
                    </div>
                    <div className="acc-activity-stat">
                      <strong>{avgDurationDays !== null ? `${avgDurationDays} ${avgDurationDays === 1 ? 'dia' : 'dias'}` : '—'}</strong>
                      <span>Duração média</span>
                    </div>
                  </div>
                </section>

                <section className="page-card chart-card acc-chart-card">
                  <div className="acc-chart-card__head">
                    <div>
                      <h2>Uso por usuário</h2>
                      <span className="acc-chart-card__sub">Usuários mais ativos</span>
                    </div>
                  </div>
                  <div className="acc-chart-empty">
                    <Folder size={15} strokeWidth={1.6} />
                    <span>Aparece aqui assim que projetos utilizarem o saldo.</span>
                  </div>
                </section>

                <section className="page-card chart-card acc-chart-card">
                  <div className="acc-chart-card__head">
                    <div>
                      <h2>Uso por equipe</h2>
                      <span className="acc-chart-card__sub">Equipes mais ativas</span>
                    </div>
                  </div>
                  {(analytics?.teamUsage || []).some((t) => t.creditsUsed > 0) ? (
                    <div style={{ marginTop: 16, display: 'grid', gap: 10 }}>
                      {analytics!.teamUsage.map((team) => (
                        <div key={team.id} className="acc-bal-subrow">
                          <span>{team.name}</span>
                          <strong>{team.creditsUsed} cr</strong>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="acc-chart-empty">
                      <Folder size={15} strokeWidth={1.6} />
                      <span>Aparece aqui assim que projetos utilizarem o saldo.</span>
                    </div>
                  )}
                </section>

                <section className="page-card chart-card acc-chart-card">
                  <div className="acc-chart-card__head">
                    <div>
                      <h2>Uso por serviço</h2>
                      <span className="acc-chart-card__sub">Serviços mais utilizados</span>
                    </div>
                  </div>
                  <div className="acc-chart-empty">
                    <Folder size={15} strokeWidth={1.6} />
                    <span>Aparece aqui assim que projetos utilizarem o saldo.</span>
                  </div>
                </section>
              </div>

              <footer className="acc-analytics-footer">
                <span>Última atualização recente</span>
                <div className="acc-feedback-row">
                  <span>Esta página foi útil?</span>
                  <button
                    type="button"
                    className={`acc-feedback-btn${analyticsHelpful === 'up' ? ' is-active' : ''}`}
                    aria-label="Sim, foi útil"
                    onClick={() => { setAnalyticsHelpful('up'); notify('Obrigado pelo feedback!') }}
                  >
                    <ThumbsUp size={13} />
                  </button>
                  <button
                    type="button"
                    className={`acc-feedback-btn${analyticsHelpful === 'down' ? ' is-active' : ''}`}
                    aria-label="Não foi útil"
                    onClick={() => { setAnalyticsHelpful('down'); notify('Feedback registrado. Obrigado!') }}
                  >
                    <ThumbsDown size={13} />
                  </button>
                </div>
              </footer>
            </>
          )
        })()}

        {/* 3. BALANCE */}
        {tab === 'creditos' && (
          <div className="balance-width">
            <section className="page-card muted-card acc-bal-card">
              <div className="month-row">
                <button
                  type="button"
                  className="ui-icon"
                  aria-label="Mês anterior"
                  title="Mês anterior"
                  onClick={() => setMonthOffset((m) => m - 1)}
                >
                  <ChevronLeft size={16} />
                </button>
                <strong style={{ fontSize: 14 }}>{selectedMonthLabel}</strong>
                {monthOffset < 0 && (
                  <button
                    type="button"
                    className="ui-icon"
                    aria-label="Próximo mês"
                    title="Próximo mês"
                    onClick={() => setMonthOffset((m) => Math.min(0, m + 1))}
                  >
                    <ChevronRight size={16} />
                  </button>
                )}
              </div>

              <div className="balance-amount">
                <p style={{ margin: '0 0 6px', fontSize: 13 }}>
                  {monthOffset === 0
                    ? `Disponível para novos projetos · ${selectedMonthLabel}`
                    : `Saldo de fechamento · ${selectedMonthLabel}`}
                </p>
                <strong>{formatCredits(balanceSummary.availableCredits)}</strong>
                {monthOffset < 0 && (
                  <small style={{ display: 'block', marginTop: 8, color: 'var(--muted)', fontSize: 12.5 }}>
                    {balanceSummary.hasMonthActivity
                      ? `Transferido para ${nextMonthLabel}`
                      : 'Sem movimentação registrada neste mês'}
                  </small>
                )}
              </div>
            </section>

            <section className="page-card muted-card acc-bal-card">
              <div style={{ padding: '20px 24px 8px' }}>
                <h2 style={{ margin: 0, fontSize: 16 }}>Detalhes do saldo</h2>
              </div>

              <div className="acc-bal-list">
                {/* Starting balance */}
                <div className="acc-bal-item">
                  <button
                    type="button"
                    className="acc-bal-trigger"
                    aria-expanded={openStarting}
                    onClick={() => setOpenStarting((v) => !v)}
                  >
                    <span className="acc-bal-left">
                      <span className="acc-bal-dot acc-bal-dot--plus"><Plus size={14} strokeWidth={2.2} /></span>
                      <span className="acc-bal-label">
                        <strong>Saldo inicial</strong>
                      </span>
                    </span>
                    <span className="acc-bal-right">
                      {formatCredits(balanceSummary.startingTotal)}
                      <ChevronDown size={15} style={{ transform: openStarting ? 'rotate(180deg)' : undefined, transition: 'transform 140ms ease' }} />
                    </span>
                  </button>

                  {openStarting && (
                    <div className="acc-bal-tree">
                      <div className="acc-bal-subrow">
                        <span>Franquia do plano {plan}</span>
                        <strong>{formatCredits(balanceSummary.allowance)}</strong>
                      </div>
                      <div className="acc-bal-subrow">
                        <span>Acumulado</span>
                        <strong>{formatCredits(balanceSummary.carriedOver)}</strong>
                      </div>
                      <div className="acc-bal-subrow">
                        <span>{boosters > 0 ? `Boosters (${boosters}) e ajustes` : 'Ajustes'}</span>
                        <strong>{formatCredits(balanceSummary.adjustments)}</strong>
                      </div>
                    </div>
                  )}
                </div>

                {/* Used balance */}
                <div className="acc-bal-item">
                  <button
                    type="button"
                    className="acc-bal-trigger"
                    aria-expanded={openUsed}
                    onClick={() => setOpenUsed((v) => !v)}
                  >
                    <span className="acc-bal-left">
                      <span className="acc-bal-dot acc-bal-dot--minus"><Minus size={14} strokeWidth={2.2} /></span>
                      <span className="acc-bal-label">
                        <strong>Saldo utilizado</strong>
                        <small>
                          {balanceSummary.usedProjects.length === 1
                            ? '1 projeto'
                            : `${balanceSummary.usedProjects.length} projetos`}
                        </small>
                      </span>
                    </span>
                    <span className="acc-bal-right">
                      {formatCredits(balanceSummary.usedTotal)}
                      <ChevronDown size={15} style={{ transform: openUsed ? 'rotate(180deg)' : undefined, transition: 'transform 140ms ease' }} />
                    </span>
                  </button>

                  {openUsed && (
                    <div className="acc-bal-tree">
                      {balanceSummary.usedProjects.length > 0 || balanceSummary.usedReconciliationDelta !== 0 ? (
                        <>
                          {balanceSummary.usedProjects.map((projectRow) => (
                            <div className="acc-bal-subrow" key={projectRow.id}>
                              <span className="acc-bal-submeta">
                                <span className="acc-bal-subtitle">{projectRow.name}</span>
                                <small>{projectRow.subtitle}</small>
                              </span>
                              <strong>{formatCredits(projectRow.credits)}</strong>
                            </div>
                          ))}
                          {balanceSummary.usedReconciliationDelta !== 0 && (
                            <div className="acc-bal-subrow">
                              <span className="acc-bal-submeta">
                                <span className="acc-bal-subtitle">Outros lançamentos / ajustes</span>
                                <small>Reconciliação com o extrato de créditos</small>
                              </span>
                              <strong>{formatCredits(balanceSummary.usedReconciliationDelta)}</strong>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="acc-bal-subrow">
                          <span>Nenhum projeto concluído neste mês.</span>
                          <strong>0 cr</strong>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* In-progress or Remaining */}
                <div className="acc-bal-item">
                  {monthOffset === 0 ? (
                    <>
                      <button
                        type="button"
                        className="acc-bal-trigger"
                        aria-expanded={openInProgress}
                        onClick={() => setOpenInProgress((v) => !v)}
                      >
                        <span className="acc-bal-left">
                          <span className="acc-bal-dot acc-bal-dot--clock"><Clock size={14} strokeWidth={2} /></span>
                          <span className="acc-bal-label">
                            <strong>Saldo em andamento</strong>
                            <small>
                              {balanceSummary.inProgressProjects.length === 1
                                ? '1 projeto em andamento'
                                : `${balanceSummary.inProgressProjects.length} projetos em andamento`}
                            </small>
                          </span>
                        </span>
                        <span className="acc-bal-right">
                          {formatCredits(balanceSummary.inProgressTotal)}
                          <ChevronDown size={15} style={{ transform: openInProgress ? 'rotate(180deg)' : undefined, transition: 'transform 140ms ease' }} />
                        </span>
                      </button>

                      {openInProgress && (
                        <div className="acc-bal-tree">
                          {balanceSummary.inProgressProjects.length > 0 ? (
                            balanceSummary.inProgressProjects.map((projectRow) => (
                              <div className="acc-bal-subrow" key={projectRow.id}>
                                <span className="acc-bal-submeta">
                                  <span className="acc-bal-subtitle">{projectRow.name}</span>
                                  <small>{projectRow.subtitle}</small>
                                </span>
                                <strong>{formatCredits(projectRow.credits)}</strong>
                              </div>
                            ))
                          ) : (
                            <div className="acc-bal-subrow">
                              <span>Nenhum projeto em andamento no momento.</span>
                              <strong>0 cr</strong>
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="acc-bal-trigger acc-bal-trigger--static">
                      <span className="acc-bal-left">
                        <span className="acc-bal-dot acc-bal-dot--eq"><Equal size={14} strokeWidth={2} /></span>
                        <span className="acc-bal-label">
                          <strong>Saldo restante</strong>
                          <small>
                            {balanceSummary.hasMonthActivity
                              ? `Transferido para ${nextMonthLabel}`
                              : 'Sem movimentação registrada neste mês'}
                          </small>
                        </span>
                      </span>
                      <span className="acc-bal-right">
                        {formatCredits(balanceSummary.availableCredits)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>
        )}

        {/* 4. USAGE */}
        {tab === 'uso' && (
          <div className="acc-usage-wrap">
            <div className="acc-filter-bar acc-usage-bar">
              <button
                type="button"
                className="acc-filter-chip"
                onClick={() => setMonthOffset((m) => (m === 0 ? -1 : 0))}
                title="Alternar período"
              >
                <Calendar size={14} /> {selectedMonthLabel}
              </button>

              {usageStatusFilter && (
                <button
                  type="button"
                  className="acc-filter-chip"
                  onClick={() => setUsageStatusFilter('')}
                  aria-label={`Remover filtro de status ${usageStatusFilter}`}
                >
                  Status: {usageStatusFilter} <X size={12} />
                </button>
              )}

              {usageTeamFilter && (
                <button
                  type="button"
                  className="acc-filter-chip"
                  onClick={() => setUsageTeamFilter('')}
                  aria-label={`Remover filtro de time ${usageTeamFilter}`}
                >
                  Time: {usageTeamFilter} <X size={12} />
                </button>
              )}

              <div className="acc-usage-add-wrap">
                <button
                  type="button"
                  className="acc-usage-add-btn"
                  aria-label="Adicionar filtro"
                  aria-expanded={usageFilterMenuOpen}
                  onClick={() => setUsageFilterMenuOpen((open) => !open)}
                >
                  <Plus size={14} />
                </button>

                {usageFilterMenuOpen && (
                  <div className="acc-usage-filter-menu" role="dialog" aria-label="Filtros de uso">
                    <span className="acc-usage-filter-heading">Status</span>
                    {(['Em andamento', 'Em revisão', 'Concluído', 'Rascunho'] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        aria-pressed={usageStatusFilter === status}
                        onClick={() => {
                          setUsageStatusFilter((curr) => (curr === status ? '' : status))
                          setUsageFilterMenuOpen(false)
                        }}
                      >
                        <span>{status === 'Rascunho' ? 'Briefing' : status}</span>
                        {usageStatusFilter === status && <Check size={13} />}
                      </button>
                    ))}

                    {usageTeamOptions.length > 0 && (
                      <>
                        <span className="acc-usage-filter-heading">Time</span>
                        {usageTeamOptions.map((team) => (
                          <button
                            key={team}
                            type="button"
                            aria-pressed={usageTeamFilter === team}
                            onClick={() => {
                              setUsageTeamFilter((curr) => (curr === team ? '' : team))
                              setUsageFilterMenuOpen(false)
                            }}
                          >
                            <span>{team}</span>
                            {usageTeamFilter === team && <Check size={13} />}
                          </button>
                        ))}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            {usageGroups.length === 0 ? (
              <div className="ui-empty boxed">
                <div className="empty-icon"><PieChart size={18} strokeWidth={1.6} /></div>
                <h2>Sem consumo em {selectedMonthLabel}</h2>
                <p>Projetos que consumirem créditos neste período aparecerão aqui.</p>
              </div>
            ) : (
              <div className="acc-usage-table">
                <div className="acc-usage-head">
                  <span>Projeto</span>
                  <span>Time</span>
                  <span>Responsável</span>
                  <span>Entrega</span>
                  <span className="is-right">Coberto</span>
                </div>

                {usageGroups.map((group) => {
                  const collapsed = Boolean(collapsedUsageGroups[group.status])
                  return (
                    <div className="acc-usage-group" key={group.status}>
                      <button
                        type="button"
                        className="acc-usage-group-bar"
                        aria-expanded={!collapsed}
                        onClick={() =>
                          setCollapsedUsageGroups((curr) => ({ ...curr, [group.status]: !curr[group.status] }))
                        }
                      >
                        <span className="acc-usage-group-left">
                          <ChevronDown
                            size={14}
                            strokeWidth={1.8}
                            style={{ transform: collapsed ? 'rotate(-90deg)' : undefined, transition: 'transform 140ms ease' }}
                          />
                          {group.status === 'Concluído' ? (
                            <CheckCircle2 size={14} strokeWidth={2} className="acc-usage-glyph is-done" />
                          ) : group.status === 'Rascunho' ? (
                            <CircleDashed size={14} strokeWidth={1.9} className="acc-usage-glyph is-muted" />
                          ) : group.status === 'Em revisão' ? (
                            <Circle size={14} strokeWidth={1.9} className="acc-usage-glyph is-muted" />
                          ) : (
                            <Contrast size={14} strokeWidth={1.9} className="acc-usage-glyph" />
                          )}
                          <strong>{group.label}</strong>
                          <small>{group.rows.length}</small>
                        </span>
                        <span className="acc-usage-group-total">{formatCredits(group.totalCoveredCredits)}</span>
                      </button>

                      {!collapsed && (
                        <div className="acc-usage-rows">
                          {group.rows.map((row) => (
                            <div
                              key={row.id}
                              className="acc-usage-row"
                              role="button"
                              tabIndex={0}
                              onClick={() => navigate(`/projetos/${row.id}`)}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter' || event.key === ' ') {
                                  event.preventDefault()
                                  navigate(`/projetos/${row.id}`)
                                }
                              }}
                            >
                              <span className="acc-usage-proj">
                                <span
                                  className="acc-usage-folder"
                                  style={{ background: row.accent || '#f5eccd' }}
                                  aria-hidden="true"
                                >
                                  <Folder size={14} strokeWidth={1.7} />
                                </span>
                                <span className="acc-usage-proj-text">
                                  <strong>{row.name}</strong>
                                  <small>{row.code}</small>
                                </span>
                              </span>

                              <span className="acc-usage-team">
                                <span className="acc-usage-team-badge" aria-hidden="true">{row.teamInitial}</span>
                                <span>{row.teamName}</span>
                              </span>

                              <span className="acc-usage-owner">
                                <span className="acc-usage-owner-avatar" aria-hidden="true">{row.ownerInitials}</span>
                                <span>{row.ownerName}</span>
                              </span>

                              <span className="acc-usage-delivery">{row.deliveryLabel}</span>

                              <span className="acc-usage-covered">{formatCredits(row.coveredCredits)}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* 5. PROFILE */}
        {tab === 'marcas' && (
          <>
            <div className="acc-profile-card">
              <div className="acc-profile-sec">
                <div className="acc-profile-meta">
                  <strong>Detalhes da conta</strong>
                  <p>Como sua conta aparece para os membros.</p>
                </div>

                <div>
                  <div className="acc-logo-row">
                    <div className="acc-logo-box">{workspaceInitial}</div>
                    <button
                      type="button"
                      className="ui-button"
                      onClick={() => notify('Envie o logo da conta no Brand Kit ou fale com o suporte para atualizar.')}
                    >
                      Alterar logo
                    </button>
                  </div>

                  <div className="acc-field-grid-2">
                    <div className="acc-field">
                      <label htmlFor="acc-name-input">Nome da conta</label>
                      <input
                        id="acc-name-input"
                        value={accountNameValue}
                        onChange={(e) => { setAccountNameDraft(e.target.value); setProfileDirty(true) }}
                      />
                    </div>
                    <div className="acc-field">
                      <label htmlFor="acc-industry-select">Segmento da empresa</label>
                      <select
                        id="acc-industry-select"
                        value={industryDraft}
                        onChange={(e) => { setIndustryDraft(e.target.value); setProfileDirty(true) }}
                      >
                        {INDUSTRIES.map((ind) => (
                          <option key={ind} value={ind}>{ind}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              <div className="acc-profile-sec">
                <div className="acc-profile-meta">
                  <strong>Configurações de privacidade</strong>
                  <p>Quem pode encontrar e entrar nesta conta.</p>
                </div>

                <div>
                  <div className="acc-radio-group" role="radiogroup" aria-label="Privacidade da conta">
                    <label className={`acc-radio-row${privacyMode === 'private' ? ' is-selected' : ''}`}>
                      <input
                        type="radio"
                        name="account-privacy"
                        checked={privacyMode === 'private'}
                        onChange={() => { setPrivacyMode('private'); setProfileDirty(true) }}
                      />
                      <span>
                        <strong>Privado</strong>
                        <small>Apenas pessoas convidadas podem entrar.</small>
                      </span>
                    </label>
                    <label className={`acc-radio-row${privacyMode === 'request' ? ' is-selected' : ''}`}>
                      <input
                        type="radio"
                        name="account-privacy"
                        checked={privacyMode === 'request'}
                        onChange={() => { setPrivacyMode('request'); setProfileDirty(true) }}
                      />
                      <span>
                        <strong>Entrada por solicitação</strong>
                        <small>Pessoas com domínio verificado podem solicitar entrada.</small>
                      </span>
                    </label>
                    <label className={`acc-radio-row${privacyMode === 'public' ? ' is-selected' : ''}`}>
                      <input
                        type="radio"
                        name="account-privacy"
                        checked={privacyMode === 'public'}
                        onChange={() => { setPrivacyMode('public'); setProfileDirty(true) }}
                      />
                      <span>
                        <strong>Público para a organização</strong>
                        <small>Qualquer pessoa com domínio verificado pode entrar.</small>
                      </span>
                    </label>
                  </div>

                  <div>
                    <strong style={{ display: 'block', fontSize: 13.5, marginBottom: 3 }}>Domínios de e-mail verificados</strong>
                    <p style={{ margin: '0 0 8px', fontSize: 12.5, color: 'var(--muted)' }}>
                      Pessoas com estes domínios podem solicitar entrada na conta.
                    </p>
                    {verifiedDomains.length === 0 ? (
                      <p style={{ margin: '0 0 10px', fontSize: 12.5, color: 'var(--muted)' }}>
                        Nenhum domínio verificado ainda.
                      </p>
                    ) : (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                        {verifiedDomains.map((d) => (
                          <span key={d} className="ui-badge ui-badge--green">{d}</span>
                        ))}
                      </div>
                    )}
                    <div className="acc-domain-row">
                      <input
                        value={domainInput}
                        onChange={(e) => setDomainInput(e.target.value)}
                        placeholder="suaempresa.com.br"
                      />
                      <button type="button" className="ui-button" onClick={handleAddDomain}>
                        <Plus size={14} /> Adicionar domínio
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {brands.length > 0 && (
              <section className="page-card">
                <div className="ui-bar" style={{ marginBottom: 14 }}>
                  <h2 style={{ margin: 0 }}>Marcas vinculadas ({brands.length})</h2>
                  <button
                    type="button"
                    className="ui-button"
                    onClick={openNewBrand}
                    disabled={isLiteBrandLimitReached}
                  >
                    <Plus size={14} /> Nova marca
                  </button>
                </div>
                <div className="brand-tiles" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
                  {brands.map((brand) => (
                    <article key={brand.id} className="brand-tile">
                      <div className="sample-mark" style={{ background: brand.color || '#1a1fd3' }}>
                        <span>{brand.initials}</span>
                      </div>
                      <div className="tile-caption">
                        <strong>{brand.name}</strong>
                        <small>{brand.description || 'Brand Kit oficial'}</small>
                      </div>
                      <div className="ui-tools" style={{ padding: '6px 8px 4px' }}>
                        <button type="button" className="ui-icon" onClick={() => openBrandEditor(brand)} aria-label={`Editar ${brand.name}`}>
                          <Pencil size={14} />
                        </button>
                        <button type="button" className="ui-icon" onClick={() => void removeBrand(brand)} aria-label={`Arquivar ${brand.name}`}>
                          <Trash2 size={14} />
                        </button>
                        <button type="button" className="ui-button compact" onClick={() => navigate(`/brand-kit?marca=${encodeURIComponent(brand.id)}`)}>
                          Abrir <ChevronRight size={13} />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}

            <section className="page-card" style={{ borderColor: '#f0d0ce', background: '#fffaf9' }}>
              <div className="settings-row" style={{ padding: 0, borderBottom: 0 }}>
                <div>
                  <strong style={{ color: '#991b1b', fontSize: 14 }}>Excluir conta da empresa</strong>
                  <small style={{ color: '#6b4c4a', display: 'block', marginTop: 4 }}>
                    Remove permanentemente todos os usuários, projetos, Brand Kits e arquivos armazenados desta conta (inclusive no Cloudflare R2).
                  </small>
                </div>
                <button
                  type="button"
                  className="ui-button"
                  style={{ borderColor: '#e5a4a0', color: '#991b1b', background: '#fff', whiteSpace: 'nowrap' }}
                  onClick={() => {
                    setDeleteConfirmInput('')
                    setShowDeleteAccount(true)
                  }}
                >
                  <Trash2 size={14} /> Excluir conta
                </button>
              </div>
            </section>

            {showDeleteAccount && createPortal(
              <div className="ss-onb-backdrop" role="dialog" aria-modal="true" aria-label="Confirmar exclusão da conta">
                <div className="ss-onb-card" style={{ width: 'min(440px, 92vw)' }}>
                  <div className="ss-onb-body">
                    <h2 style={{ color: '#991b1b' }}>Excluir conta permanentemente</h2>
                    <p className="ss-onb-sub">
                      Esta ação não pode ser desfeita. Todos os projetos, usuários e arquivos desta conta serão apagados definitivamente.
                    </p>
                    <label className="ss-onb-field">
                      <span>
                        Digite <strong>{currentUser?.email || workspace?.name}</strong> para confirmar
                      </span>
                      <input
                        value={deleteConfirmInput}
                        onChange={(e) => setDeleteConfirmInput(e.target.value)}
                        placeholder={currentUser?.email || workspace?.name || 'Confirmação'}
                        disabled={deletingAccount}
                      />
                    </label>
                    <div className="ss-onb-actions" style={{ justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="ss-onb-btn-ghost"
                        disabled={deletingAccount}
                        onClick={() => setShowDeleteAccount(false)}
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        className="ss-onb-btn-primary"
                        style={{ background: '#b91c1c' }}
                        disabled={
                          deletingAccount ||
                          (deleteConfirmInput.trim().toLowerCase() !== (currentUser?.email || '').toLowerCase() &&
                            deleteConfirmInput.trim().toLowerCase() !== (workspace?.name || '').toLowerCase())
                        }
                        onClick={async () => {
                          setDeletingAccount(true)
                          try {
                            await api.deleteWorkspaceAccount(deleteConfirmInput.trim())
                            try {
                              window.localStorage.removeItem('allyo-pending-onboarding')
                            } catch {
                              // ignore
                            }
                            setShowDeleteAccount(false)
                            onLogout()
                          } catch (err) {
                            notify(err instanceof Error ? err.message : 'Não foi possível excluir a conta.')
                            setDeletingAccount(false)
                          }
                        }}
                      >
                        {deletingAccount ? 'Excluindo...' : 'Excluir definitivamente'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>,
              document.body,
            )}
          </>
        )}

        {/* 6. MEMBERS */}
        {tab === 'time' && (
          <>
            <div className="acc-kpi-strip">
              <div className="acc-kpi-card">
                <strong>{adminMembers.length}</strong>
                <div className="acc-kpi-card__foot">
                  <span>Admins</span>
                  {adminMembers[0] && (
                    <span className="initial-badge" style={{ width: 22, height: 22, fontSize: 10, background: adminMembers[0].avatarColor || '#e4e0ec' }}>
                      {adminMembers[0].avatarInitials}
                    </span>
                  )}
                </div>
              </div>
              <div className="acc-kpi-card">
                <strong>{regularMembers.length}</strong>
                <div className="acc-kpi-card__foot"><span>Usuários</span></div>
              </div>
              <div className="acc-kpi-card">
                <strong>0</strong>
                <div className="acc-kpi-card__foot"><span>Usuários convidados</span></div>
              </div>
            </div>

            <div className="acc-members-head">
              <span>Nome</span>
              <span>Equipes</span>
              <span>Papel</span>
            </div>

            <details className="acc-members-group" open>
              <summary>
                <ChevronDown size={14} /> Admins <span style={{ color: 'var(--muted)', fontWeight: 400 }}>{adminMembers.length}</span>
              </summary>
              {adminMembers.map((member) => {
                const memberTeams = teams.filter((t) => t.memberIds.includes(member.id))
                return (
                  <div className="acc-members-row" key={member.id}>
                    <div className="acc-member-cell">
                      <span className="initial-badge" style={{ background: member.avatarColor || '#e4e0ec' }}>
                        {member.avatarUrl ? <img src={member.avatarUrl} alt="" style={{ width: '100%', height: '100%', borderRadius: '50%' }} /> : member.avatarInitials}
                      </span>
                      <div>
                        <strong>
                          {member.name}
                          {member.id === currentUser?.id && <span className="acc-you-tag">Você</span>}
                        </strong>
                        <small>{member.email}</small>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      {memberTeams.length > 0 ? memberTeams.map((t) => (
                        <span key={t.id} className="acc-member-team">
                          <span className="acc-usage-team-badge">{t.name[0]?.toUpperCase()}</span>
                          {t.name}
                        </span>
                      )) : (
                        <span className="acc-member-team">
                          <span className="acc-usage-team-badge">{workspaceInitial}</span>
                          {workspace?.name || 'Geral'}
                        </span>
                      )}
                    </div>
                    <span style={{ fontSize: 13, color: '#2c312e' }}>Admin</span>
                  </div>
                )
              })}
            </details>

            {regularMembers.length > 0 && (
              <details className="acc-members-group" open>
                <summary>
                  <ChevronDown size={14} /> Usuários <span style={{ color: 'var(--muted)', fontWeight: 400 }}>{regularMembers.length}</span>
                </summary>
                {regularMembers.map((member) => {
                  const memberTeams = teams.filter((t) => t.memberIds.includes(member.id))
                  return (
                    <div className="acc-members-row" key={member.id}>
                      <div className="acc-member-cell">
                        <span className="initial-badge" style={{ background: member.avatarColor || '#d7ff70' }}>
                          {member.avatarUrl ? <img src={member.avatarUrl} alt="" style={{ width: '100%', height: '100%', borderRadius: '50%' }} /> : member.avatarInitials}
                        </span>
                        <div>
                          <strong>{member.name}</strong>
                          <small>{member.email}</small>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        {memberTeams.length > 0 ? memberTeams.map((t) => (
                          <span key={t.id} className="acc-member-team">
                            <span className="acc-usage-team-badge">{t.name[0]?.toUpperCase()}</span>
                            {t.name}
                          </span>
                        )) : <span style={{ color: 'var(--muted)', fontSize: 12.5 }}>—</span>}
                      </div>
                      <span style={{ fontSize: 13, color: '#2c312e' }}>{member.jobTitle || 'Membro'}</span>
                    </div>
                  )
                })}
              </details>
            )}
          </>
        )}

        {/* 7. INTEGRATIONS */}
        {tab === 'integracoes' && (
          <div className="settings-width">
            <h2 style={{ fontSize: 14, fontWeight: 600, margin: '0 0 12px', color: '#464b48' }}>Assistentes de IA</h2>
            <section className="page-card">
              <div className="settings-row" style={{ borderBottom: 0, padding: 0, alignItems: 'flex-start' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <strong style={{ fontSize: 15 }}>Allyo MCP</strong>
                    <span className="ui-badge ui-badge--green">Beta</span>
                  </div>
                  <small style={{ marginTop: 4 }}>Adicione este endereço ao Claude ou ChatGPT como conector personalizado.</small>
                </div>
                <button
                  type="button"
                  className="ui-button compact"
                  onClick={() => notify('Copie a URL abaixo e cole em Configurações > Conectores no seu assistente de IA.')}
                >
                  Como conectar <ArrowUpRight size={13} />
                </button>
              </div>
              <div className="acc-copy-bar">
                <span>https://mcp.allyo.space/mcp</span>
                <button type="button" className="ui-icon" aria-label="Copiar URL MCP" onClick={() => void copyMcpUrl()}>
                  <Copy size={14} />
                </button>
              </div>
              <small style={{ color: 'var(--muted)', fontSize: 12 }}>
                Permite consultar projetos, Brand Kits e aprovações diretamente pelo seu assistente de IA.
              </small>
            </section>

            <h2 style={{ fontSize: 14, fontWeight: 600, margin: '24px 0 12px', color: '#464b48' }}>Mensageria e arquivos</h2>
            <section className="page-card" style={{ padding: '6px 20px' }}>
              {[
                { provider: 'slack', label: 'Slack', badge: '#', color: '#4a154b', category: 'collaboration', description: 'Receba atualizações de projetos e responda aprovações no Slack.' },
                { provider: 'google-drive', label: 'Google Drive', badge: 'G', color: '#1a73e8', category: 'collaboration', description: 'Anexe referências e salve entregas aprovadas direto no seu Drive.' },
                { provider: 'figma', label: 'Figma', badge: 'F', color: '#0acf83', category: 'collaboration', description: 'Importe bibliotecas de componentes e referências visuais.' },
              ].map((item) => {
                const activeConn = dataSources.find((c) => c.provider === item.provider && c.status === 'conectado')
                return (
                  <div className="settings-row" key={item.provider}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <span className="acc-app-icon" style={{ color: item.color }}>{item.badge}</span>
                      <div>
                        <strong>{item.label}</strong>
                        <small>{item.description}</small>
                      </div>
                    </div>
                    {activeConn ? (
                      <button type="button" className="ui-button" onClick={() => void handleDisconnectSource(activeConn.id, item.label)}>
                        Desconectar
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="ui-button"
                        disabled={connectingProvider === item.provider}
                        onClick={() => void handleConnectSandboxSource(item.provider, item.label, item.category)}
                      >
                        {connectingProvider === item.provider ? 'Conectando...' : 'Conectar'}
                      </button>
                    )}
                  </div>
                )
              })}
            </section>
          </div>
        )}

        {/* 8. DATA SOURCES */}
        {tab === 'fontes' && (
          <>
            <div className="acc-team-chip-line">
              <span>Equipe</span>
              <span className="acc-team-chip-badge">
                <span className="acc-team-sq" style={{ width: 20, height: 20, fontSize: 10, borderRadius: 5, background: primaryTeam?.color || '#e7ece6' }}>
                  {(primaryTeam?.name || workspace?.name || 'A')[0]?.toUpperCase()}
                </span>
                {primaryTeam?.name || workspace?.name || 'Geral'}
              </span>
            </div>

            <div className="acc-subbar">
              <div className="acc-tabs-row" style={{ margin: 0 }}>
                <button type="button" className={`acc-tab-pill${sourceTab === 'all' ? ' is-active' : ''}`} onClick={() => setSourceTab('all')}>Todas</button>
                <button type="button" className={`acc-tab-pill${sourceTab === 'ads' ? ' is-active' : ''}`} onClick={() => setSourceTab('ads')}>Contas de anúncios</button>
                <button type="button" className={`acc-tab-pill${sourceTab === 'third_party' ? ' is-active' : ''}`} onClick={() => setSourceTab('third_party')}>Terceiros</button>
              </div>
              <div className="ui-tools">
                <button type="button" className="ui-icon" aria-label="Filtrar fontes" onClick={() => notify('Exibindo conectores da equipe.')}>
                  <SlidersHorizontal size={15} />
                </button>
                <button type="button" className="ui-icon" aria-label="Ordenar fontes" onClick={() => notify('Ordenado por nome.')}>
                  <ArrowUpDown size={15} />
                </button>
              </div>
            </div>

            {activeDataSources.length === 0 ? (
              <div className="ui-empty boxed">
                <div className="empty-icon"><Radio size={18} strokeWidth={1.6} /></div>
                <h2>Nenhuma fonte de dados ainda</h2>
                <p>Conecte uma conta de anúncios ou ferramenta de terceiros para que relatórios e IA leiam seus dados de performance.</p>
              </div>
            ) : (
              <div className="ds-table-wrap">
                <div className="ds-table-head">
                  <span>Nome</span>
                  <span>Status</span>
                  <span>Dados desde</span>
                  <span />
                </div>

                {(
                  [
                    { key: 'ads', label: 'Contas de anúncios', items: activeDataSources.filter((c) => c.category === 'ads') },
                    { key: 'third_party', label: 'Terceiros', items: activeDataSources.filter((c) => c.category !== 'ads') },
                  ] as const
                )
                  .filter((group) => group.items.length > 0)
                  .map((group) => {
                    const isCollapsed = Boolean(collapsedSourceGroups[group.key])
                    return (
                      <div key={group.key}>
                        <button
                          type="button"
                          className="ds-group-bar"
                          onClick={() =>
                            setCollapsedSourceGroups((prev) => ({ ...prev, [group.key]: !prev[group.key] }))
                          }
                        >
                          {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                          {group.label} <span>{group.items.length}</span>
                        </button>

                        {!isCollapsed &&
                          group.items.map((conn) => {
                            const isSyncing = syncingSourceId === conn.id
                            const syncedAgo = (() => {
                              if (!conn.lastSyncAt) return 'Sincronizado'
                              const mins = Math.max(0, Math.round((Date.now() - new Date(conn.lastSyncAt).getTime()) / 60000))
                              if (mins < 1) return 'Sincronizado agora'
                              if (mins < 60) return `Sincronizado há ${mins} min`
                              const hrs = Math.round(mins / 60)
                              return `Sincronizado há ${hrs}h`
                            })()
                            const primaryKpiSummary =
                              conn.metricsSummary?.kpis?.length
                                ? conn.metricsSummary.kpis
                                    .slice(0, 2)
                                    .map((k) => `${k.label.replace(' (30d)', '')}: ${k.value}`)
                                    .join(' · ')
                                : null

                            return (
                              <div className="ds-row" key={conn.id}>
                                <div className="ds-row__name">
                                  <span className="ds-row__icon">
                                    <ProviderBrandIcon provider={conn.provider} />
                                  </span>
                                  <div className="ds-row__text">
                                    <strong>{conn.selectedAccountName || conn.label}</strong>
                                    <small>{conn.label}{conn.accountEmail ? ` · ${conn.accountEmail}` : ''}</small>
                                  </div>
                                </div>

                                <div className="ds-row__status">
                                  {isSyncing ? (
                                    <>
                                      <RefreshCw size={13} className="ds-spin" />
                                      <span>Sincronizando</span>
                                    </>
                                  ) : (
                                    <span>{syncedAgo}</span>
                                  )}
                                </div>

                                <div className="ds-row__since">
                                  <span>{isSyncing ? 'Atualizando métricas...' : 'Dados prontos'}</span>
                                  {primaryKpiSummary && <small>{primaryKpiSummary}</small>}
                                </div>

                                <details className="ds-kebab">
                                  <summary aria-label={`Ações para ${conn.label}`}>
                                    <MoreVertical size={15} />
                                  </summary>
                                  <div className="ds-kebab__menu">
                                    {conn.availableAccounts && conn.availableAccounts.length > 1 && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.currentTarget.closest('details')?.removeAttribute('open')
                                          setPropertyPickerConn(conn)
                                          setSelectedPropertyDraft(conn.selectedAccountId || conn.availableAccounts![0].id)
                                        }}
                                      >
                                        <SlidersHorizontal size={14} />
                                        <span>Trocar propriedade</span>
                                      </button>
                                    )}
                                    {conn.mode === 'live' && (conn.provider === 'google-analytics' || conn.provider === 'meta-ads') && (
                                      <button
                                        type="button"
                                        disabled={isSyncing}
                                        onClick={(e) => {
                                          e.currentTarget.closest('details')?.removeAttribute('open')
                                          void handleSyncSource(conn.id, conn.label)
                                        }}
                                      >
                                        <RefreshCw size={14} className={isSyncing ? 'ds-spin' : undefined} />
                                        <span>Sincronizar agora</span>
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.currentTarget.closest('details')?.removeAttribute('open')
                                        navigate('/performance')
                                      }}
                                    >
                                      <ArrowUpRight size={14} />
                                      <span>Ver em Performance</span>
                                    </button>
                                    <div className="ds-kebab__divider" />
                                    <button
                                      type="button"
                                      className="is-danger"
                                      onClick={(e) => {
                                        e.currentTarget.closest('details')?.removeAttribute('open')
                                        void handleDisconnectSource(conn.id, conn.label)
                                      }}
                                    >
                                      <Unlink size={14} />
                                      <span>Desconectar</span>
                                    </button>
                                  </div>
                                </details>
                              </div>
                            )
                          })}
                      </div>
                    )
                  })}
              </div>
            )}

            {propertyPickerConn && createPortal(
              <div className="ds-modal-backdrop" onClick={() => !savingProperty && setPropertyPickerConn(null)}>
                <div className="ds-modal" onClick={(e) => e.stopPropagation()}>
                  <div className="ds-modal__head">
                    <h3>Conectar uma propriedade do {propertyPickerConn.label}</h3>
                    <button
                      type="button"
                      className="ui-icon"
                      aria-label="Fechar"
                      onClick={() => !savingProperty && setPropertyPickerConn(null)}
                    >
                      <X size={16} />
                    </button>
                  </div>
                  <p className="ds-modal__sub">
                    Escolha a propriedade para importar métricas e conversões para o seu workspace.
                  </p>
                  <div className="ds-prop-list">
                    {(propertyPickerConn.availableAccounts || []).map((acc) => {
                      const selected = selectedPropertyDraft === acc.id
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          className={`ds-prop-option${selected ? ' is-selected' : ''}`}
                          onClick={() => setSelectedPropertyDraft(acc.id)}
                        >
                          <span className="ds-prop-radio" aria-hidden="true" />
                          <div>
                            <strong>{acc.name}</strong>
                            <small>{acc.extra ? `${acc.extra} · ` : ''}{acc.id}</small>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                  <div className="ds-modal__foot">
                    <button
                      type="button"
                      className="ui-button"
                      disabled={savingProperty}
                      onClick={() => setPropertyPickerConn(null)}
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      className="ui-button primary"
                      disabled={savingProperty || !selectedPropertyDraft}
                      onClick={async () => {
                        setSavingProperty(true)
                        try {
                          await handleSyncSource(propertyPickerConn.id, propertyPickerConn.label, selectedPropertyDraft)
                          setPropertyPickerConn(null)
                        } finally {
                          setSavingProperty(false)
                        }
                      }}
                    >
                      {savingProperty ? 'Conectando...' : 'Conectar propriedade'}
                    </button>
                  </div>
                </div>
              </div>,
              document.body,
            )}
          </>
        )}

        {/* 9. CUSTOM BREAKDOWNS */}
        {tab === 'detalhamentos' && (
          <div className="ui-empty boxed">
            <div className="empty-icon"><Box size={18} strokeWidth={1.6} /></div>
            <h2>Nenhum detalhamento personalizado ainda</h2>
            <p>Organize seus relatórios de performance por linha de produto, canal ou campanha assim que conectar suas fontes de dados.</p>
            <button type="button" className="ui-button primary" onClick={() => openTab('fontes')}>
              Conectar fonte de dados
            </button>
          </div>
        )}

        {/* 10. PLAN */}
        {tab === 'contratos' && (
          <div className="acc-plan-layout">
            <div>
              <h2 className="acc-plan-sec-title">Seu plano</h2>
              <section className="page-card acc-plan-card">
                <span className="acc-plan-eyebrow">ALLYO {plan.toUpperCase()}</span>

                <div className="acc-plan-hero-row">
                  <div>
                    <strong className="acc-plan-hero-label">Plataforma</strong>
                    <small>Mensalidade fixa · {accountWorkspace?.simultaneousTaskLimit ?? 1} tarefa(s) simultânea(s)</small>
                  </div>
                  <div className="acc-plan-hero-price">
                    <strong>{formatCredits(allowance)}</strong>
                    <span>/ mês</span>
                  </div>
                </div>

                <div className="acc-plan-kv-list">
                  <div className="acc-plan-kv">
                    <span>Pesquisa e relatório de conceitos</span>
                    <strong>Mensal</strong>
                  </div>
                  <div className="acc-plan-kv">
                    <span>Produção criativa</span>
                    <strong>Consumido do seu saldo</strong>
                  </div>
                </div>

                <div className="acc-plan-foot">
                  <div>
                    <strong>Precisa de mais volume?</strong>
                    <small>O plano Enterprise adiciona direção criativa dedicada da nossa equipe sênior.</small>
                  </div>
                  <button type="button" className="ui-button acc-pill-btn" onClick={() => navigate('/inbox')}>
                    <MessageSquare size={14} /> Falar com a equipe
                  </button>
                </div>
              </section>

              <h2 className="acc-plan-sec-title" style={{ marginTop: 24 }}>Tabela de serviços</h2>
              <section className="page-card acc-plan-card">
                <p className="acc-rate-intro">
                  Todo serviço inclui direção criativa, arquivos editáveis e duas rodadas de ajustes.
                </p>

                <div className="acc-tabs-row acc-rate-tabs">
                  {RATE_CARD_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      className={`acc-tab-pill${rateCategory === cat.id ? ' is-active' : ''}`}
                      onClick={() => setRateCategory(cat.id)}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="acc-rate-list">
                  {activeRateGroup.items.map((item) => {
                    const ItemIcon = item.icon
                    return (
                      <div className="acc-rate-row" key={item.title}>
                        <div className="acc-rate-left">
                          <span className="acc-rate-icon"><ItemIcon size={15} strokeWidth={1.7} /></span>
                          <div>
                            <strong style={{ display: 'block', fontSize: 13.5, fontWeight: 500 }}>{item.title}</strong>
                            <small style={{ color: 'var(--muted)', fontSize: 12.5 }}>{item.subtitle}</small>
                          </div>
                        </div>
                        <strong style={{ whiteSpace: 'nowrap', fontSize: 13.5, fontWeight: 600 }}>{item.credits}</strong>
                      </div>
                    )
                  })}
                </div>

                <p className="acc-rate-footnote">
                  Valores de referência por formato padrão. Projetos maiores, filmagens ou conceitos sob medida são orçados sob consulta.
                </p>
              </section>
            </div>

            <div>
              <h2 className="acc-plan-sec-title">Saldo mensal</h2>
              <aside className="page-card acc-plan-card acc-budget-card">
                <small className="acc-budget-kicker">Disponível</small>
                <strong className="acc-budget-value">{formatCredits(credits)}</strong>

                <div className="acc-budget-bar" aria-label="Uso do saldo">
                  <span style={{ width: `${planUsage}%` }} />
                </div>
                <div className="acc-budget-legend">
                  <span>{formatCredits(creditsUsed)} usados</span>
                  <span>{formatCredits(credits)} restantes</span>
                </div>

                <button
                  type="button"
                  className="ui-button primary acc-pill-btn"
                  onClick={() => setShowCredits(true)}
                  disabled={creditPackages.length === 0}
                >
                  Adicionar créditos
                </button>

                <div className="acc-budget-bank">
                  <div className="acc-budget-bank-row">
                    <div>
                      <strong>Banco de créditos</strong>
                      {accountWorkspace?.contractEnd && (
                        <small>Válido até {formatDate(accountWorkspace.contractEnd)}</small>
                      )}
                    </div>
                    <strong>{formatCredits(creditBank)}</strong>
                  </div>
                  <p>
                    Créditos extras e saldos acumulados ficam disponíveis para projetos futuros conforme as regras do contrato.
                  </p>
                </div>
              </aside>
            </div>
          </div>
        )}

        {/* 11. INVOICES */}
        {tab === 'faturas' && (
          <>
            {contracts.length === 0 ? (
              <div className="ui-empty boxed">
                <div className="empty-icon"><FileText size={18} strokeWidth={1.6} /></div>
                <h2>Nenhuma fatura disponível ainda</h2>
                <p>Suas faturas e documentos contratuais aparecerão aqui assim que forem emitidos.</p>
              </div>
            ) : (
              <section className="page-card" style={{ padding: '6px 20px' }}>
                {contracts.map((contract) => (
                  <div className="settings-row" key={contract.id}>
                    <div>
                      <strong>{contract.title}</strong>
                      <small>{formatDate(contract.startsAt)} · {contract.status}</small>
                    </div>
                    <div className="ui-tools">
                      <span className={`ui-badge ${contract.status === 'Vigente' ? 'ui-badge--green' : ''}`}>{contract.status}</span>
                      <strong>{contract.amountCents ? formatCurrency(contract.amountCents) : 'Sob contrato'}</strong>
                    </div>
                  </div>
                ))}
              </section>
            )}
          </>
        )}

        {/* 12. PAYMENT DETAILS */}
        {tab === 'pagamento' && (
          <div className="settings-width">
            <section className="page-card">
              <div className="settings-row" style={{ borderBottom: 0, padding: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span className="acc-app-icon"><CreditCard size={17} strokeWidth={1.7} /></span>
                  <div>
                    <strong>Método de pagamento</strong>
                    <small>Plano {plan} · Cobranças e notas fiscais gerenciadas pela Allyo.</small>
                  </div>
                </div>
                <button type="button" className="ui-button" onClick={() => navigate('/inbox')}>
                  Atualizar pagamento <ArrowUpRight size={14} />
                </button>
              </div>
            </section>

            <section className="page-card">
              <h2 style={{ marginBottom: 18 }}>Faturamento da conta</h2>
              <div className="acc-profile-sec" style={{ padding: 0, gridTemplateColumns: '180px minmax(0, 1fr)', gap: 24 }}>
                <div className="acc-profile-meta">
                  <strong>Endereço de cobrança</strong>
                </div>
                <div style={{ display: 'grid', gap: 14 }}>
                  <div className="acc-field">
                    <label htmlFor="pay-company">Razão social / Empresa</label>
                    <input id="pay-company" value={billingCompany} onChange={(e) => setBillingCompanyDraft(e.target.value)} />
                  </div>
                  <div className="acc-field-grid-2">
                    <div className="acc-field">
                      <label htmlFor="pay-street">Rua</label>
                      <input id="pay-street" value={billingStreet} onChange={(e) => setBillingStreet(e.target.value)} placeholder="Av. Paulista, 1000" />
                    </div>
                    <div className="acc-field">
                      <label htmlFor="pay-zip">CEP</label>
                      <input id="pay-zip" value={billingZip} onChange={(e) => setBillingZip(e.target.value)} placeholder="00000-000" />
                    </div>
                  </div>
                  <div className="acc-field-grid-2">
                    <div className="acc-field">
                      <label htmlFor="pay-city">Cidade</label>
                      <input id="pay-city" value={billingCity} onChange={(e) => setBillingCity(e.target.value)} placeholder="São Paulo" />
                    </div>
                    <div className="acc-field">
                      <label htmlFor="pay-country">País</label>
                      <select id="pay-country" value={billingCountry} onChange={(e) => setBillingCountry(e.target.value)}>
                        <option>Brasil</option>
                        <option>Estados Unidos</option>
                        <option>Portugal</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section className="page-card">
              <h2 style={{ marginBottom: 4 }}>Pessoa de referência</h2>
              <p style={{ margin: '0 0 16px', fontSize: 13 }}>Quem contatamos sobre faturamento e notas fiscais.</p>
              <div className="acc-field-grid-3">
                <div className="acc-field">
                  <label htmlFor="ref-first">Nome</label>
                  <input id="ref-first" value={contactFirst} onChange={(e) => setContactFirstDraft(e.target.value)} />
                </div>
                <div className="acc-field">
                  <label htmlFor="ref-last">Sobrenome</label>
                  <input id="ref-last" value={contactLast} onChange={(e) => setContactLastDraft(e.target.value)} />
                </div>
                <div className="acc-field">
                  <label htmlFor="ref-email">E-mail</label>
                  <input id="ref-email" type="email" value={contactEmail} onChange={(e) => setContactEmailDraft(e.target.value)} />
                </div>
              </div>
            </section>

            <div className="end-row" style={{ marginTop: 18 }}>
              <button
                type="button"
                className="acc-danger-pill"
                onClick={() => navigate('/inbox')}
              >
                Cancelar assinatura
              </button>
            </div>
          </div>
        )}
      </section>

      {showInvite && (
        <Modal onClose={() => setShowInvite(false)} labelId="invite-title">
          <form onSubmit={submitInvite}>
            <ModalHeader id="invite-title" title="Convidar membro" text="O usuário receberá acesso ao workspace." onClose={() => setShowInvite(false)} />
            <label>Nome<input value={inviteName} onChange={(event) => setInviteName(event.target.value)} required /></label>
            <label>E-mail<input type="email" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} required /></label>
            <label>Função<select value={inviteRole} onChange={(event) => setInviteRole(event.target.value)}><option>Membro</option><option>Gestor</option><option>Aprovador</option></select></label>
            <ModalFooter onClose={() => setShowInvite(false)} saving={saving} action="Enviar convite" />
          </form>
        </Modal>
      )}

      {showBrand && (
        <Modal onClose={() => setShowBrand(false)} labelId="brand-title">
          <form onSubmit={submitBrand}>
            <ModalHeader id="brand-title" title={editingBrandId ? 'Editar Brand Kit' : 'Criar nova marca'} text="Nome, descrição e cor de identificação da marca." onClose={() => setShowBrand(false)} />
            <label>Nome da marca<input value={brandName} onChange={(event) => setBrandName(event.target.value)} required /></label>
            <label>Descrição<input value={brandDescription} onChange={(event) => setBrandDescription(event.target.value)} placeholder="Ex.: Marca de produtos digitais" /></label>
            <label>Cor da marca<div className="color-field"><input type="color" value={brandColor} onChange={(event) => setBrandColor(event.target.value)} /><span>{brandColor}</span></div></label>
            <ModalFooter onClose={() => setShowBrand(false)} saving={saving} action={editingBrandId ? 'Salvar alterações' : 'Criar marca'} />
          </form>
        </Modal>
      )}

      {showTeam && (
        <Modal onClose={() => setShowTeam(false)} labelId="create-team-title">
          <form onSubmit={createTeam}>
            <ModalHeader id="create-team-title" title="Criar equipe" text="Informe um nome e escolha uma cor de identificação." onClose={() => setShowTeam(false)} />
            <label>Nome da equipe<input value={newTeam} onChange={(event) => setNewTeam(event.target.value)} placeholder="Ex.: Conteúdo" required /></label>
            <fieldset className="team-color-picker">
              <legend>Cor da equipe</legend>
              <div>{TEAM_COLORS.map((color) => <label key={color} title={color}><input type="radio" name="team-color" value={color} checked={teamColor === color} onChange={() => setTeamColor(color)} /><span style={{ background: color }}><Check size={15} /></span></label>)}</div>
            </fieldset>
            <ModalFooter onClose={() => setShowTeam(false)} saving={saving} action="Criar equipe" />
          </form>
        </Modal>
      )}

      {editingTeam && (
        <Modal onClose={() => setEditingTeamId(null)} labelId="team-title">
          <div className="team-editor">
            <ModalHeader id="team-title" title={`Equipe ${editingTeam.name}`} text="Selecione quem participa desta equipe." onClose={() => setEditingTeamId(null)} />
            <div className="team-editor__members">
              {members.map((member) => (
                <label key={member.id}>
                  <input type="checkbox" checked={teamMemberDraft.includes(member.id)} onChange={() => toggleTeamMember(member.id)} />
                  <span className="member-avatar" style={{ background: member.avatarColor || '#d7ff70' }}>{member.avatarInitials}</span>
                  <span><b>{member.name}</b><small>{member.email}</small></span>
                </label>
              ))}
            </div>
            <footer>
              <button type="button" className="ui-button primary" onClick={saveTeam} disabled={saving}><Check size={15} /> Salvar equipe</button>
            </footer>
          </div>
        </Modal>
      )}

      {showCredits && (
        <Modal className="account-modal--credits" onClose={() => setShowCredits(false)} labelId="credits-title">
          <div>
            <header>
              <div><Sparkles size={22} /><span><h2 id="credits-title">Adicionar créditos extras</h2><p>O pacote selecionado atualiza o saldo e registra a movimentação.</p></span></div>
              <button type="button" onClick={() => setShowCredits(false)} aria-label="Fechar"><X size={18} /></button>
            </header>
            <div className="credit-packages">
              {creditPackages.map((pack) => (
                <article className={pack.recommended ? 'recommended' : ''} key={pack.id}>
                  {pack.recommended && <em>Recomendado</em>}
                  <span>{pack.name}</span>
                  {pack.bonusPercent > 0 && <small>+{pack.bonusPercent}% de bônus</small>}
                  <strong>{pack.credits} créditos</strong>
                  <p>por {formatCurrency(pack.priceCents)}</p>
                  <button className="ui-button" type="button" disabled={saving} onClick={() => void purchaseCredits(pack.id, pack.name)}>Selecionar</button>
                </article>
              ))}
              {creditPackages.length === 0 && <p>Nenhum pacote disponível no momento.</p>}
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

function ModalHeader({ id, title, text, onClose }: { id: string; title: string; text: string; onClose: () => void }) {
  return <header><div><h2 id={id}>{title}</h2><p>{text}</p></div><button type="button" onClick={onClose} aria-label="Fechar"><X size={18} /></button></header>
}

function ModalFooter({ onClose, saving, action }: { onClose: () => void; saving: boolean; action: string }) {
  return <footer><button type="button" className="ui-button" onClick={onClose}>Cancelar</button><button type="submit" className="ui-button primary" disabled={saving}>{action}</button></footer>
}

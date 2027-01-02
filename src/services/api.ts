import type { Project, ProjectTask, TaskBriefing } from '../types'

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000/api'

export interface UserSummary {
  id: string
  name: string
  email: string
  role?: string
  avatarInitials?: string
  avatarColor?: string
  jobTitle?: string
  language?: string
  phone?: string
  timezone?: string
  avatarUrl?: string | null
  avatarFileKey?: string | null
  notificationPreferences?: Record<string, Record<string, boolean>>
}

export type ProfileUpdate = Partial<UserSummary> & { newPassword?: string }

export interface WorkspaceSummary {
  id: string
  name: string
  plan?: string
  credits?: number
  hoursEstimated?: number
  hoursUsed?: number
  productAccess?: Record<string, unknown>
}

export interface ManagedBrandSummary {
  id: string
  name: string
  description: string
  color: string
  initials: string
}

export interface TeamSummary {
  id: string
  name: string
  color: string
  creditsUsed: number
  memberIds: string[]
  members: UserSummary[]
}

export interface ContractSummary {
  id: string
  title: string
  plan: string
  amountCents: number
  startsAt: string
  endsAt: string | null
  status: string
  changeType: string
  documentUrl: string | null
}

export interface CreditTransactionSummary {
  id: string
  description: string
  type: string
  status: string
  amount: number
  createdAt: string
}

export interface CreditPackageSummary {
  id: string
  name: string
  credits: number
  priceCents: number
  bonusPercent: number
  recommended: boolean
}

export interface AccountOverview {
  workspace: {
    id: string
    name: string
    plan: string
    contractStatus: 'VIGENTE' | 'EM_RENOVACAO' | 'SUSPENSO' | 'ENCERRADO'
    planStatus: 'ATIVO' | 'PAUSADO' | 'CANCELADO'
    boosterIncluded: boolean
    monthlyBoosterUnits: number
    simultaneousTaskLimit: number
    creditsAvailable: number
    creditAllowance: number
    creditBank: number
    creditsUsed: number
    boosters: number
    cycleStart: string | null
    cycleEnd: string | null
    contractStart: string | null
    contractEnd: string | null
  }
  members: UserSummary[]
  allyoTeam: UserSummary[]
  brands: ManagedBrandSummary[]
  teams: TeamSummary[]
  contracts: ContractSummary[]
  creditTransactions: CreditTransactionSummary[]
  creditPackages: CreditPackageSummary[]
}

export interface DesignSummary {
  id: number
  taskId?: string | null
  name: string
  version: string
  color: string
  approved: boolean
  aiGenerated?: boolean
  fileKey?: string | null
  fileUrl?: string | null
  thumbnailUrl?: string | null
  contentType?: string
  sizeBytes?: number | null
  textContent?: string | null
  createdAt?: string
  updatedAt?: string
}

export interface ReviewCommentItem {
  id: number
  author: string
  text: string
  time: string
  resolved: boolean
  version: number
  page?: number
  point?: { x: number; y: number }
  annotationId?: number
}

export interface BrandBrainSource {
  title: string
  subtitle: string
  url?: string
  kind: 'web' | 'style' | 'font' | 'file'
}

export interface BrandBrainLogoAssets {
  symbolPrimaryKey?: string
  symbolPrimaryUrl?: string | null
  symbolWhiteKey?: string
  symbolWhiteUrl?: string | null
  symbolHasOwnBackground?: boolean
  lockupPrimaryKey?: string
  lockupPrimaryUrl?: string | null
  lockupWhiteKey?: string
  lockupWhiteUrl?: string | null
  lockupHasOwnBackground?: boolean
  appIconKey?: string
  appIconUrl?: string | null
  faviconKey?: string
  faviconUrl?: string | null
}

export interface BrandBrainProfileData {
  buildStatus?: 'building' | 'ready' | 'failed'
  websiteUrl: string
  tagline: string
  primaryColor: string
  palette: Array<{ name: string; hex: string; role: string; group?: 'brand' | 'neutral' | 'surface' | 'other' }>
  logoUrl: string | null
  logoAssets?: BrandBrainLogoAssets
  fonts: Array<{
    name: string
    role: string
    sample: string
    files?: Array<{ filename: string; fileKey: string; url?: string | null; weight?: string }>
  }>
  typeScale?: Array<{ label: string; sample: string; sizePx?: number; weight?: number }>
  logoUsage: {
    dos: string[]
    donts: string[]
    clearSpace: string
  }
  colourPairing: Array<{
    name: string
    background: string
    foreground: string
    accent: string
    usage: string
  }>
  iconography: {
    style: string
    stroke: string
    guidelines: string[]
  }
  illustrations: {
    style: string
    guidelines: string[]
  }
  buttons: Array<{
    label: string
    variant: 'primary' | 'secondary' | 'outline'
    bg: string
    color: string
    radius: string
  }>
  strategy: {
    brandStrategy: {
      category?: string
      mission: string
      positioning: string
      taglines?: Array<{ context: string; text: string }>
      pillars: string[]
      pillarDetails?: Array<{ title: string; detail: string }>
      valueDrivers?: string[]
    }
    products: Array<{ name: string; description: string }>
    surfaces?: string[]
    parentCompany?: string
    toneOfVoice: {
      traits?: string[]
      summary: string
      principles: Array<{ title: string; detail: string }>
      dos?: string[]
      donts?: string[]
      toneByChannel?: Array<{ channel: string; guidance: string }>
    }
    audiences: Array<{ segment: string; pain: string; message: string }>
    proofPoints: Array<{ label: string; value: string; context: string; status?: 'verified' | 'check_first' }>
    clients?: string[]
  }
  sources: BrandBrainSource[]
  updatedAt: string
}

export interface BrandBrainKit {
  id: string
  name: string
  initials: string
  color: string
  description: string
  assetsCount: number
  sectionsCount: number
  updatedAt: string
  profile: BrandBrainProfileData
  folders?: BrandKitFolder[]
}

export interface BrandKitFolder {
  id: string
  name: string
  description: string
  count: string
  preview: string
  managedBrandId?: string | null
  brandName?: string | null
  resources: Array<{
    id: string
    name: string
    meta: string
    tone?: string
    fileUrl?: string
    contentType?: string
    sizeBytes?: number
  }>
}

export interface UploadedFile {
  fileKey: string
  readUrl: string
  sizeBytes: number
  contentType: string
  etag: string | null
}

export interface ProjectClosureState {
  status: 'pending' | 'confirmed' | 'needs_more'
  requestedBy: string
  requestedAt: string
  note?: string
  respondedBy?: string | null
  respondedAt?: string | null
  survey?: {
    nps?: number
    quality?: number
    responsiveness?: number
    valueForMoney?: number
    comment?: string
    submittedBy?: string
    submittedAt?: string
  } | null
}

export interface ProjectFileSummary {
  id: string
  projectId: string
  name: string
  fileKey: string
  fileUrl: string
  contentType: string
  sizeBytes: number
  category: 'arquivo' | 'design' | 'briefing' | 'link'
  uploadedBy: string
  createdAt: string
}

export interface CatalogAddonRule {
  name: string
  step?: number
  unit?: string
  credits?: number
  additionalCredits?: number
  included?: number
  deliveryLimit?: string
}

export interface CatalogAddon {
  code: string
  name: string
  credits: number
  billable: boolean
  rule: CatalogAddonRule | null
}

export interface CatalogProduct {
  code: string
  name: string
  description: string
  imageUrl?: string | null
  category: string
  subcategory: string | null
  specialistRole: string
  slaHours: number
  deliveryQuantity: number | null
  billing: {
    label: string | null
    ruleKey: string | null
    unit: string
    step: number
    includedGroups: number
    includedQuantity: number
    countablePieces: boolean
    maxQuantity: number | null
    unitNote: string | null
    wordsPerUnit: number | null
    characterCredits: number | null
  }
  credits: {
    original: number
    additional: number | null
    resize: number | null
    variation: number | null
    additionalAllowed: boolean
    resizeAllowed: boolean
    variationAllowed: boolean
  }
  formats: {
    editable: string[]
    final: string[]
    available: string[]
    sizesAndRatios: string[]
    channels: string[]
  }
  addons: CatalogAddon[]
  relatedOptions: string[]
  version: number
}

export interface CatalogScope {
  quantity: number
  taskRepeats: number
  resizeCount: number
  variationCount: number
  characterCount: number
  addons: Record<string, number>
  creativePath?: 'new-direction' | 'new-concept' | 'follow-references'
  hasConceptVisual?: boolean
  boosters?: number
}

export interface CatalogQuote {
  catalogCode: string
  productName: string
  scope: CatalogScope
  taskCredits?: number
  totalCredits: number
  slaHours: number
  standardSlaHours?: number
  estimatedDeliveryAt?: string
  standardDeliveryAt?: string
  breakdown: {
    base: number
    additional: number
    resize: number
    variation: number
    characters: number
    addons: number
    conceptVisual?: number
    boosters?: number
    boosterCredits?: number
    boosterHoursSaved?: number
    taskRepeats: number
    addonItems: Array<{ code: string; name: string; quantity: number; credits: number }>
  }
}

export interface ClientDashboardSummary {
  tasks: Array<ProjectTask & {
    projectName: string
    reviewDesignId: number | null
  }>
  metrics: {
    queueCount: number
    pendingReviewCount: number
    averageRating: number | null
    ratingCount: number
  }
}

export interface ProjectBriefingInput {
  existingProjectId?: string
  objective?: string
  audience?: string
  tone?: string
  overview?: string
  projectGoal?: string
  creativePath?: 'new-direction' | 'new-concept' | 'follow-references'
  referenceLinks?: string[]
  selectedFormats?: string[]
  catalogCode?: string
  catalogScope?: CatalogScope
  deliverySchema?: ProjectDeliverySchema
}

export interface ProjectDeliveryItem {
  id: string
  position: number
  label: string
  title: string
  copy: string
  instructions: string
  cta: string
}

export interface ProjectDeliverySchema {
  version: 1
  taskType: 'carousel' | 'presentation' | 'storyboard' | 'landing' | 'document' | 'image-set' | 'generic'
  structure: 'cards' | 'slides' | 'scenes' | 'sections' | 'pages' | 'images' | 'items'
  itemLabel: string
  items: ProjectDeliveryItem[]
}

export interface ProjectBriefingSummary {
  id: string
  projectId: string
  serviceId?: string | null
  catalogCode?: string | null
  catalogSnapshot: Record<string, unknown>
  scope: Partial<CatalogScope>
  objective: string
  audience?: string | null
  tone?: string | null
  overview?: string | null
  deliverables: string[]
  formats: string[]
  creativeDirection: string[]
  estimatedHours: number
  creditsConsumed: number
  creditsEstimated: number
  durationHours: number
  deliveryDate: string
}

export function getAuthToken(): string | null {
  return localStorage.getItem('allyo-auth-token')
}

export function setAuthToken(token: string) {
  localStorage.setItem('allyo-auth-token', token)
  localStorage.setItem('allyo-demo-auth', 'true')
}

export function clearAuthToken() {
  localStorage.removeItem('allyo-auth-token')
  localStorage.removeItem('allyo-demo-auth')
}

export class ApiError extends Error {
  status: number
  data?: any

  constructor(message: string, status: number, data?: any) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken()
  const headers = new Headers(options.headers || {})
  if (options.body !== undefined && options.body !== null && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  })

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ error: 'Erro de comunicação com o servidor' }))
    const message = errorData.message || errorData.error || `HTTP ${response.status}`
    throw new ApiError(message, response.status, errorData)
  }

  return response.json()
}

export function resolveStorageUrl(url?: string | null): string {
  if (!url) return ''
  if (url.startsWith('/')) {
    return `${API_BASE.replace(/\/api$/, '')}${url}`
  }
  return url
}

export interface InboxConversationItem {
  id: string
  sourceType: 'project' | 'thread'
  projectId: string | null
  threadId: string | null
  title: string
  subtitle: string
  status: string
  pinned: boolean
  unreadCount: number
  messageCount: number
  lastMessageText: string
  lastMessageAuthor: string
  lastMessageAt: string
  projectRoute: string | null
}

export interface InboxThreadMessage {
  id: string
  threadId: string
  authorName: string
  authorRole: string
  initials: string
  text: string
  attachments: Array<{ name: string; url?: string }>
  mine: boolean
  createdAt: string
}

export interface GlobalLibraryItem {
  id: string
  type: 'files' | 'designs' | 'brand' | 'reports'
  title: string
  subtitle: string
  status: string
  projectId: string | null
  projectName: string | null
  brandId: string | null
  brandName: string | null
  folderName: string | null
  contentType: string
  fileUrl: string | null
  thumbnailUrl: string | null
  sizeBytes: number | null
  favorite: boolean
  createdAt: string
}

export interface LoopReportAttachment {
  kind: 'loop_report'
  reportType: 'market_research' | 'ad_concepts'
  scheduledLabel: string
  brandName: string
  websiteUrl?: string
  steps: Array<{ title: string; detail: string }>
  summaryParagraphs: string[]
  signals: string[]
  caveats: string[]
  card: {
    eyebrow: string
    headline: string
    subtitle: string
    categoryLabel: string
  }
  marketData?: {
    pushingNowTitle: string
    pushingNowBody: string
    forBrandNote: string
    deltaLabel: string
    videoVsStaticSummary: string
    competitors: Array<{
      brand: string
      sells: string
      runs: string
      activeAds: number
      videoPct: number
      staticPct: number
      carouselPct: number
    }>
    avgVideoPct: number
    avgStaticPct: number
    avgCarouselPct: number
    formatTrends: Array<{ group: string; share: string; trend: string; move: string }>
    offersSummary: string
    featuredAds?: Array<{
      id: string
      brandName: string
      format: string
      daysActive: number
      status: string
      headline: string
      mediaUrl?: string | null
      videoUrl?: string | null
      metaAdUrl?: string | null
    }>
    notes: Array<{ title: string; body: string }>
  }
  conceptsData?: {
    intro: string
    assumptions: string[]
    concepts: Array<{
      code: string
      mode: 'Explorar' | 'Escalar'
      title: string
      hook: string
      body: string
      cta: string
      format: string
      offer: string
      accent: string
    }>
  }
}

export interface LoopRunItem {
  id: string
  loopId: string
  idempotencyKey: string
  status: 'agendado' | 'executado' | 'falhou' | 'sem_fonte'
  summary: string
  reportPayload: string
  inboxThreadId?: string
  errorMessage?: string | null
  startedAt: string
  finishedAt?: string | null
  createdAt: string
}

export interface WorkspaceLoopItem {
  id: string
  name: string
  description: string
  prompt: string
  cadence: 'Diário' | 'Semanal' | 'Mensal'
  timezone: string
  status: 'ativo' | 'pausado'
  sourceType: 'internal_projects' | 'brand_kit' | 'external_ads'
  brandId?: string | null
  lastRunAt?: string | null
  nextRunAt?: string | null
  createdAt: string
  runs: LoopRunItem[]
}

export interface DataSourceProviderStatus {
  provider: string
  label: string
  category: 'ads' | 'analytics'
  group: 'ads' | 'third_party'
  authType: 'oauth' | 'api_key'
  configured: boolean
  callbackUrl?: string
  missingEnvHint?: string
}

export interface DataSourceConnectionItem {
  id: string
  provider: string
  label: string
  category: string
  status: string
  mode: string
  config?: string
  lastSyncAt?: string | null
  updatedAt: string
  accountEmail?: string
  selectedAccountId?: string
  selectedAccountName?: string
  availableAccounts?: Array<{ id: string; name: string; extra?: string }>
  metricsSummary?: {
    periodLabel: string
    syncedAt: string
    headline: string
    kpis: Array<{ label: string; value: string }>
    topChannels?: Array<{ name: string; sessions: number; sharePct: number }>
    topPages?: Array<{ path: string; title: string; views: number }>
  } | null
}

export interface PerformanceOverviewResponse {
  period: '7d' | '30d' | '90d'
  hasExternalSources: boolean
  connectedSources: DataSourceConnectionItem[]
  internalMetrics: {
    projectsTotal: number
    projectsActive: number
    tasksTotal: number
    completedTasks: number
    designsTotal: number
    approvedDesigns: number
    approvalRate: number
    creditsSpentInPeriod: number
  }
  byProject: Array<{
    projectId: string
    name: string
    service: string
    status: string
    progress: number
    tasksCount: number
    designsCount: number
    approvedCount: number
  }>
  demoData: {
    isDemo: boolean
    label: string
    kpis: Array<{ label: string; value: string; delta: string }>
    campaigns: Array<{ id: string; name: string; channel: string; spend: string; ctr: string; roas: string; status: string }>
  } | null
}

export interface InspirationItemSummary {
  id: string
  title: string
  brandName: string
  category: string
  channel: string
  format: string
  summary: string
  accent: string
  source: 'catalog_allyo' | 'workspace_asset' | 'fixture_local'
  catalogCode?: string
  bookmarked: boolean
  collectionId: string | null
}

export interface InspirationCollectionSummary {
  id: string
  name: string
  description: string
  createdAt: string
  _count?: { bookmarks: number }
}

export interface MarketCompetitorBrand {
  id: string
  brandKitId: string
  brandKitName: string
  name: string
  domain: string
  instagramHandle?: string
  logoUrl?: string | null
  color: string
  initials: string
  metaQuery: string
  nicheReason?: string
  adsCount: number
}

export interface MarketCreativeItem {
  id: string
  brandId: string
  brandKitId: string
  brandKitName: string
  brandName: string
  brandLogoUrl?: string | null
  kind: 'ad' | 'post'
  platform: 'Meta' | 'Instagram' | 'TikTok' | 'LinkedIn'
  platformsList: string[]
  format: 'Imagem' | 'Vídeo' | 'Carrossel'
  slidesCount?: number
  status: 'Ativo' | 'Inativo'
  daysActive: number
  startedAtLabel: string
  styles: string[]
  aspect: 'portrait' | 'tall' | 'square'
  palette: [string, string, string]
  mediaUrl?: string | null
  videoUrl?: string | null
  carouselImages?: string[]
  metaAdId?: string | null
  metaAdUrl: string
  eyebrow: string
  headline: string
  copy: string
  ctaLabel: string
  sourceEngine: 'scrapecreators' | 'meta_api' | 'gemini_market'
}

export interface InspirationMarketResponse {
  brandKits: Array<{ id: string; name: string; color: string }>
  competitors: MarketCompetitorBrand[]
  creatives: MarketCreativeItem[]
  collections: InspirationCollectionSummary[]
  bookmarks: Array<{ itemId: string; collectionId: string | null }>
  liveConnector: 'scrapecreators' | 'meta_api' | 'gemini_market'
}

export interface WorkspaceNotificationItem {
  id: string
  title: string
  body: string
  route: string
  read: boolean
  createdAt: string
}

export interface BriefAssistantMessage {
  role: 'user' | 'assistant'
  text: string
}

export interface BriefGapItem {
  id: string
  section: 'open' | 'technical' | 'reference' | 'layout' | 'copy'
  label: string
}

export interface BriefQuestionItem {
  id: string
  question: string
  kind: 'choice' | 'text'
  options?: string[]
  placeholder?: string
}

export interface BriefStackAddon {
  code: string
  catalogCode?: string
  name: string
  credits: number
  totalCredits?: number
  quantity: number
  unitLabel?: string
  specialistRole?: string
  reason?: string
}

export interface BriefDocumentState {
  title: string
  scope: string
  deliverables: string[]
  channels: string | null
  dimensions: string | null
  quantity: number
  editableFormat: string | null
  finalFormat: string | null
  references: string | null
  objective: string
  audience: string
  creativeDirection: string
  copyDirection: string | null
  stackAddons?: BriefStackAddon[]
  needsConceptVisual?: boolean
  gaps: BriefGapItem[]
}

export interface MatchedCatalogRule {
  code: string
  name: string
  category: string
  subcategory: string | null
  specialistRole: string
  slaHours: number
  creditsOriginal: number
  creditsAdditional: number
  billingLabel: string
  includedQuantity: number
  maxQuantity: number | null
  formatsEditable: string[]
  formatsFinal: string[]
  sizesAndRatios: string[]
  channels: string[]
}

export interface BriefAssistantResponse {
  assistantReply: string
  selectedBrandName: string | null
  matchedProduct: MatchedCatalogRule | null
  estimatedCredits: number
  estimatedSlaHours?: number
  brief: BriefDocumentState
  questions: BriefQuestionItem[]
}

export interface AccountAnalyticsSummary {
  creditsAvailable: number
  creditAllowance: number
  creditsUsed: number
  totalDebitRecorded: number
  projectsCount: number
  tasksCount: number
  projectsByStatus: Record<string, number>
  tasksByStatus: Record<string, number>
  teamUsage: Array<{ id: string; name: string; color: string; creditsUsed: number }>
}

export const api = {
  // Storage helper
  resolveStorageUrl,

  // Auth
  async getAuthProviders() {
    return request<{
      passwordEnabled: boolean
      otpEnabled: boolean
      googleEnabled: boolean
      googleClientId: string | null
    }>('/auth/providers')
  },

  async loginWithPassword(email: string, password: string) {
    const res = await request<{
      success: boolean
      token: string
      user: UserSummary
      workspace: WorkspaceSummary
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
    if (res.token) setAuthToken(res.token)
    return res
  },

  async requestPasswordReset(email: string) {
    return request<{ success: boolean; message: string; debugCode?: string }>('/auth/password-reset/request', {
      method: 'POST',
      body: JSON.stringify({ email }),
    })
  },

  async confirmPasswordReset(data: { email: string; code: string; newPassword: string }) {
    const res = await request<{
      success: boolean
      token: string
      user: UserSummary
      workspace: WorkspaceSummary
    }>('/auth/password-reset/confirm', {
      method: 'POST',
      body: JSON.stringify(data),
    })
    if (res.token) setAuthToken(res.token)
    return res
  },

  async loginWithGoogle(credential: string, allowSignup = false) {
    const res = await request<{
      success: boolean
      isNewAccount?: boolean
      token: string
      user: UserSummary
      workspace: WorkspaceSummary
    }>('/auth/google', {
      method: 'POST',
      body: JSON.stringify({ credential, allowSignup }),
    })
    if (res.token) setAuthToken(res.token)
    return res
  },

  async signup(payload: { email: string; name: string; password?: string }) {
    return request<{ success: boolean; message: string; debugCode?: string }>('/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async completeOnboarding(payload: { companyName?: string; monthlyAdSpend?: string; startTrial?: boolean }) {
    return request<{ success: boolean; workspace: WorkspaceSummary }>('/account/onboarding/complete', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async deleteWorkspaceAccount(confirmText: string) {
    return request<{
      deleted: boolean
      workspaceId: string
      deletedUsersCount: number
      deletedObjectsCount: number
      storageProvider: string
    }>('/account/workspace', {
      method: 'DELETE',
      body: JSON.stringify({ confirmText }),
    })
  },

  async sendOtp(identity: string) {
    return request<{ success: boolean; message: string; debugCode?: string }>('/auth/otp/send', {
      method: 'POST',
      body: JSON.stringify({ identity }),
    })
  },

  async verifyOtp(identity: string, code: string) {
    const res = await request<{
      success: boolean
      token: string
      user: UserSummary
      workspace: WorkspaceSummary
    }>('/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify({ identity, code }),
    })
    if (res.token) setAuthToken(res.token)
    return res
  },

  async consumeImpersonation(code: string) {
    const res = await request<{
      success: boolean
      token: string
      user: UserSummary
      workspace: WorkspaceSummary
    }>('/auth/impersonation/consume', {
      method: 'POST',
      body: JSON.stringify({ code }),
    })
    if (res.token) setAuthToken(res.token)
    return res
  },

  async demoSession() {
    const res = await request<{
      success: boolean
      token: string
      user: UserSummary
      workspace: WorkspaceSummary
    }>('/auth/demo-session', {
      method: 'POST',
    })
    if (res.token) setAuthToken(res.token)
    return res
  },

  async getMe() {
    return request<{ user: UserSummary; workspace: WorkspaceSummary }>('/auth/me')
  },

  // Projects
  async getProjects(): Promise<Project[]> {
    return request<Project[]>('/projects')
  },

  async getProject(id: string) {
    return request<Project & { briefing: ProjectBriefingSummary | null; designs: DesignSummary[]; tasksList: ProjectTask[] }>(`/projects/${id}`)
  },

  async createProject(data: Partial<Project> & ProjectBriefingInput): Promise<Project> {
    return request<Project>('/projects', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  async getProjectClosure(projectId: string) {
    return request<{ closure: ProjectClosureState | null }>(`/projects/${encodeURIComponent(projectId)}/closure`)
  },

  async respondProjectClosure(
    projectId: string,
    payload: {
      action: 'confirm' | 'needs_more' | 'undo' | 'survey'
      taskId?: string
      survey?: { nps?: number; quality?: number; responsiveness?: number; valueForMoney?: number; comment?: string }
    },
  ) {
    return request<{ closure: ProjectClosureState }>(`/projects/${encodeURIComponent(projectId)}/closure-response`, {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  // Catalog
  async getCatalog() {
    return request<{ schemaVersion: string; products: CatalogProduct[] }>('/catalog')
  },

  async getClientDashboard() {
    return request<ClientDashboardSummary>('/dashboard/client')
  },

  async quoteCatalogProduct(catalogCode: string, scope: CatalogScope) {
    return request<CatalogQuote>('/catalog/quote', {
      method: 'POST',
      body: JSON.stringify({ catalogCode, ...scope }),
    })
  },

  async toggleFavorite(id: string) {
    return request<{ id: string; favorite: boolean }>(`/projects/${id}/favorite`, {
      method: 'PATCH',
    })
  },

  async updateProjectGroup(id: string, groupName: string | null) {
    return request<{ id: string; groupName: string | null }>(`/projects/${id}/group`, {
      method: 'PATCH',
      body: JSON.stringify({ groupName }),
    })
  },

  // Messages
  async getMessages(projectId: string) {
    return request<Array<{
      id: number
      person: string
      role: string
      initials: string
      text: string
      time: string
      mine: boolean
      deliveryId?: number | null
    }>>(`/projects/${projectId}/messages`)
  },

  async sendMessage(projectId: string, text: string, deliveryId?: number) {
    return request<{
      id: number
      person: string
      role: string
      initials: string
      text: string
      time: string
      mine: boolean
      deliveryId?: number | null
    }>(`/projects/${projectId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ text, deliveryId }),
    })
  },

  // Designs & Reviews
  async getDesigns(projectId: string) {
    return request<DesignSummary[]>(`/projects/${projectId}/designs`)
  },

  async getDesignReview(designId: number) {
    return request<{
      id: number
      name: string
      version: string
      approved: boolean
      fileUrl: string | null
      thumbnailUrl: string | null
      contentType: string
      textContent: string | null
      comments: ReviewCommentItem[]
      annotations: Record<string, unknown>[]
    }>(`/designs/${designId}/review`)
  },

  async addComment(designId: number, data: {
    text: string
    version: number
    page?: number
    point?: { x: number; y: number }
    annotationId?: number
    annotations?: { type: 'draw' | 'arrow' | 'rectangle' | 'text'; color: string; width: number; payload: Record<string, unknown> }[]
  }) {
    return request<ReviewCommentItem & { annotations?: Record<string, unknown>[] }>(`/designs/${designId}/comments`, {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  async setCommentResolved(designId: number, commentId: number, resolved: boolean) {
    return request<{ id: number; resolved: boolean }>(`/designs/${designId}/comments/${commentId}`, {
      method: 'PATCH',
      body: JSON.stringify({ resolved }),
    })
  },

  async addAnnotation(designId: number, data: { type: 'draw' | 'arrow' | 'rectangle' | 'text'; version: number; page?: number; color: string; width: number; payload: Record<string, unknown> }) {
    return request<Record<string, unknown> & { id: number }>(`/designs/${designId}/annotations`, {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  async requestChanges(designId: number, data?: { notes?: string }) {
    return request<{ success: boolean; designId: number; taskId?: string | null; status: string; newVersion: string; newVersionNumber: number; project?: { status: string; progress: number; tasks: number } }>(`/designs/${designId}/request-changes`, {
      method: 'POST',
      body: JSON.stringify(data || {}),
    })
  },

  async setDesignApproval(designId: number, approved: boolean, feedback?: { rating: number; comment?: string }, scope: 'asset' | 'task' = 'asset') {
    return request<{ success: boolean; id: number; approved: boolean; approvedDesignIds?: number[]; taskId?: string | null; project?: { status: string; progress: number; tasks: number }; feedback?: { rating: number; comment: string | null } | null }>(`/designs/${designId}/approval`, {
      method: 'POST',
      body: JSON.stringify({ approved, ...feedback, ...(scope === 'task' ? { scope } : {}) }),
    })
  },

  // Brand Kit
  async getBrandKit(brandId?: string): Promise<BrandKitFolder[]> {
    const query = brandId ? `?brandId=${encodeURIComponent(brandId)}` : ''
    return request<BrandKitFolder[]>(`/brand-kit${query}`)
  },

  async addBrandKitResource(data: {
    folderId: string
    name: string
    meta: string
    tone?: string
    fileKey?: string
    contentType?: string
    sizeBytes?: number
  }) {
    return request<BrandKitFolder['resources'][number]>('/brand-kit/resources', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  async createBrandKitFolder(data: { brandId: string; name: string; description?: string; preview: string }) {
    return request<BrandKitFolder>('/brand-kit/folders', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  async deleteBrandKitFolder(folderId: string) {
    return request<{ success: boolean }>(`/brand-kit/folders/${folderId}`, { method: 'DELETE' })
  },

  async deleteBrandKitResource(resourceId: string) {
    return request<{ success: boolean }>(`/brand-kit/resources/${resourceId}`, { method: 'DELETE' })
  },

  // Storage
  async uploadFile(file: File, folder: 'designs' | 'brand-kit' | 'briefings' | 'project-files' | 'avatars'): Promise<UploadedFile> {
    const ticket = await request<{ uploadUrl: string; fileKey: string; expiresIn: number }>('/storage/presigned-url', {
      method: 'POST',
      body: JSON.stringify({
        folder,
        filename: file.name,
        contentType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
      }),
    })

    const uploadUrl = ticket.uploadUrl.startsWith('/')
      ? `${API_BASE.replace(/\/api$/, '')}${ticket.uploadUrl}`
      : ticket.uploadUrl

    const headers: Record<string, string> = {
      'Content-Type': file.type || 'application/octet-stream',
    }
    const token = getAuthToken()
    if (token && uploadUrl.includes('/api/storage/local-upload')) {
      headers['Authorization'] = `Bearer ${token}`
    }

    const upload = await fetch(uploadUrl, {
      method: 'PUT',
      headers,
      body: file,
    })
    if (!upload.ok) throw new Error(`Falha ao enviar arquivo para o armazenamento (HTTP ${upload.status})`)

    return request<UploadedFile>('/storage/confirm', {
      method: 'POST',
      body: JSON.stringify({ fileKey: ticket.fileKey }),
    })
  },

  async getProjectFiles(projectId: string) {
    return request<ProjectFileSummary[]>(`/projects/${projectId}/files`)
  },

  async addProjectFile(projectId: string, data: {
    name: string
    fileKey: string
    contentType: string
    sizeBytes: number
    category?: Exclude<ProjectFileSummary['category'], 'link'>
  }) {
    return request<ProjectFileSummary>(`/projects/${projectId}/files`, {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  async addProjectResourceLink(projectId: string, data: { name: string; url: string }) {
    return request<ProjectFileSummary>(`/projects/${projectId}/resource-links`, {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  // Brand Brain
  async getBrandBrainStatus() {
    return request<{
      customerAccess: 'available' | 'unavailable'
      minimumHistoryMonths: number
      requiresAllyoRelease: boolean
    }>('/brand-brain/status')
  },

  async getBrandBrainKits() {
    return request<{ kits: BrandBrainKit[] }>('/brand-brain/kits')
  },

  async generateBrandBrainKit(data: {
    brandId?: string
    name?: string
    websiteUrl?: string
    description?: string
    primaryColor?: string
    guidelineFiles?: Array<{
      name: string
      fileKey: string
      contentType?: string
      sizeBytes?: number
    }>
  }) {
    return request<BrandBrainKit>('/brand-brain/kits/generate', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  async deleteBrandBrainKit(id: string) {
    return request<{ success: boolean; id: string }>(`/brand-brain/kits/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
  },

  async queryBrandBrain(question: string) {
    return request<{ question: string; answer: string; sourcesCount: number; confidence: string }>('/brand-brain/query', {
      method: 'POST',
      body: JSON.stringify({ question }),
    })
  },

  // Team & Profile
  async updateMe(data: ProfileUpdate) {
    return request<{ success: boolean; user: UserSummary }>('/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(data),
    })
  },

  async getMembers(): Promise<UserSummary[]> {
    return request<UserSummary[]>('/auth/members')
  },

  async addMember(data: { name: string; email: string; jobTitle?: string; role?: string }) {
    return request<UserSummary>('/auth/members', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  // Account
  async getAccount(): Promise<AccountOverview> {
    return request<AccountOverview>('/account/overview')
  },

  async createBrand(data: { name: string; description: string; color: string }) {
    return request<ManagedBrandSummary>('/account/brands', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  async updateBrand(brandId: string, data: { name: string; description: string; color: string }) {
    return request<ManagedBrandSummary>(`/account/brands/${brandId}`, { method: 'PATCH', body: JSON.stringify(data) })
  },

  async archiveBrand(brandId: string) {
    return request<void>(`/account/brands/${brandId}`, { method: 'DELETE' })
  },

  async createTeam(data: { name: string; color: string }) {
    return request<TeamSummary>('/account/teams', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  async updateTeamMembers(teamId: string, memberIds: string[]) {
    return request<TeamSummary>(`/account/teams/${teamId}/members`, {
      method: 'PUT',
      body: JSON.stringify({ memberIds }),
    })
  },

  async purchaseCredits(packageId: string) {
    return request<{ creditsAvailable: number; transaction: CreditTransactionSummary }>('/account/credits/purchase', {
      method: 'POST',
      body: JSON.stringify({ packageId }),
    })
  },

  // Tasks
  async createTask(projectId: string, data: { title: string; team?: string; deadlineDays?: number }) {
    return request<ProjectTask>(`/projects/${projectId}/tasks`, {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  async updateTask(projectId: string, taskId: string, data: { status?: string; delivery?: string; title?: string; team?: string; assignee?: string | null; briefing?: TaskBriefing }) {
    return request<ProjectTask>(`/projects/${projectId}/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    })
  },

  // Inbox Global
  async getInbox(params?: { search?: string; filter?: string }) {
    const qs = new URLSearchParams()
    if (params?.search) qs.set('search', params.search)
    if (params?.filter) qs.set('filter', params.filter)
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    return request<{ items: InboxConversationItem[]; totalUnread: number }>(`/inbox${suffix}`)
  },

  async createInboxThread(data: { title: string; kind?: 'account' | 'support' | 'briefing'; initialMessage?: string }) {
    return request<{ id: string; title: string }>('/inbox/threads', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  async getInboxThreadMessages(threadId: string) {
    return request<{ thread: { id: string; title: string; kind: string; pinned: boolean; unreadCount: number }; messages: InboxThreadMessage[] }>(`/inbox/threads/${threadId}/messages`)
  },

  async sendInboxThreadMessage(threadId: string, data: { text: string; clientMessageId?: string }) {
    return request<InboxThreadMessage>(`/inbox/threads/${threadId}/messages`, {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  async updateInboxThread(threadId: string, data: { title?: string; pinned?: boolean; unreadCount?: number }) {
    return request<{ id: string; title: string; pinned: boolean; unreadCount: number }>(`/inbox/threads/${threadId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    })
  },
  async deleteInboxThread(threadId: string) {
    return request<{ ok: boolean; id: string }>(`/inbox/threads/${threadId}`, {
      method: 'DELETE',
    })
  },
  async getBrandModels() {
    return request<{
      models: Array<{
        id: string
        name: string
        instructions: string
        brandId: string | null
        brandName: string | null
        images: Array<{ fileKey: string | null; name: string; url: string | null }>
        createdAt: string
      }>
    }>('/brand-kit/brand-models')
  },
  async createBrandModel(data: {
    name: string
    instructions?: string
    brandId?: string | null
    images: Array<{ fileKey?: string | null; fileUrl?: string | null; name?: string | null }>
  }) {
    return request<{
      id: string
      name: string
      instructions: string
      brandId: string | null
      brandName: string | null
      images: Array<{ fileKey: string | null; name: string; url: string | null }>
      createdAt: string
    }>('/brand-kit/brand-models', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },
  async deleteBrandModel(id: string) {
    return request<{ ok: boolean; id: string }>(`/brand-kit/brand-models/${id}`, {
      method: 'DELETE',
    })
  },
  async generateBrandAsset(data: {
    prompt: string
    brandModelId: string
    aspectRatio?: '1:1' | '4:5' | '9:16' | '16:9'
    style?: string
  }) {
    return request<{
      imageUrl: string
      mimeType: string
      brandName: string | null
      brandModelName: string
      referencesUsed: number
      aspectRatio: string
      caption: string
    }>('/inbox/generate-asset', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  async markInboxProjectRead(projectId: string) {
    return request<{ id: string; unread: number }>(`/inbox/projects/${projectId}/read`, {
      method: 'PATCH',
      body: JSON.stringify({}),
    })
  },

  // Library Global
  async getLibrary(params?: { search?: string; type?: string; brandId?: string; projectId?: string; status?: string; sort?: string }) {
    const qs = new URLSearchParams()
    if (params?.search) qs.set('search', params.search)
    if (params?.type) qs.set('type', params.type)
    if (params?.brandId) qs.set('brandId', params.brandId)
    if (params?.projectId) qs.set('projectId', params.projectId)
    if (params?.status) qs.set('status', params.status)
    if (params?.sort) qs.set('sort', params.sort)
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    return request<{
      items: GlobalLibraryItem[]
      brands: Array<{ id: string; name: string; color: string }>
      projects: Array<{ id: string; name: string }>
      counts: Record<string, number>
    }>(`/library${suffix}`)
  },

  // Loops
  async getLoops() {
    return request<{ loops: WorkspaceLoopItem[]; defaultTimezone: string }>('/loops')
  },

  async createLoop(data: {
    name: string
    description?: string
    prompt: string
    cadence: 'Diário' | 'Semanal' | 'Mensal'
    timezone: string
    sourceType: 'internal_projects' | 'brand_kit' | 'external_ads'
    brandId?: string | null
  }) {
    return request<WorkspaceLoopItem>('/loops', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  async updateLoop(id: string, data: Partial<WorkspaceLoopItem>) {
    return request<WorkspaceLoopItem>(`/loops/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    })
  },

  async deleteLoop(id: string) {
    return request<{ deleted: boolean; id: string }>(`/loops/${id}`, {
      method: 'DELETE',
    })
  },

  async runLoop(id: string, data?: { idempotencyKey?: string; simulateStatus?: 'executado' | 'agendado' | 'falhou' }) {
    return request<LoopRunItem>(`/loops/${id}/run`, {
      method: 'POST',
      body: JSON.stringify(data || {}),
    })
  },

  async quickstartBrandLoops(data: { websiteUrl: string; brandName?: string; competitors?: string[] }) {
    return request<{ loops: WorkspaceLoopItem[]; threadIds: string[]; primaryThreadId: string }>('/loops/quickstart-brand', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  // Performance
  async getPerformanceOverview(params?: { period?: '7d' | '30d' | '90d'; demo?: boolean }) {
    const qs = new URLSearchParams()
    if (params?.period) qs.set('period', params.period)
    if (params?.demo) qs.set('demo', 'true')
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    return request<PerformanceOverviewResponse>(`/performance/overview${suffix}`)
  },

  // Inspiration
  async getInspiration(params?: { search?: string; category?: string; channel?: string; savedOnly?: boolean; collectionId?: string }) {
    const qs = new URLSearchParams()
    if (params?.search) qs.set('search', params.search)
    if (params?.category) qs.set('category', params.category)
    if (params?.channel) qs.set('channel', params.channel)
    if (params?.savedOnly) qs.set('savedOnly', 'true')
    if (params?.collectionId) qs.set('collectionId', params.collectionId)
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    return request<{
      items: InspirationItemSummary[]
      collections: InspirationCollectionSummary[]
      categories: string[]
      channels: string[]
      bookmarkedCount: number
    }>(`/inspiration${suffix}`)
  },

  async saveInspirationBookmark(data: { itemId: string; title: string; brandName: string; category: string; collectionId?: string | null }) {
    return request<{ id: string }>('/inspiration/bookmarks', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  async removeInspirationBookmark(itemId: string) {
    return request<{ removed: boolean }>(`/inspiration/bookmarks/${encodeURIComponent(itemId)}`, {
      method: 'DELETE',
    })
  },

  async createInspirationCollection(data: { name: string; description?: string }) {
    return request<InspirationCollectionSummary>('/inspiration/collections', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  async deleteInspirationCollection(id: string) {
    return request<{ deleted: boolean }>(`/inspiration/collections/${id}`, {
      method: 'DELETE',
    })
  },

  async getInspirationMarket(params?: { brandId?: string; refresh?: boolean }) {
    const qs = new URLSearchParams()
    if (params?.brandId) qs.set('brandId', params.brandId)
    if (params?.refresh) qs.set('refresh', '1')
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    return request<InspirationMarketResponse>(`/inspiration/market${suffix}`)
  },

  async followMarketCompetitor(data: { brandKitId: string; competitorName: string; competitorDomain?: string }) {
    return request<{ ok: boolean; competitorsCount: number }>('/inspiration/market/follow', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  async unfollowMarketCompetitor(data: { brandKitId: string; competitorId: string; unfollow?: boolean }) {
    return request<{ ok: boolean }>('/inspiration/market/unfollow', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  // Notifications
  async getNotifications() {
    return request<{ items: WorkspaceNotificationItem[]; unreadCount: number }>('/notifications')
  },

  async markAllNotificationsRead() {
    return request<{ ok: boolean }>('/notifications/read-all', {
      method: 'PATCH',
      body: JSON.stringify({}),
    })
  },

  async markNotificationRead(id: string) {
    return request<WorkspaceNotificationItem>(`/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PATCH',
      body: JSON.stringify({}),
    })
  },

  // Account Data Sources & Analytics
  async getDataSourcesOAuthStatus() {
    return request<{ providers: DataSourceProviderStatus[] }>('/account/data-sources/oauth-status')
  },

  async startDataSourceOAuth(provider: string, returnPath = '/conta?tab=fontes') {
    return request<{ authUrl: string }>(`/account/data-sources/oauth/${encodeURIComponent(provider)}/start`, {
      method: 'POST',
      body: JSON.stringify({ returnPath }),
    })
  },

  async connectApiKeyDataSource(data: { provider: 'northbeam' | 'appsflyer'; apiKey: string; clientId?: string }) {
    return request<DataSourceConnectionItem>('/account/data-sources/api-key', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  async syncDataSource(id: string, accountId?: string) {
    return request<DataSourceConnectionItem>(`/account/data-sources/${id}/sync`, {
      method: 'POST',
      body: JSON.stringify(accountId ? { accountId } : {}),
    })
  },

  async getDataSources() {
    return request<{ connections: DataSourceConnectionItem[] }>('/account/data-sources')
  },

  async connectDataSource(data: { provider: string; label: string; category?: string; accountIdentifier?: string }) {
    return request<DataSourceConnectionItem>('/account/data-sources', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  async disconnectDataSource(id: string) {
    return request<{ disconnected: boolean }>(`/account/data-sources/${id}`, {
      method: 'DELETE',
    })
  },

  async getAccountAnalytics() {
    return request<AccountAnalyticsSummary>('/account/analytics')
  },

  async runBriefAssistant(data: {
    messages: BriefAssistantMessage[]
    catalogCode?: string
    serviceName?: string
    currentBrief?: Partial<BriefDocumentState> | null
  }) {
    return request<BriefAssistantResponse>('/inbox/brief-assistant', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },
}

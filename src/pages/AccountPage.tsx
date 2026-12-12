import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowLeftRight,
  Box,
  Check,
  ChevronRight,
  CircleUser,
  CreditCard,
  Download,
  Eye,
  File,
  FileText,
  LayoutGrid,
  LogOut,
  PanelLeft,
  Pencil,
  PieChart,
  Plug,
  Radio,
  ReceiptText,
  ShoppingBag,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useApp } from '../AppContext'
import { SsIcon } from '../components/SupersideIcons'
import { allyoPlanEntitlements } from '../config/allyoPlans'
import { api, type AccountAnalyticsSummary, type DataSourceConnectionItem, type ManagedBrandSummary } from '../services/api'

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
      { id: 'marcas', icon: CircleUser, label: 'Perfil e marcas' },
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
const CONTRACT_STATUS_LABELS = { VIGENTE: 'Contrato vigente', EM_RENOVACAO: 'Contrato em renovação', SUSPENSO: 'Contrato suspenso', ENCERRADO: 'Contrato encerrado' } as const
const PLAN_STATUS_LABELS = { ATIVO: 'Plano ativo', PAUSADO: 'Plano pausado', CANCELADO: 'Plano cancelado' } as const

function formatDate(value: string | null | undefined, includeTime = false) {
  if (!value) return 'Não informado'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Não informado'
  return new Intl.DateTimeFormat('pt-BR', includeTime ? { dateStyle: 'short', timeStyle: 'short' } : { dateStyle: 'short' }).format(date)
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

export function AccountPage({ onLogout }: { onLogout: () => void }) {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { workspace, members, brands, account, addMember, addBrand, updateBrand, archiveBrand, refreshAccount, notify } = useApp()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const requestedTab = searchParams.get('tab')
  const tab: AccountTab = ALL_TABS.some((item) => item.id === requestedTab) ? (requestedTab as AccountTab) : 'visao'
  const [showInvite, setShowInvite] = useState(false)
  const [showBrand, setShowBrand] = useState(false)
  const [editingBrandId, setEditingBrandId] = useState<string | null>(null)
  const [showTeam, setShowTeam] = useState(false)
  const [showCredits, setShowCredits] = useState(false)
  const [editingTeamId, setEditingTeamId] = useState<string | null>(null)
  const [teamMemberDraft, setTeamMemberDraft] = useState<string[]>([])
  const [inviteName, setInviteName] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState('Membro')
  const [brandName, setBrandName] = useState('')
  const [brandDescription, setBrandDescription] = useState('')
  const [brandColor, setBrandColor] = useState('#004c46')
  const [newTeam, setNewTeam] = useState('')
  const [teamColor, setTeamColor] = useState(TEAM_COLORS[0])
  const [saving, setSaving] = useState(false)
  const [dataSources, setDataSources] = useState<DataSourceConnectionItem[]>([])
  const [analytics, setAnalytics] = useState<AccountAnalyticsSummary | null>(null)
  const [connectingProvider, setConnectingProvider] = useState<string | null>(null)

  const accountWorkspace = account?.workspace
  const teams = useMemo(() => account?.teams ?? [], [account?.teams])
  const contracts = account?.contracts ?? []
  const creditEntries = account?.creditTransactions ?? []
  const creditPackages = account?.creditPackages ?? []
  const credits = accountWorkspace?.creditsAvailable ?? workspace?.credits ?? 0
  const allowance = accountWorkspace?.creditAllowance ?? 0
  const creditBank = accountWorkspace?.creditBank ?? 0
  const creditsUsed = accountWorkspace?.creditsUsed ?? 0
  const boosters = accountWorkspace?.monthlyBoosterUnits ?? accountWorkspace?.boosters ?? 0
  const plan = accountWorkspace?.plan ?? workspace?.plan ?? 'Sem plano'
  const isLiteBrandLimitReached = plan.trim().toLocaleLowerCase('pt-BR') === 'lite' && brands.length >= 1
  const planUsage = allowance > 0 ? Math.min(100, Math.round((creditsUsed / allowance) * 100)) : 0
  const statementMovement = creditEntries.reduce((total, entry) => total + entry.amount, 0)
  const statementOpeningBalance = credits - statementMovement
  const statementPeriod = accountWorkspace?.cycleStart && accountWorkspace?.cycleEnd
    ? `Período atual: ${formatDate(accountWorkspace.cycleStart)} a ${formatDate(accountWorkspace.cycleEnd)}`
    : 'Movimentações exibidas'
  const currentContract = contracts.find((contract) => contract.status === 'Vigente') ?? contracts[0]
  const contractStatus = accountWorkspace?.contractStatus ?? (currentContract ? 'VIGENTE' : 'ENCERRADO')
  const planStatus = accountWorkspace?.planStatus ?? 'ATIVO'
  const boosterIncluded = accountWorkspace?.boosterIncluded ?? (boosters > 0)
  const contractPeriod = accountWorkspace?.contractEnd
    ? `${CONTRACT_STATUS_LABELS[contractStatus]} até ${formatDate(accountWorkspace.contractEnd)}`
    : CONTRACT_STATUS_LABELS[contractStatus]
  const planEntitlements = allyoPlanEntitlements({
    plan,
    creditAllowance: allowance,
    simultaneousTaskLimit: accountWorkspace?.simultaneousTaskLimit ?? 1,
    boosterIncluded,
    monthlyBoosterUnits: boosters,
  })
  const editingTeam = teams.find((team) => team.id === editingTeamId)
  const hasOpenModal = showInvite || showBrand || showTeam || showCredits || Boolean(editingTeam)

  useEffect(() => {
    if (tab !== 'fontes' && tab !== 'integracoes' && tab !== 'analytics' && tab !== 'uso') return
    let active = true
    if (tab === 'fontes' || tab === 'integracoes') {
      api.getDataSources().then((res) => {
        if (active) setDataSources(res.connections || [])
      }).catch(() => {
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
      notify(`${label} conectado em modo de teste (sandbox).`)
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

  const downloadStatement = () => {
    if (creditEntries.length === 0) return notify('Não há movimentações para baixar')
    const rows = creditEntries.map((entry) => [entry.description, entry.type, entry.status, entry.amount, entry.createdAt])
    const csv = [['Atividade', 'Tipo', 'Status', 'Créditos', 'Data'], ...rows].map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(';')).join('\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    link.download = 'extrato-creditos.csv'
    link.click()
    URL.revokeObjectURL(link.href)
  }

  const currentHeading = ALL_TABS.find((t) => t.id === tab)?.label || 'Conta'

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
          <h1>{currentHeading}</h1>
          <div className="ui-tools">
            {tab === 'time' && (
              <>
                <button type="button" className="ui-button" onClick={() => setShowTeam(true)}>
                  <SsIcon id="add" /> Criar equipe
                </button>
                <button type="button" className="ui-button primary" onClick={() => setShowInvite(true)}>
                  <SsIcon id="invite" /> Convidar membro
                </button>
              </>
            )}
            {tab === 'marcas' && (
              <button
                type="button"
                className="ui-button primary"
                onClick={openNewBrand}
                disabled={isLiteBrandLimitReached}
              >
                <SsIcon id="add" /> Nova marca
              </button>
            )}
            {tab === 'creditos' && (
              <button
                type="button"
                className="ui-button primary"
                onClick={() => setShowCredits(true)}
                disabled={creditPackages.length === 0}
              >
                <ShoppingBag size={15} /> Comprar créditos
              </button>
            )}
            <button type="button" className="ui-button" onClick={onLogout}>
              <LogOut size={15} /> Sair
            </button>
          </div>
        </header>

        {tab === 'visao' && (
          <>
            <div className="account-summary">
              <section>
                <p><SsIcon id="loop" /> Saldo</p>
                <strong>{credits} cr</strong>
                <small>{allowance} contratados · {creditBank} no banco</small>
                <button type="button" onClick={() => openTab('creditos')}>Ver extrato</button>
              </section>
              <section>
                <p><SsIcon id="performance" /> Uso no ciclo</p>
                <strong>{creditsUsed} cr</strong>
                <small>{planUsage}% da franquia utilizada · {plan}</small>
                <button type="button" onClick={() => openTab('analytics')}>Ver analytics</button>
              </section>
              <section>
                <p><SsIcon id="brief" /> Contrato</p>
                <strong>{plan}</strong>
                <small>{PLAN_STATUS_LABELS[planStatus]} · {contractPeriod.toLocaleLowerCase('pt-BR')}</small>
                <button type="button" onClick={() => openTab('contratos')}>Ver contrato</button>
              </section>
            </div>

            <section className="teams-section">
              <div className="ui-bar">
                <h2>Equipes e marcas</h2>
                <div className="ui-tools">
                  <button type="button" className="ui-button" onClick={() => setShowTeam(true)}>
                    <SsIcon id="add" /> Criar equipe
                  </button>
                  <button type="button" className="ui-button" onClick={() => openTab('marcas')}>
                    Gerenciar marcas ({brands.length})
                  </button>
                </div>
              </div>

              <section className="page-card muted-card">
                <h2>Equipes com saldo compartilhado</h2>
                <div className="team-tiles">
                  {teams.length === 0 ? (
                    <p style={{ margin: 0 }}>Nenhuma equipe criada ainda.</p>
                  ) : (
                    teams.map((team) => (
                      <button
                        key={team.id}
                        type="button"
                        className="team-tile"
                        onClick={() => openTeamEditor(team.id)}
                      >
                        <span className="initial-badge" style={{ background: team.color }}>{team.name[0]}</span>
                        <span>
                          <strong>{team.name}</strong>
                          <small>{team.memberIds.length} membro(s)</small>
                        </span>
                        <strong>{team.creditsUsed} cr</strong>
                        <small>Total utilizado</small>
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
          </>
        )}

        {tab === 'analytics' && (
          <div className="analytic-grid">
            <section className="page-card chart-card chart-large muted-card">
              <h2>Consumo da conta</h2>
              <small style={{ color: 'var(--muted)' }}>
                Créditos usados neste ciclo: {analytics?.creditsUsed ?? creditsUsed} de {analytics?.creditAllowance ?? allowance} contratados
              </small>
              <div className="example-bars" aria-label="Evolução do consumo">
                <i style={{ height: `${Math.max(15, Math.min(95, planUsage || 25))}%` }} />
                <i style={{ height: '42%' }} />
                <i style={{ height: '65%' }} />
                <i style={{ height: '50%' }} />
              </div>
            </section>

            <section className="page-card chart-card chart-medium muted-card">
              <h2>Atividade de projetos</h2>
              <small style={{ color: 'var(--muted)' }}>Totais registrados no workspace</small>
              <p style={{ marginTop: 18 }}><strong>{analytics?.projectsCount ?? 0}</strong> projetos</p>
              <p><strong>{analytics?.tasksCount ?? 0}</strong> tarefas operacionais</p>
              <p><strong>{analytics?.totalDebitRecorded ?? 0}</strong> débitos lançados</p>
            </section>

            <section className="page-card" style={{ gridColumn: '1 / -1' }}>
              <h2>Uso por equipe</h2>
              {(analytics?.teamUsage || []).length === 0 ? (
                <p>Nenhuma equipe cadastrada ainda.</p>
              ) : (
                <div className="member-list">
                  {analytics!.teamUsage.map((team) => (
                    <div key={team.id} className="member-row">
                      <span className="initial-badge" style={{ background: team.color }}>{team.name[0]}</span>
                      <span><strong>{team.name}</strong></span>
                      <strong>{team.creditsUsed} créditos</strong>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {tab === 'creditos' && (
          <div className="balance-width">
            <section className="page-card muted-card" style={{ padding: 0 }}>
              <div className="month-row">
                <strong>{statementPeriod}</strong>
                <button type="button" className="ui-button compact" style={{ marginLeft: 'auto' }} onClick={downloadStatement}>
                  <Download size={13} /> Baixar CSV
                </button>
              </div>
              <div className="balance-amount">
                <p style={{ margin: '0 0 6px' }}>Saldo disponível para novos projetos</p>
                <strong>{credits} créditos</strong>
              </div>
            </section>

            <section className="page-card muted-card">
              <h2>Detalhamento do saldo</h2>
              <details className="balance-disclosure" open>
                <summary>
                  <span>⊕ Saldo inicial contratado</span>
                  <strong>{allowance} créditos</strong>
                </summary>
                <p>Franquia do plano {plan} · abertura no extrato: {statementOpeningBalance} créditos.</p>
              </details>
              <details className="balance-disclosure">
                <summary>
                  <span>⊖ Créditos utilizados</span>
                  <strong>{creditsUsed} créditos</strong>
                </summary>
                <p>{creditEntries.length} movimentações registradas neste período.</p>
              </details>
              <div className="balance-disclosure">
                <span>◷ Banco de créditos e Boosters</span>
                <strong>{creditBank} banco · {boosters} booster(s)</strong>
              </div>
            </section>

            <section className="page-card">
              <h2>Extrato de movimentações</h2>
              {creditEntries.length === 0 ? (
                <p>Nenhuma movimentação registrada neste ciclo.</p>
              ) : (
                <div className="member-list">
                  {creditEntries.map((entry) => (
                    <div className="member-row" key={entry.id}>
                      <span>
                        <strong>{entry.description}</strong>
                        <small>{formatDate(entry.createdAt, true)} · {entry.type}</small>
                      </span>
                      <span className="ui-badge">{entry.status}</span>
                      <strong style={{ color: entry.amount < 0 ? '#b42318' : '#087b57' }}>
                        {entry.amount > 0 ? `+${entry.amount}` : entry.amount} cr
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {tab === 'time' && (
          <div className="settings-width">
            <section className="page-card">
              <h2>Membros ({members.length})</h2>
              {members.length === 0 ? (
                <p>Nenhum membro cadastrado.</p>
              ) : (
                members.map((member) => (
                  <div className="member-row" key={member.id}>
                    <span className="initial-badge" style={{ background: member.avatarColor || '#d7ff70' }}>
                      {member.avatarUrl ? <img src={member.avatarUrl} alt="" style={{ width: '100%', height: '100%', borderRadius: '50%' }} /> : member.avatarInitials}
                    </span>
                    <span>
                      <strong>{member.name}</strong>
                      <small>{member.email}</small>
                    </span>
                    <span className="ui-badge">{member.jobTitle || 'Membro'}</span>
                  </div>
                ))
              )}
            </section>

            <section className="page-card">
              <h2>Equipes ({teams.length})</h2>
              {teams.length === 0 ? (
                <p>Nenhuma equipe criada.</p>
              ) : (
                teams.map((team) => (
                  <div className="settings-row" key={team.id}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span className="initial-badge" style={{ background: team.color }}>{team.name[0]}</span>
                      <span>
                        <strong>{team.name}</strong>
                        <small>{team.memberIds.length} membro(s) · {team.creditsUsed} créditos usados</small>
                      </span>
                    </span>
                    <button type="button" className="ui-button" onClick={() => openTeamEditor(team.id)}>
                      Gerenciar
                    </button>
                  </div>
                ))
              )}
            </section>
          </div>
        )}

        {tab === 'marcas' && (
          <div className="settings-width">
            {isLiteBrandLimitReached && (
              <p style={{ marginBottom: 14, color: 'var(--muted)' }}>
                Seu plano Lite inclui 1 Brand Kit.
              </p>
            )}
            <div className="brand-tiles" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))' }}>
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
          </div>
        )}

        {tab === 'fontes' && (
          <div className="settings-width">
            <p style={{ color: 'var(--muted)', marginBottom: 16 }}>
              Conectores operam em modo sandbox neste ambiente para validação segura sem disparos externos.
            </p>
            {[
              { provider: 'meta-ads', label: 'Meta Ads', category: 'ads', description: 'Campanhas de Instagram e Facebook Ads (modo teste).' },
              { provider: 'google-ads', label: 'Google Ads', category: 'ads', description: 'Indicadores de pesquisa, display e YouTube (modo teste).' },
              { provider: 'google-analytics', label: 'Google Analytics', category: 'analytics', description: 'Conversões e sessões de landing pages (modo teste).' },
              { provider: 'linkedin-ads', label: 'LinkedIn Ads', category: 'ads', description: 'Geração de demanda B2B (modo teste).' },
              { provider: 'slack', label: 'Slack', category: 'collaboration', description: 'Notificações de revisão e entregas (modo teste).' },
              { provider: 'figma', label: 'Figma', category: 'collaboration', description: 'Importação de referências e kits de UI (modo teste).' },
            ].map((catalogSource) => {
              const activeConn = dataSources.find((c) => c.provider === catalogSource.provider && c.status === 'conectado')
              return (
                <section key={catalogSource.provider} className="page-card">
                  <div className="settings-row" style={{ borderBottom: 0, padding: 0 }}>
                    <div>
                      <strong>{catalogSource.label}</strong>
                      <small>{catalogSource.description}</small>
                    </div>
                    <div className="ui-tools">
                      <span className={`ui-badge ${activeConn ? 'ui-badge--green' : ''}`}>
                        {activeConn ? `Conectado (${activeConn.mode})` : 'Desconectado'}
                      </span>
                      {activeConn ? (
                        <button type="button" className="ui-button" onClick={() => void handleDisconnectSource(activeConn.id, catalogSource.label)}>
                          Desconectar
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="ui-button primary"
                          disabled={connectingProvider === catalogSource.provider}
                          onClick={() => void handleConnectSandboxSource(catalogSource.provider, catalogSource.label, catalogSource.category)}
                        >
                          {connectingProvider === catalogSource.provider ? 'Conectando...' : 'Conectar (Sandbox)'}
                        </button>
                      )}
                    </div>
                  </div>
                </section>
              )
            })}
          </div>
        )}

        {tab === 'contratos' && (
          <div className="settings-width">
            <section className="page-card">
              <div className="settings-row">
                <div>
                  <strong>Plano {plan}</strong>
                  <small>
                    {CONTRACT_STATUS_LABELS[contractStatus]} · {PLAN_STATUS_LABELS[planStatus]}
                    {accountWorkspace?.contractStart ? ` · desde ${formatDate(accountWorkspace.contractStart)}` : ''}
                  </small>
                </div>
                {currentContract?.documentUrl && (
                  <a className="ui-button" href={currentContract.documentUrl} target="_blank" rel="noreferrer">
                    <Eye size={14} /> Visualizar contrato
                  </a>
                )}
              </div>
              <div className="settings-row">
                <div>
                  <strong>Limites operacionais</strong>
                  <small>
                    {accountWorkspace?.simultaneousTaskLimit ?? 1} tarefa(s) simultânea(s) ·{' '}
                    {boosterIncluded ? `${boosters} Booster(s) por ciclo` : 'Booster não incluso'}
                  </small>
                </div>
                <strong>{creditsUsed} / {allowance} cr usados</strong>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
                {planEntitlements.map((benefit) => (
                  <span key={benefit.label} className={`ui-badge ${benefit.included ? 'ui-badge--green' : ''}`}>
                    {benefit.included ? '✓' : '×'} {benefit.label}
                  </span>
                ))}
              </div>
            </section>

            <section className="page-card">
              <h2>Histórico de contratos</h2>
              {contracts.length === 0 ? (
                <p>Nenhum histórico de contrato registrado.</p>
              ) : (
                contracts.map((contract) => (
                  <div className="settings-row" key={contract.id}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <ReceiptText size={17} />
                      <span>
                        <strong>{contract.title}</strong>
                        <small>{formatDate(contract.startsAt)}{contract.endsAt ? ` — ${formatDate(contract.endsAt)}` : ''} · {contract.changeType}</small>
                      </span>
                    </span>
                    <div className="ui-tools">
                      <span className={`ui-badge ${contract.status === 'Vigente' ? 'ui-badge--green' : ''}`}>{contract.status}</span>
                      {contract.documentUrl && (
                        <a className="ui-icon" href={contract.documentUrl} target="_blank" rel="noreferrer" aria-label={`Visualizar ${contract.title}`}>
                          <Eye size={15} />
                        </a>
                      )}
                    </div>
                  </div>
                ))
              )}
            </section>
          </div>
        )}

        {tab === 'uso' && (
          <div className="settings-width">
            <section className="page-card">
              <h2>Uso de créditos no período</h2>
              <p>{statementPeriod} · {creditsUsed} de {allowance} créditos utilizados ({planUsage}%).</p>
              {creditEntries.length === 0 ? (
                <div className="ui-empty boxed" style={{ marginTop: 16 }}>
                  <div className="empty-icon"><PieChart size={18} /></div>
                  <h2>Sem consumo registrado neste ciclo</h2>
                  <p>O detalhamento de uso por projeto e entrega aparecerá aqui conforme os créditos forem consumidos.</p>
                </div>
              ) : (
                <div className="member-list" style={{ marginTop: 12 }}>
                  {creditEntries.map((entry) => (
                    <div className="member-row" key={entry.id}>
                      <span>
                        <strong>{entry.description}</strong>
                        <small>{formatDate(entry.createdAt, true)} · {entry.type}</small>
                      </span>
                      <span className="ui-badge">{entry.status}</span>
                      <strong>{entry.amount > 0 ? `+${entry.amount}` : entry.amount} cr</strong>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {tab === 'integracoes' && (
          <div className="settings-width">
            <section className="page-card">
              <h2>Mensageria e arquivos</h2>
              {[
                { provider: 'slack', label: 'Slack', category: 'collaboration', description: 'Receba alertas de revisões e aprovações direto nos canais do time.' },
                { provider: 'figma', label: 'Figma', category: 'collaboration', description: 'Importe referências visuais e kits de interface para os projetos.' },
                { provider: 'google-drive', label: 'Google Drive', category: 'collaboration', description: 'Sincronize arquivos de referência e entregas aprovadas.' },
              ].map((item) => {
                const activeConn = dataSources.find((c) => c.provider === item.provider && c.status === 'conectado')
                return (
                  <div className="settings-row" key={item.provider}>
                    <div>
                      <strong>{item.label}</strong>
                      <small>{item.description}</small>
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
                        {connectingProvider === item.provider ? 'Conectando...' : `Conectar ${item.label}`}
                      </button>
                    )}
                  </div>
                )
              })}
            </section>
          </div>
        )}

        {tab === 'detalhamentos' && (
          <div className="settings-width">
            <div className="ui-empty boxed">
              <div className="empty-icon"><Box size={18} /></div>
              <h2>Nenhum detalhamento personalizado criado</h2>
              <p>Organize seus relatórios de performance por linha de produto, canal ou campanha assim que conectar suas fontes de dados.</p>
              <button type="button" className="ui-button primary" onClick={() => openTab('fontes')}>
                Conectar fonte de dados
              </button>
            </div>
          </div>
        )}

        {tab === 'pagamento' && (
          <div className="settings-width">
            <section className="page-card">
              <h2>Método de pagamento</h2>
              <div className="settings-row">
                <div>
                  <strong>Gestão comercial Allyo</strong>
                  <small>Plano {plan} · {PLAN_STATUS_LABELS[planStatus]}. Cobranças e notas fiscais são gerenciadas pelo atendimento comercial.</small>
                </div>
                <button type="button" className="ui-button" onClick={() => navigate('/inbox')}>
                  Falar com atendimento
                </button>
              </div>
            </section>
            <section className="page-card">
              <h2>Faturamento da conta</h2>
              <h3>Workspace</h3>
              <p>{workspace?.name || 'Minha Conta'}</p>
              <h3>Contrato</h3>
              <p>{contractPeriod}</p>
            </section>
          </div>
        )}

        {tab === 'faturas' && (
          <div className="settings-width">
            <section className="page-card">
              <h2>Condição de pagamento vigente</h2>
              <p>
                Plano <strong>{plan}</strong> · Status: <strong>{PLAN_STATUS_LABELS[planStatus]}</strong>.
                Faturamento e notas fiscais são sincronizados pelo atendimento comercial sem cobranças automáticas no portal.
              </p>
            </section>
            <section className="page-card">
              <h2>Histórico de faturamento ({contracts.length})</h2>
              {contracts.length === 0 ? (
                <p>Nenhuma fatura ou aditivo contratual registrado ainda.</p>
              ) : (
                contracts.map((contract) => (
                  <div className="settings-row" key={contract.id}>
                    <span>
                      <strong>{contract.title}</strong>
                      <small>{formatDate(contract.startsAt)} · {contract.status}</small>
                    </span>
                    <strong>{contract.amountCents ? formatCurrency(contract.amountCents) : 'Sob contrato'}</strong>
                  </div>
                ))
              )}
            </section>
          </div>
        )}
      </section>

      {showInvite && (
        <Modal onClose={() => setShowInvite(false)} labelId="invite-title">
          <form onSubmit={submitInvite}>
            <ModalHeader id="invite-title" title="Convidar usuário" text="O usuário receberá acesso ao workspace." onClose={() => setShowInvite(false)} />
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
              <div><Sparkles size={22} /><span><h2 id="credits-title">Comprar créditos extras</h2><p>O pacote selecionado atualiza o saldo e registra a movimentação.</p></span></div>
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

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Project, ProjectTask } from './types'
import { api, type AccountOverview, type ManagedBrandSummary, type ProfileUpdate, type ProjectBriefingInput, type UserSummary, type WorkspaceSummary, clearAuthToken } from './services/api'
import { socket, type SocketEventPayload } from './services/socket'

interface Toast {
  message: string
  id: number
}

export type AppTask = ProjectTask

export type ProjectWithTasks = Project & { tasksList?: AppTask[] }

export type ManagedBrand = ManagedBrandSummary

interface AppContextValue {
  projects: Project[]
  addProject: (project: Partial<Project> & ProjectBriefingInput) => Promise<Project>
  toast: Toast | null
  notify: (message: string) => void
  currentUser: UserSummary | null
  workspace: WorkspaceSummary | null
  members: UserSummary[]
  allyoTeam: UserSummary[]
  brands: ManagedBrand[]
  account: AccountOverview | null
  isLoading: boolean
  refreshUser: () => Promise<void>
  refreshProjects: () => Promise<void>
  refreshAccount: () => Promise<void>
  updateProfile: (data: ProfileUpdate) => Promise<void>
  addMember: (data: { name: string; email: string; jobTitle?: string }) => Promise<void>
  addBrand: (data: Pick<ManagedBrand, 'name' | 'description' | 'color'>) => Promise<void>
  updateBrand: (id: string, data: Pick<ManagedBrand, 'name' | 'description' | 'color'>) => Promise<void>
  archiveBrand: (id: string) => Promise<void>
  createTask: (projectId: string, title: string, team?: string) => Promise<ProjectTask>
  toggleTaskStatus: (projectId: string, taskId: string, currentStatus: string) => Promise<ProjectTask>
  toggleProjectFavorite: (projectId: string) => Promise<boolean>
  setProjectGroup: (projectId: string, groupName: string | null) => Promise<string | null>
  logout: () => void
}

const AppContext = createContext<AppContextValue | null>(null)

export function AppProvider({ children, onLogout }: { children: ReactNode; onLogout?: () => void }) {
  const [projects, setProjects] = useState<Project[]>([])
  const [toast, setToast] = useState<Toast | null>(null)
  const [currentUser, setCurrentUser] = useState<UserSummary | null>(null)
  const [workspace, setWorkspace] = useState<WorkspaceSummary | null>(null)
  const [members, setMembers] = useState<UserSummary[]>([])
  const [allyoTeam, setAllyoTeam] = useState<UserSummary[]>([])
  const [brands, setBrands] = useState<ManagedBrand[]>([])
  const [account, setAccount] = useState<AccountOverview | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const notify = useCallback((message: string) => {
    const next = { message, id: Date.now() }
    setToast(next)
    window.setTimeout(() => setToast((current) => current?.id === next.id ? null : current), 3200)
  }, [])

  const logout = useCallback(() => {
    clearAuthToken()
    setCurrentUser(null)
    if (onLogout) {
      onLogout()
    } else {
      window.location.reload()
    }
  }, [onLogout])

  const refreshUser = useCallback(async () => {
    try {
      const data = await api.getMe()
      if (data?.user) {
        setCurrentUser(data.user)
      }
      if (data?.workspace) {
        setWorkspace(data.workspace)
      }
      const memberList = await api.getMembers()
      if (memberList) {
        setMembers(memberList)
      }
    } catch {
      logout()
    }
  }, [logout])

  const refreshProjects = useCallback(async () => {
    try {
      const serverProjects = await api.getProjects()
      setProjects(serverProjects || [])
    } catch {
      // Offline
    }
  }, [])

  const refreshAccount = useCallback(async () => {
    try {
      const data = await api.getAccount()
      setAccount(data)
      setBrands(data.brands)
      setMembers(data.members)
      setAllyoTeam(data.allyoTeam || [])
      setWorkspace((current) => current ? {
        ...current,
        plan: data.workspace.plan,
        credits: data.workspace.creditsAvailable,
      } : current)
    } catch (error) {
      console.warn('Não foi possível carregar os dados da conta:', error)
    }
  }, [])

  // Carrega projetos e usuário reais do backend
  useEffect(() => {
    let isMounted = true

    Promise.allSettled([
      api.getProjects(),
      api.getMe(),
      api.getMembers(),
      api.getAccount(),
    ]).then(([projectsResult, meResult, membersResult, accountResult]) => {
      if (!isMounted) return

      if (projectsResult.status === 'fulfilled' && projectsResult.value) {
        setProjects(projectsResult.value)
      }

      if (meResult.status === 'fulfilled' && meResult.value) {
        if (meResult.value.user) setCurrentUser(meResult.value.user)
        if (meResult.value.workspace) setWorkspace(meResult.value.workspace)
      } else if (meResult.status === 'rejected') {
        console.warn('Sessão expirada ou não encontrada no servidor:', meResult.reason)
        logout()
      }

      if (membersResult.status === 'fulfilled' && membersResult.value) {
        setMembers(membersResult.value)
      }

      if (accountResult.status === 'fulfilled' && accountResult.value) {
        setAccount(accountResult.value)
        setBrands(accountResult.value.brands)
        setMembers(accountResult.value.members)
        setAllyoTeam(accountResult.value.allyoTeam || [])
      }

      setIsLoading(false)
    })
      .catch(() => {
        setIsLoading(false)
      })

    // Conecta WebSocket para atualizações em tempo real do ManySpace
    socket.connect()

    const handleStatusUpdate = (event: SocketEventPayload) => {
      if (event.projectId && event.data) {
        const updateData = event.data as Partial<Project>
        setProjects((current) =>
          current.map((p) =>
            p.id === event.projectId ? { ...p, ...updateData } : p
          )
        )
        notify('Status do projeto atualizado pelo time operacional')
      }
    }

    const handleTeamAssigned = (event: SocketEventPayload) => {
      if (event.projectId && Array.isArray(event.data?.team)) {
        const team = event.data.team as string[]
        setProjects((current) =>
          current.map((p) =>
            p.id === event.projectId ? { ...p, team } : p
          )
        )
      }
    }

    const handleTaskUpsert = (event: SocketEventPayload) => {
      const task = event.data?.task as ProjectTask | undefined
      if (!event.projectId || !task?.id) return
      setProjects((current) => current.map((project) => {
        if (project.id !== event.projectId || !project.tasksList) return project
        const taskExists = project.tasksList.some((item) => item.id === task.id)
        return {
          ...project,
          tasksList: taskExists
            ? project.tasksList.map((item) => item.id === task.id ? { ...item, ...task } : item)
            : [...project.tasksList, task],
        }
      }))
    }

    const handleProjectDeleted = (event: SocketEventPayload) => {
      if (event.projectId) {
        setProjects((current) => current.filter((project) => project.id !== event.projectId))
        notify('Projeto excluído pelo time operacional')
      }
    }

    const handleCreditsUpdated = (payload: SocketEventPayload) => {
      const data = payload.data as { creditsAvailable?: number; creditsUsed?: number; transaction?: any } | undefined
      if (data?.creditsAvailable !== undefined) {
        setWorkspace((current) => current ? { ...current, credits: data.creditsAvailable } : current)
        setAccount((current) => current ? {
          ...current,
          workspace: {
            ...current.workspace,
            creditsAvailable: data.creditsAvailable!,
            creditsUsed: data.creditsUsed ?? current.workspace.creditsUsed,
          },
          creditTransactions: data.transaction
            ? [data.transaction, ...(current.creditTransactions || [])]
            : current.creditTransactions,
        } : current)
      } else {
        void refreshAccount()
      }
    }

    const handleAllyoTeamUpdated = (payload: SocketEventPayload) => {
      if (!Array.isArray(payload.data?.allyoTeam)) return
      const nextTeam = payload.data.allyoTeam as UserSummary[]
      setAllyoTeam(nextTeam)
      setAccount((current) => current ? { ...current, allyoTeam: nextTeam } : current)
    }

    socket.on('STATUS_UPDATED', handleStatusUpdate)
    socket.on('TEAM_ASSIGNED', handleTeamAssigned)
    socket.on('TASK_CREATED', handleTaskUpsert)
    socket.on('TASK_UPDATED', handleTaskUpsert)
    socket.on('PROJECT_DELETED', handleProjectDeleted)
    socket.on('CREDITS_UPDATED', handleCreditsUpdated)
    socket.on('ALLYO_TEAM_UPDATED', handleAllyoTeamUpdated)

    return () => {
      isMounted = false
      socket.off('STATUS_UPDATED', handleStatusUpdate)
      socket.off('TEAM_ASSIGNED', handleTeamAssigned)
      socket.off('TASK_CREATED', handleTaskUpsert)
      socket.off('TASK_UPDATED', handleTaskUpsert)
      socket.off('PROJECT_DELETED', handleProjectDeleted)
      socket.off('CREDITS_UPDATED', handleCreditsUpdated)
      socket.off('ALLYO_TEAM_UPDATED', handleAllyoTeamUpdated)
    }
  }, [notify, logout, refreshAccount])

  const addProject = useCallback(async (projectData: Partial<Project> & ProjectBriefingInput) => {
    try {
      const created = await api.createProject(projectData)
      setProjects((current) => current.some((project) => project.id === created.id)
        ? current.map((project) => project.id === created.id ? created : project)
        : [created, ...current])
      void refreshAccount()
      notify(projectData.existingProjectId ? 'Tarefa adicionada ao projeto!' : 'Projeto criado com sucesso!')
      return created
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Não foi possível criar o projeto')
      throw error
    }
  }, [notify, refreshAccount])

  const updateProfile = useCallback(async (data: ProfileUpdate) => {
    try {
      const res = await api.updateMe(data)
      if (res.user) {
        setCurrentUser(res.user)
        notify('Perfil atualizado com sucesso no backend!')
      }
    } catch (error) {
      notify('Erro ao atualizar perfil')
      throw error
    }
  }, [notify])

  const addBrand = useCallback(async (data: Pick<ManagedBrand, 'name' | 'description' | 'color'>) => {
    try {
      const brand = await api.createBrand(data)
      setBrands((current) => [...current, brand])
      setAccount((current) => current ? { ...current, brands: [...current.brands, brand] } : current)
      notify(`${data.name} adicionada às marcas gerenciadas`)
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Erro ao criar marca')
      throw error
    }
  }, [notify])

  const updateBrand = useCallback(async (id: string, data: Pick<ManagedBrand, 'name' | 'description' | 'color'>) => {
    const brand = await api.updateBrand(id, data)
    setBrands((current) => current.map((item) => item.id === id ? brand : item))
    setAccount((current) => current ? { ...current, brands: current.brands.map((item) => item.id === id ? brand : item) } : current)
    notify('Brand Kit atualizado')
  }, [notify])

  const archiveBrand = useCallback(async (id: string) => {
    await api.archiveBrand(id)
    setBrands((current) => current.filter((item) => item.id !== id))
    setAccount((current) => current ? { ...current, brands: current.brands.filter((item) => item.id !== id) } : current)
    notify('Brand Kit arquivado')
  }, [notify])

  const addMember = useCallback(async (data: { name: string; email: string; jobTitle?: string }) => {
    try {
      const newMember = await api.addMember(data)
      setMembers((current) => [...current, newMember])
      setAccount((current) => current ? { ...current, members: [...current.members, newMember] } : current)
      notify(`Membro ${newMember.name} adicionado com sucesso!`)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao adicionar membro'
      notify(msg)
      throw err
    }
  }, [notify])

  const createTask = useCallback(async (projectId: string, title: string, team = 'Design team') => {
    try {
      const task = await api.createTask(projectId, { title, team })
      setProjects((current) =>
        current.map((p) => {
          if (p.id !== projectId) return p
          const existingTasks = (p as ProjectWithTasks).tasksList || []
          return {
            ...p,
            tasks: (p.tasks || 0) + 1,
            tasksList: [...existingTasks, task],
          }
        })
      )
      void refreshAccount()
      notify('Tarefa criada com sucesso!')
      return task
    } catch (error) {
      notify('Erro ao criar tarefa')
      throw error
    }
  }, [notify, refreshAccount])

  const toggleTaskStatus = useCallback(async (projectId: string, taskId: string, currentStatus: string) => {
    const nextStatus: ProjectTask['status'] = currentStatus === 'A iniciar'
      ? 'Em andamento'
      : currentStatus === 'Concluído' ? 'Em andamento' : 'Concluído'
    try {
      const updatedTask = await api.updateTask(projectId, taskId, { status: nextStatus })
      setProjects((current) =>
        current.map((p) => {
          if (p.id !== projectId) return p
          const existingTasks = (p as ProjectWithTasks).tasksList || []
          const nextTasks = existingTasks.map((t) => t.id === taskId ? { ...t, status: nextStatus } : t)
          const completedTasks = nextTasks.filter((task) => task.status === 'Concluído').length
          return {
            ...p,
            status: nextTasks.length > 0 && completedTasks === nextTasks.length ? 'Concluído' : nextTasks.some((task) => task.status === 'Em revisão') ? 'Em revisão' : 'Em andamento',
            progress: nextTasks.length > 0 ? Math.max(8, Math.round((completedTasks / nextTasks.length) * 100)) : 8,
            tasksList: nextTasks,
          }
        })
      )
      notify(`Tarefa marcada como ${nextStatus}`)
      return updatedTask
    } catch (error) {
      notify('Erro ao atualizar status da tarefa')
      throw error
    }
  }, [notify])

  const toggleProjectFavorite = useCallback(async (projectId: string) => {
    try {
      const updated = await api.toggleFavorite(projectId)
      setProjects((current) => current.map((project) => project.id === projectId ? { ...project, favorite: updated.favorite } : project))
      notify(updated.favorite ? 'Projeto adicionado aos favoritos' : 'Projeto removido dos favoritos')
      return updated.favorite
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Não foi possível atualizar o favorito')
      throw error
    }
  }, [notify])

  const setProjectGroup = useCallback(async (projectId: string, groupName: string | null) => {
    try {
      const updated = await api.updateProjectGroup(projectId, groupName)
      setProjects((current) => current.map((project) => project.id === projectId ? { ...project, groupName: updated.groupName } : project))
      notify(updated.groupName ? `Projeto adicionado ao grupo "${updated.groupName}"` : 'Projeto removido do grupo')
      return updated.groupName
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Não foi possível atualizar o grupo do projeto')
      throw error
    }
  }, [notify])


  const value = useMemo(() => ({
    projects,
    addProject,
    toast,
    notify,
    currentUser,
    workspace,
    members,
    allyoTeam,
    brands,
    account,
    isLoading,
    refreshUser,
    refreshProjects,
    refreshAccount,
    updateProfile,
    addMember,
    addBrand,
    updateBrand,
    archiveBrand,
    createTask,
    toggleTaskStatus,
    toggleProjectFavorite,
    setProjectGroup,
    logout,
  }), [
    projects,
    addProject,
    toast,
    notify,
    currentUser,
    workspace,
    members,
    allyoTeam,
    brands,
    account,
    isLoading,
    refreshUser,
    refreshProjects,
    refreshAccount,
    updateProfile,
    addMember,
    addBrand,
    updateBrand,
    archiveBrand,
    createTask,
    toggleTaskStatus,
    toggleProjectFavorite,
    setProjectGroup,
    logout,
  ])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

// This hook intentionally lives beside its provider to keep the demo state self-contained.
// eslint-disable-next-line react-refresh/only-export-components
export function useApp() {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp must be used inside AppProvider')
  return context
}

export function GlobalToast() {
  const { toast } = useApp()
  if (!toast) return null
  return (
    <div className="toast" role="status">
      <span>✓</span>
      {toast.message}
    </div>
  )
}

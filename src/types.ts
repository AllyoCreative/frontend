export type ProjectStatus = 'Em andamento' | 'Em revisão' | 'Concluído' | 'Rascunho'

export interface TaskBriefing {
  inheritedFromProject: boolean
  catalogCode?: string | null
  overview?: string | null
  objective?: string | null
  audience?: string | null
  tone?: string | null
  deliverables: string[]
  formats: string[]
  creativeDirection: string[]
  projectDeliverables?: string[]
  deliverySchema?: {
    version: number
    taskType: string
    structure: string
    itemLabel: string
    items: Array<{
      id: string
      position: number
      label: string
      title: string
      copy: string
      instructions: string
      cta: string
    }>
  }
}

export interface ProjectTask {
  id: string
  publicId: string
  projectId: string
  title: string
  team: string
  assignee?: string | null
  assigneeName?: string | null
  assigneeRole?: string | null
  members?: Array<{
    userId: string
    name: string
    jobTitle?: string | null
    avatarUrl?: string | null
    avatarInitials?: string
    avatarColor?: string
    role: 'RESPONSIBLE' | 'OBSERVER'
    assignedAt: string
  }>
  status: 'A iniciar' | 'Bloqueada' | 'Concluído' | 'Em andamento' | 'Em revisão' | 'Alteração' | 'Inativa'
  delivery?: 'Aprovado' | 'Aguardando aprovação' | 'Em alteração'
  deadlineAt?: string | null
  deadlineDays?: number
  orderIndex?: number
  dependencyBlocked?: boolean
  dependsOn?: string[]
  requiresClientApproval?: boolean
  credits?: number
  briefing: TaskBriefing
  createdAt?: string
  updatedAt?: string
}

export interface Project {
  id: string
  name: string
  service: string
  status: ProjectStatus
  deadline: string
  progress: number
  tasks: number
  unread: number
  accent: string
  team: string[]
  description: string
  favorite?: boolean
  groupName?: string | null
  requestedBy?: string | null
  tasksList?: ProjectTask[]
  createdAt?: string
  updatedAt?: string
}

export interface Service {
  id: string
  name: string
  category: 'Criação e Design' | 'Produção' | 'Estratégia'
  description: string
  fast?: boolean
  ai?: boolean
  accent: string
}

export interface Activity {
  id: number
  person: string
  initials: string
  action: string
  target: string
  time: string
  color: string
}

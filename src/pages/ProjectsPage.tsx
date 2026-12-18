import { useMemo, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowUpDown,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  CircleDashed,
  Contrast,
  Folder,
  List,
  ListFilter,
} from 'lucide-react'
import { useApp } from '../AppContext'
import { SsIcon } from '../components/SupersideIcons'
import type { Project, ProjectStatus } from '../types'

function ProjectStatusGlyph({ status }: { status: ProjectStatus | string }) {
  if (status === 'Concluído') return <CheckCircle2 size={14} strokeWidth={1.8} style={{ color: '#166534' }} />
  if (status === 'Rascunho') return <CircleDashed size={14} strokeWidth={1.8} style={{ color: '#6b706d' }} />
  if (status === 'Em revisão') return <Circle size={14} strokeWidth={1.8} style={{ color: '#4b504d' }} />
  return <Contrast size={14} strokeWidth={1.8} style={{ color: '#2b302d' }} />
}

type ProjectsView = 'list' | 'calendar'
type ProjectCollapseOverrides = Record<string, boolean>

function readProjectCollapseOverrides(storageKey: string | null): ProjectCollapseOverrides {
  if (!storageKey) return {}
  try {
    const stored = window.localStorage.getItem(storageKey)
    if (!stored) return {}
    const parsed = JSON.parse(stored)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

const monthNumbers: Record<string, number> = {
  jan: 0, fev: 1, mar: 2, abr: 3, mai: 4, jun: 5,
  jul: 6, ago: 7, set: 8, out: 9, nov: 10, dez: 11,
}
const weekDayNames = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function dateKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

function parseDate(value: string | null | undefined, today = new Date()): Date | null {
  if (!value || value === 'A definir') return null
  if (value.toLocaleLowerCase('pt-BR') === 'hoje') return startOfDay(today)
  const dateOnly = value.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (dateOnly) return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
  const parsed = new Date(value)
  if (!Number.isNaN(parsed.getTime())) return parsed
  const match = value.trim().toLocaleLowerCase('pt-BR').match(/^(\d{1,2})\s+([a-zç]{3})$/)
  if (!match) return null
  const month = monthNumbers[match[2]]
  if (month === undefined) return null
  return new Date(today.getFullYear(), month, Number(match[1]))
}

function formatDeadline(value: string | null | undefined, today = new Date()) {
  const date = parseDate(value, today)
  if (!date) return 'Sem prazo definido'
  const sameDay = dateKey(date) === dateKey(today)
  const dateLabel = sameDay ? 'Hoje' : new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' }).format(date).replace('.', '')
  const hasTime = Boolean(value?.includes('T'))
  return hasTime ? `${dateLabel}, ${new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(date)}` : dateLabel
}

function effectiveStatus(project: Project): ProjectStatus {
  const tasks = project.tasksList || []
  if (tasks.length > 0 && tasks.every((task) => task.status === 'Concluído')) return 'Concluído'
  if (project.status === 'Concluído' && tasks.length > 0) return tasks.some((task) => task.status === 'Em revisão') ? 'Em revisão' : 'Em andamento'
  return project.status
}

function monthCalendarDays(cursor: Date) {
  const firstDay = new Date(cursor.getFullYear(), cursor.getMonth(), 1)
  const mondayOffset = (firstDay.getDay() + 6) % 7
  const gridStart = new Date(firstDay)
  gridStart.setDate(firstDay.getDate() - mondayOffset)
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart)
    date.setDate(gridStart.getDate() + index)
    return date
  })
}

function ProjectsCalendar({ projects, cursor, showWeekends, onCursorChange, onShowWeekendsChange }: {
  projects: Project[]
  cursor: Date
  showWeekends: boolean
  onCursorChange: (date: Date) => void
  onShowWeekendsChange: (show: boolean) => void
}) {
  const navigate = useNavigate()
  const today = useMemo(() => startOfDay(new Date()), [])
  const days = useMemo(() => monthCalendarDays(cursor), [cursor])
  const visibleDays = showWeekends ? days : days.filter((date) => date.getDay() !== 0 && date.getDay() !== 6)
  const visibleWeekDays = showWeekends ? weekDayNames : weekDayNames.slice(0, 5)
  const taskEntries = useMemo(() => projects.flatMap((project) => (project.tasksList || [])
    .filter((task) => task.status !== 'Inativa')
    .map((task) => ({
      project,
      task,
      start: parseDate(task.createdAt || project.createdAt, today),
      end: parseDate(task.deadlineAt || project.deadline, today),
    }))), [projects, today])
  const scheduledTasks = taskEntries.filter((entry): entry is typeof entry & { start: Date; end: Date } => Boolean(entry.start && entry.end))
  const unscheduledTasks = taskEntries.filter((entry) => !entry.start || !entry.end)
  const rawMonthLabel = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(cursor)
  const monthLabel = rawMonthLabel.charAt(0).toUpperCase() + rawMonthLabel.slice(1)

  const changeMonth = (amount: number) => {
    onCursorChange(new Date(cursor.getFullYear(), cursor.getMonth() + amount, 1))
  }

  return (
    <section className="projects-calendar" aria-label={`Calendário de projetos de ${monthLabel}`}>
      <header className="projects-calendar__header">
        <div className="projects-calendar__navigation">
          <h2>{monthLabel}</h2>
          <button type="button" onClick={() => changeMonth(-1)} aria-label="Mês anterior"><ChevronLeft size={21} /></button>
          <button type="button" onClick={() => changeMonth(1)} aria-label="Próximo mês"><ChevronRight size={21} /></button>
          <button type="button" className="projects-calendar__today" onClick={() => onCursorChange(new Date(today.getFullYear(), today.getMonth(), 1))}>Hoje</button>
        </div>
        <label className="projects-calendar__weekends">
          <input type="checkbox" checked={showWeekends} onChange={(event) => onShowWeekendsChange(event.target.checked)} />
          <i aria-hidden="true" />
          <span>Finais de semana</span>
        </label>
      </header>

      <div className={`projects-calendar__grid${showWeekends ? ' has-weekends' : ''}`} role="grid" aria-label={monthLabel}>
        {visibleWeekDays.map((day) => <div className="projects-calendar__weekday" role="columnheader" key={day}>{day}</div>)}
        {visibleDays.map((date, dayIndex) => {
          const day = startOfDay(date)
          const columnCount = showWeekends ? 7 : 5
          const weekStart = Math.floor(dayIndex / columnCount) * columnCount
          const weekDays = visibleDays.slice(weekStart, weekStart + columnCount)
          const weekStartDate = startOfDay(weekDays[0])
          const weekEndDate = startOfDay(weekDays[weekDays.length - 1])
          const weekRanges = scheduledTasks.filter((entry) => startOfDay(entry.end) >= weekStartDate && startOfDay(entry.start) <= weekEndDate)
          const isToday = dateKey(date) === dateKey(today)
          const isOutsideMonth = date.getMonth() !== cursor.getMonth()
          return (
            <div className={`projects-calendar__day${isOutsideMonth ? ' is-outside' : ''}${isToday ? ' is-today' : ''}`} role="gridcell" aria-label={new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' }).format(date)} key={dateKey(date)}>
              <time dateTime={`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`}>{date.getDate()}</time>
              <div className="projects-calendar__events">
                {weekRanges.map(({ project, task, start, end }) => {
                  const activeOnDay = day >= startOfDay(start) && day <= startOfDay(end)
                  if (!activeOnDay) return <span className="projects-calendar__event-placeholder" aria-hidden="true" key={task.id} />
                  const startsHere = dateKey(start) === dateKey(day)
                  const endsHere = dateKey(end) === dateKey(day)
                  const visualStart = startsHere || dayIndex % columnCount === 0
                  const visualEnd = endsHere || dayIndex % columnCount === columnCount - 1
                  const beginsVisibleRange = visualStart
                  const deadlineTime = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(end)
                  return (
                    <button
                      type="button"
                      className={`projects-calendar__event projects-calendar__event--range${visualStart ? ' is-range-start' : ''}${visualEnd ? ' is-range-end' : ''}${visualStart && visualEnd ? ' is-range-single' : ''}${task.status === 'Concluído' ? ' is-concluido' : ''}`}
                      style={{ '--project-accent': project.accent } as CSSProperties}
                      onClick={() => navigate(`/projetos/${project.id}/visao-geral?task=${encodeURIComponent(task.id)}`)}
                      title={`${task.title} · ${project.name} · prazo ${new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(end)}`}
                      aria-label={`${task.title} · ${new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' }).format(day)}`}
                      key={task.id}
                    >
                      <span>{beginsVisibleRange ? task.title : ''}</span>
                      {endsHere && <time>{deadlineTime}</time>}
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      {unscheduledTasks.length > 0 && (
        <div className="projects-calendar__unscheduled">
          <div><strong>Tarefas sem data</strong><span>Sem criação ou deadline definido</span></div>
          <div>
            {unscheduledTasks.map(({ project, task }) => (
              <button type="button" onClick={() => navigate(`/projetos/${project.id}/visao-geral?task=${encodeURIComponent(task.id)}`)} key={task.id}>
                <i style={{ background: project.accent }} /><span>{task.title}</span><small>{project.name}</small>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

function ProjectTableRow({ project }: {
  project: Project
  collapsed?: boolean
  onToggleCollapsed?: () => void
}) {
  const navigate = useNavigate()
  const status = effectiveStatus(project)
  const teamNames = project.team?.length ? project.team.slice(0, 4) : ['AL']
  const needsHighlight = project.unread > 0 || status === 'Em revisão'
  const designsCount = project.tasksList?.length || 0
  const isOverdue = (() => {
    if (status === 'Concluído' || !project.deadline) return false
    const parsed = new Date(project.deadline)
    if (Number.isNaN(parsed.getTime())) return false
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    return parsed.getTime() < today.getTime()
  })()

  return (
    <div
      className="project-row ss-proj-list-row"
      role="button"
      tabIndex={0}
      onClick={() => navigate(`/projetos/${project.id}`)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          navigate(`/projetos/${project.id}`)
        }
      }}
    >
      <div className="project-name">
        <span className={`folder-tint${needsHighlight ? ' is-warm' : ''}`}>
          <Folder size={15} strokeWidth={1.7} />
        </span>
        <span className="ss-proj-list-title">
          <strong>{project.name}</strong>
          <small>{project.service}</small>
        </span>
      </div>

      <span className="ss-proj-list-status">
        <ProjectStatusGlyph status={status} />
        <span>{status}</span>
      </span>

      <span className="ss-proj-list-updates">
        <small>{project.unread > 0 ? 'Hoje' : 'Ontem'}</small>
        {project.unread > 0 && (
          <span className="ss-proj-new-badge">{project.unread} nova{project.unread > 1 ? 's' : ''}</span>
        )}
      </span>

      <span className="ss-proj-avatars">
        {teamNames.map((person, idx) => (
          <span
            key={`${person}-${idx}`}
            className="ss-proj-avatar-dot"
            title={person}
            style={{ background: ['#e7ece6', '#d9defb', '#f7d5e8', '#f8e5bd'][idx % 4] }}
          >
            {person.slice(0, 2).toUpperCase()}
          </span>
        ))}
      </span>

      <span className={`ss-proj-list-date${isOverdue ? ' is-overdue' : ''}`}>
        <Calendar size={14} strokeWidth={1.7} />
        <span>{formatDeadline(project.deadline)}</span>
      </span>

      <span className="ss-proj-list-designs">
        {designsCount > 0 && (
          <>
            <span className="ss-proj-design-minis" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <small>{designsCount} design{designsCount > 1 ? 's' : ''}</small>
          </>
        )}
      </span>
    </div>
  )
}

export function ProjectsPage() {
  const navigate = useNavigate()
  const { projects, currentUser, workspace } = useApp()
  const [view, setView] = useState<ProjectsView>('list')
  const [calendarCursor, setCalendarCursor] = useState(() => {
    const today = new Date()
    return new Date(today.getFullYear(), today.getMonth(), 1)
  })
  const [showWeekends, setShowWeekends] = useState(false)
  const [query, setQuery] = useState('')
  const [attentionOnly, setAttentionOnly] = useState(false)
  const [statusFilter, setStatusFilter] = useState('')
  const [teamFilter, setTeamFilter] = useState('')
  const [sortBy, setSortBy] = useState<'status' | 'name' | 'deadline'>('status')
  const [groupByStatus, setGroupByStatus] = useState(true)
  const collapseStorageKey = workspace?.id && currentUser?.id ? `allyo-space:collapsed-projects:${workspace.id}:${currentUser.id}` : null
  const [projectCollapseOverrides, setProjectCollapseOverrides] = useState<ProjectCollapseOverrides>(
    () => readProjectCollapseOverrides(collapseStorageKey)
  )

  const displayProjects = useMemo(() => projects.map((project) => ({ ...project, status: effectiveStatus(project) })), [projects])

  const teamOptions = useMemo(() => {
    const names = new Set(displayProjects.flatMap((project) => project.tasksList?.map((task) => task.team).filter(Boolean) || []))
    return Array.from(names).sort() as string[]
  }, [displayProjects])

  const visible = useMemo(() => {
    const filtered = displayProjects.filter((project) => {
      const matchesQuery = `${project.name} ${project.service}`.toLowerCase().includes(query.toLowerCase())
      const matchesAttention = !attentionOnly || project.status === 'Em revisão'
      const matchesStatus = !statusFilter || project.status === statusFilter
      const taskTeams = project.tasksList?.map((task) => task.team) || []
      const matchesTeam = !teamFilter || taskTeams.includes(teamFilter)
      return matchesQuery && matchesAttention && matchesStatus && matchesTeam
    })
    return [...filtered].sort((left, right) => {
      if (sortBy === 'name') return left.name.localeCompare(right.name, 'pt-BR')
      if (sortBy === 'deadline') {
        const today = startOfDay(new Date())
        const leftDate = parseDate(left.deadline, today)?.getTime() ?? Number.MAX_SAFE_INTEGER
        const rightDate = parseDate(right.deadline, today)?.getTime() ?? Number.MAX_SAFE_INTEGER
        return leftDate - rightDate
      }
      return left.status.localeCompare(right.status, 'pt-BR') || left.name.localeCompare(right.name, 'pt-BR')
    })
  }, [attentionOnly, displayProjects, query, sortBy, statusFilter, teamFilter])

  const statusGroups = useMemo(() => {
    const preferredOrder: ProjectStatus[] = ['Em revisão', 'Em andamento', 'Rascunho', 'Concluído']
    const grouped = new Map<string, Project[]>()
    visible.forEach((project) => grouped.set(project.status, [...(grouped.get(project.status) || []), project]))
    return Array.from(grouped.entries()).sort(([left], [right]) => {
      const leftIndex = preferredOrder.indexOf(left as ProjectStatus)
      const rightIndex = preferredOrder.indexOf(right as ProjectStatus)
      return (leftIndex < 0 ? 99 : leftIndex) - (rightIndex < 0 ? 99 : rightIndex)
    })
  }, [visible])

  const isProjectCollapsed = (project: Project) => Object.prototype.hasOwnProperty.call(projectCollapseOverrides, project.id)
    ? projectCollapseOverrides[project.id]
    : effectiveStatus(project) === 'Concluído'

  const toggleProject = (project: Project) => setProjectCollapseOverrides((current) => {
    const currentlyCollapsed = Object.prototype.hasOwnProperty.call(current, project.id)
      ? current[project.id]
      : effectiveStatus(project) === 'Concluído'
    const next = { ...current, [project.id]: !currentlyCollapsed }
    if (collapseStorageKey) {
      try {
        window.localStorage.setItem(collapseStorageKey, JSON.stringify(next))
      } catch {
        // Ignore storage errors
      }
    }
    return next
  })

  return (
    <section className="page-body">
      <header className="page-heading">
        <h1>Projetos</h1>
        <div className="ui-tools">
          <label className="ui-search" aria-label="Buscar projetos">
            <SsIcon id="search" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar projetos" />
          </label>
          <button type="button" className="ui-button primary" onClick={() => navigate('/briefing-ia')}>
            <SsIcon id="add" /> Criar projeto
          </button>
        </div>
      </header>

      <div className="ui-bar">
        <div className="ui-tabs" role="group" aria-label="Filtros rápidos">
          <button
            type="button"
            className="ui-tab"
            aria-pressed={!attentionOnly && !statusFilter}
            onClick={() => {
              setAttentionOnly(false)
              setStatusFilter('')
            }}
          >
            Todos os projetos
          </button>
          <button
            type="button"
            className="ui-tab"
            aria-pressed={attentionOnly}
            onClick={() => {
              setAttentionOnly((curr) => !curr)
              setStatusFilter('')
            }}
          >
            Precisa da sua atenção
          </button>
          <button
            type="button"
            className="ui-tab"
            aria-pressed={statusFilter === 'Rascunho'}
            onClick={() => {
              setAttentionOnly(false)
              setStatusFilter(statusFilter === 'Rascunho' ? '' : 'Rascunho')
            }}
          >
            Briefing
          </button>
          <button
            type="button"
            className="ui-tab"
            aria-pressed={statusFilter === 'Concluído'}
            onClick={() => {
              setAttentionOnly(false)
              setStatusFilter(statusFilter === 'Concluído' ? '' : 'Concluído')
            }}
          >
            Concluídos
          </button>
        </div>

        <div className="ui-tools">
          <details className="ui-dropdown">
            <summary className="ui-button">
              <ListFilter size={14} strokeWidth={1.8} /> Filtros
            </summary>
            <div className="ui-menu">
              <button
                type="button"
                aria-pressed={groupByStatus}
                onClick={(e) => {
                  setGroupByStatus((g) => !g)
                  e.currentTarget.closest('details')?.removeAttribute('open')
                }}
              >
                <span>Agrupar por status</span>
                <span aria-hidden="true">{groupByStatus ? '✓' : ''}</span>
              </button>
              {teamOptions.length > 0 && (
                <>
                  <button
                    type="button"
                    aria-pressed={!teamFilter}
                    onClick={(e) => {
                      setTeamFilter('')
                      e.currentTarget.closest('details')?.removeAttribute('open')
                    }}
                  >
                    <span>Todos os times</span>
                    <span aria-hidden="true">{!teamFilter ? '✓' : ''}</span>
                  </button>
                  {teamOptions.map((t) => (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={teamFilter === t}
                      onClick={(e) => {
                        setTeamFilter(t)
                        e.currentTarget.closest('details')?.removeAttribute('open')
                      }}
                    >
                      <span>{t}</span>
                      <span aria-hidden="true">{teamFilter === t ? '✓' : ''}</span>
                    </button>
                  ))}
                </>
              )}
            </div>
          </details>

          <details className="ui-dropdown">
            <summary className="ui-icon" aria-label="Ordenar projetos" title="Ordenar">
              <ArrowUpDown size={15} strokeWidth={1.8} />
            </summary>
            <div className="ui-menu">
              {([
                ['status', 'Por status'],
                ['name', 'Por nome'],
                ['deadline', 'Por prazo'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={sortBy === key}
                  onClick={(e) => {
                    setSortBy(key)
                    e.currentTarget.closest('details')?.removeAttribute('open')
                  }}
                >
                  <span>{label}</span>
                  <span aria-hidden="true">{sortBy === key ? '✓' : ''}</span>
                </button>
              ))}
            </div>
          </details>

          <button
            type="button"
            className="ui-icon"
            aria-label={view === 'list' ? 'Alternar para calendário' : 'Alternar para lista'}
            title={view === 'list' ? 'Calendário' : 'Lista'}
            onClick={() => setView((v) => (v === 'list' ? 'calendar' : 'list'))}
          >
            {view === 'list' ? <List size={15} strokeWidth={1.8} /> : <CalendarDays size={15} strokeWidth={1.8} />}
          </button>
        </div>
      </div>

      {view === 'calendar' ? (
        <ProjectsCalendar
          projects={visible}
          cursor={calendarCursor}
          showWeekends={showWeekends}
          onCursorChange={setCalendarCursor}
          onShowWeekendsChange={setShowWeekends}
        />
      ) : visible.length === 0 ? (
        <div className="ui-empty boxed">
          <div className="empty-icon"><SsIcon id="projects" /></div>
          <h2>Nenhum projeto encontrado</h2>
          <p>{projects.length === 0 ? 'Você ainda não possui projetos nesta conta.' : 'Tente alterar a busca ou remover os filtros.'}</p>
          <button type="button" className="ui-button primary" onClick={() => navigate('/briefing-ia')}>
            <SsIcon id="add" /> Criar primeiro projeto
          </button>
        </div>
      ) : (
        <div className="data-table">
          <div className="project-table-head">
            <span>Nome</span>
            <span>Status</span>
            <span>Atualizações</span>
            <span>Responsável</span>
            <span>Prazo</span>
            <span>Designs</span>
          </div>

          {groupByStatus ? (
            statusGroups.map(([status, groupedProjects]) => (
              <details key={status} className="project-group" open>
                <summary>
                  <ChevronDown size={14} strokeWidth={1.8} />
                  <ProjectStatusGlyph status={status} />
                  <span>{status}</span>
                  <small>{groupedProjects.length}</small>
                </summary>
                {groupedProjects.map((project) => (
                  <ProjectTableRow
                    key={project.id}
                    project={project}
                    collapsed={isProjectCollapsed(project)}
                    onToggleCollapsed={() => toggleProject(project)}
                  />
                ))}
              </details>
            ))
          ) : (
            visible.map((project) => (
              <ProjectTableRow
                key={project.id}
                project={project}
                collapsed={isProjectCollapsed(project)}
                onToggleCollapsed={() => toggleProject(project)}
              />
            ))
          )}
        </div>
      )}
    </section>
  )
}

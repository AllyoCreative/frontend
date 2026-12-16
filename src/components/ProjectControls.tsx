import { useEffect, useRef, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'

export function ProjectMenu({ label, trigger, children }: { label: string; trigger: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !ref.current?.contains(event.target)) ref.current?.removeAttribute('open')
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [open])

  return (
    <details ref={ref} className="project-action-menu" onToggle={(event) => setOpen(event.currentTarget.open)}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !event.currentTarget.open) return
        event.stopPropagation()
        event.currentTarget.removeAttribute('open')
        event.currentTarget.querySelector('summary')?.focus()
      }}
    >
      <summary className="ui-icon" aria-label={label} title={label}>{trigger}</summary>
      <div className="project-action-menu__items" onClick={(event) => {
        if (event.target instanceof Element && event.target.closest('a[href], button:not(:disabled)')) ref.current?.removeAttribute('open')
      }}>{children}</div>
    </details>
  )
}

export function ProjectDialog({ title, onClose, children, drawer = false }: {
  title: string
  onClose: () => void
  children: ReactNode
  drawer?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog ref={ref} className={`project-control-dialog${drawer ? ' project-control-dialog--drawer' : ''}`}
      aria-label={title}
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
    >
      <div className="project-control-dialog__body">
        <header><h2>{title}</h2><button type="button" className="ui-icon" onClick={onClose} aria-label="Fechar"><X size={18} /></button></header>
        {children}
      </div>
    </dialog>
  )
}

export function ProjectInvite({ members, projectName, projectUrl, onCopy, onClose }: {
  members: Array<{ id: string; name: string; email: string }>
  projectName: string
  projectUrl: string
  onCopy: () => void
  onClose: () => void
}) {
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const query = search.trim().toLocaleLowerCase('pt-BR')
  const visible = members.filter((member) => member.email && `${member.name} ${member.email}`.toLocaleLowerCase('pt-BR').includes(query))
  const recipients = members.filter((member) => selected.includes(member.id)).map((member) => encodeURIComponent(member.email))
  const emailDraft = `mailto:?bcc=${recipients.join(',')}&subject=${encodeURIComponent(projectName)}&body=${encodeURIComponent(`Acesse o projeto ${projectName} no Allyo Space:\n${projectUrl}`)}`

  return (
    <ProjectDialog title="Convidar colaboradores" onClose={onClose}>
      <div className="project-dialog-form">
        <p>Compartilhe o link com pessoas que já têm acesso a este workspace.</p>
        <label>Buscar colaboradores<input autoFocus type="search" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        <div className="project-invite-members">
          {visible.map((member) => (
            <label key={member.id}>
              <input type="checkbox" checked={selected.includes(member.id)} onChange={(event) => {
                setSelected(event.target.checked ? [...selected, member.id] : selected.filter((id) => id !== member.id))
              }} />
              <span><strong>{member.name}</strong><small>{member.email}</small></span>
            </label>
          ))}
          {visible.length === 0 && <p>Nenhum colaborador encontrado.</p>}
        </div>
        <footer>
          <button type="button" className="ui-button" onClick={onClose}>Agora não</button>
          <button type="button" className="ui-button" onClick={onCopy}>Copiar link</button>
          {recipients.length > 0 ? <a className="ui-button primary" href={emailDraft}>Abrir e-mail</a> : <button type="button" className="ui-button primary" disabled>Abrir e-mail</button>}
        </footer>
      </div>
    </ProjectDialog>
  )
}

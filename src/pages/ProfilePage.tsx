import { useMemo, useRef, useState } from 'react'
import { Camera, Check, KeyRound, LockKeyhole, Mail, MessageCircle, PanelLeft } from 'lucide-react'
import { useApp } from '../AppContext'
import { SsIcon } from '../components/SupersideIcons'
import { api, type UserSummary } from '../services/api'

type ProfileTab = 'dados' | 'preferencias'
type Channel = 'whatsapp' | 'email'
type PreferenceKey = 'taskCreated' | 'taskDisabled' | 'highUsage' | 'lowUsage' | 'cycleStart' | 'reviewReady' | 'reviewReminder' | 'autoApproved' | 'deliveryChanged'

const DEFAULT_PREFERENCES: Record<PreferenceKey, Record<Channel, boolean>> = {
  taskCreated: { whatsapp: true, email: true },
  taskDisabled: { whatsapp: true, email: true },
  highUsage: { whatsapp: true, email: false },
  lowUsage: { whatsapp: true, email: false },
  cycleStart: { whatsapp: true, email: false },
  reviewReady: { whatsapp: true, email: true },
  reviewReminder: { whatsapp: true, email: true },
  autoApproved: { whatsapp: true, email: true },
  deliveryChanged: { whatsapp: true, email: true },
}

const preferenceGroups: Array<{ title: string; description: string; items: Array<{ key: PreferenceKey; title: string; description: string; recommended?: boolean }> }> = [
  {
    title: 'Notificações gerais',
    description: 'Movimentações importantes das suas solicitações e tarefas.',
    items: [
      { key: 'taskCreated', title: 'Tarefa criada', description: 'Você foi adicionado como responsável em uma nova tarefa.', recommended: true },
      { key: 'taskDisabled', title: 'Tarefa inativada', description: 'Uma tarefa sob sua responsabilidade foi inativada.', recommended: true },
      { key: 'highUsage', title: 'Aviso de uso alto de franquia', description: 'Você está atingindo o limite da sua franquia.' },
      { key: 'lowUsage', title: 'Aviso de incentivo de uso', description: 'Você está usando menos créditos do que o esperado.' },
      { key: 'cycleStart', title: 'Aviso de virada de ciclo', description: 'Seu novo ciclo começou e os créditos já estão disponíveis.' },
    ],
  },
  {
    title: 'Notificações de aprovações',
    description: 'Atualizações de tarefas concluídas, pendentes e aprovações automáticas.',
    items: [
      { key: 'reviewReady', title: 'Tarefa entregue para sua avaliação', description: 'Uma entrega está disponível para a sua empresa.', recommended: true },
      { key: 'reviewReminder', title: 'Lembrete de aprovação pendente', description: 'Há uma tarefa aguardando seu retorno na plataforma.', recommended: true },
      { key: 'autoApproved', title: 'Tarefa aprovada automaticamente', description: 'Uma entrega foi aprovada após o prazo de resposta.' },
    ],
  },
  {
    title: 'Notificações de atualizações',
    description: 'Mudanças relevantes nas tarefas, como prazo ou andamento.',
    items: [
      { key: 'deliveryChanged', title: 'Alteração na data de entrega', description: 'A data de entrega de uma tarefa foi atualizada.' },
    ],
  },
]

function loadPreferences(serverPreferences?: UserSummary['notificationPreferences']): Record<PreferenceKey, Record<Channel, boolean>> {
  if (serverPreferences && Object.keys(serverPreferences).length > 0) {
    return { ...DEFAULT_PREFERENCES, ...serverPreferences } as Record<PreferenceKey, Record<Channel, boolean>>
  }
  try {
    const saved = window.localStorage.getItem('allyo-notification-preferences')
    return saved ? { ...DEFAULT_PREFERENCES, ...JSON.parse(saved) as Record<PreferenceKey, Record<Channel, boolean>> } : DEFAULT_PREFERENCES
  } catch {
    return DEFAULT_PREFERENCES
  }
}

export function ProfilePage() {
  const { currentUser, isLoading, logout } = useApp()

  if (isLoading) {
    return (
      <section className="page-body">
        <div className="page-card">Carregando perfil...</div>
      </section>
    )
  }

  if (!currentUser) {
    return (
      <section className="page-body">
        <div className="ui-empty boxed">
          <h2>Sessão expirada</h2>
          <p>Não foi possível carregar as informações do seu perfil. Entre novamente com seu e-mail.</p>
          <button type="button" className="ui-button primary" onClick={logout}>Entrar novamente</button>
        </div>
      </section>
    )
  }

  return <ProfileEditor key={currentUser.id} currentUser={currentUser} />
}

function ProfileEditor({ currentUser }: { currentUser: UserSummary }) {
  const { updateProfile, notify } = useApp()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [tab, setTab] = useState<ProfileTab>('dados')
  const [name, setName] = useState(currentUser?.name || '')
  const [phone, setPhone] = useState(currentUser?.phone || '')
  const [timezone, setTimezone] = useState(currentUser?.timezone || 'America/Sao_Paulo')
  const [language, setLanguage] = useState(currentUser?.language || 'pt')
  const [avatarUrl, setAvatarUrl] = useState(currentUser?.avatarUrl || '')
  const [pendingAvatar, setPendingAvatar] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [preferences, setPreferences] = useState(() => loadPreferences(currentUser.notificationPreferences))
  const fileInput = useRef<HTMLInputElement>(null)

  const initials = useMemo(() => name.split(/\s+/).filter(Boolean).map((part) => part[0]).join('').slice(0, 2).toUpperCase() || 'US', [name])

  const handleAvatar = (file?: File) => {
    if (!file) return
    if (!file.type.startsWith('image/') || file.size > 1_500_000) {
      notify('Escolha uma imagem de até 1,5 MB')
      return
    }
    if (avatarUrl.startsWith('blob:')) URL.revokeObjectURL(avatarUrl)
    setPendingAvatar(file)
    setAvatarUrl(URL.createObjectURL(file))
  }

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault()
    if (newPassword && newPassword.length < 8) {
      setPasswordError('Use pelo menos 8 caracteres.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('As senhas não coincidem.')
      return
    }
    setPasswordError('')
    setSaving(true)
    try {
      let avatarFileKey: string | undefined
      let uploadedAvatarUrl = avatarUrl
      if (pendingAvatar) {
        notify('Enviando avatar para o armazenamento seguro...')
        const uploaded = await api.uploadFile(pendingAvatar, 'avatars')
        avatarFileKey = uploaded.fileKey
        uploadedAvatarUrl = uploaded.readUrl
      }
      await updateProfile({
        name,
        phone,
        timezone,
        language,
        ...(avatarFileKey ? { avatarFileKey, avatarUrl: null } : {}),
        ...(newPassword ? { newPassword } : {}),
      })
      if (pendingAvatar) {
        if (avatarUrl.startsWith('blob:')) URL.revokeObjectURL(avatarUrl)
        setAvatarUrl(uploadedAvatarUrl)
        setPendingAvatar(null)
      }
      setNewPassword('')
      setConfirmPassword('')
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Não foi possível enviar o avatar')
    } finally {
      setSaving(false)
    }
  }

  const togglePreference = (key: PreferenceKey, channel: Channel) => {
    setPreferences((current) => ({
      ...current,
      [key]: { ...current[key], [channel]: !current[key][channel] },
    }))
  }

  const savePreferences = async () => {
    window.localStorage.setItem('allyo-notification-preferences', JSON.stringify(preferences))
    await updateProfile({ notificationPreferences: preferences })
  }

  return (
    <div className="page-split">
      <aside className={`section-sidebar${sidebarCollapsed ? ' collapsed' : ''}`} aria-label="Configurações">
        <header>
          <button
            type="button"
            className="ui-icon"
            aria-label={sidebarCollapsed ? 'Mostrar barra lateral' : 'Ocultar barra lateral'}
            onClick={() => setSidebarCollapsed((c) => !c)}
          >
            <PanelLeft size={16} strokeWidth={1.7} />
          </button>
          <h2>Configurações</h2>
        </header>
        <div className="sidebar-body">
          <button type="button" className={`side-link${tab === 'dados' ? ' is-active' : ''}`} onClick={() => setTab('dados')}>
            <SsIcon id="account" />
            <span>Configurações pessoais</span>
          </button>
          <button type="button" className={`side-link${tab === 'preferencias' ? ' is-active' : ''}`} onClick={() => setTab('preferencias')}>
            <SsIcon id="bell" />
            <span>Notificações</span>
          </button>
        </div>
      </aside>

      <section className="page-body">
        <header className="page-heading">
          <h1>Configurações pessoais</h1>
        </header>

        <div className="ui-bar">
          <div className="ui-tabs" role="tablist" aria-label="Seções do perfil">
            <button type="button" className="ui-tab" aria-pressed={tab === 'dados'} onClick={() => setTab('dados')}>
              <SsIcon id="account" /> Perfil e segurança
            </button>
            <button type="button" className="ui-tab" aria-pressed={tab === 'preferencias'} onClick={() => setTab('preferencias')}>
              <SsIcon id="bell" /> Notificações
            </button>
          </div>
        </div>

        {tab === 'dados' ? (
          <form className="settings-width ui-form" onSubmit={saveProfile}>
            <section className="page-card">
              <h2>Foto e dados pessoais</h2>
              <p>Estas informações identificam você no seu time.</p>

              <div className="profile-avatar-editor" style={{ margin: '14px 0 18px' }}>
                <button type="button" className="profile-avatar-large" onClick={() => fileInput.current?.click()} aria-label="Alterar foto de perfil">
                  {avatarUrl ? <img src={avatarUrl} alt="Foto de perfil" /> : <span>{initials}</span>}
                  <i><Camera size={15} /></i>
                </button>
                <div>
                  <strong>Avatar ou foto</strong>
                  <p>{pendingAvatar ? `${pendingAvatar.name} pronto para enviar.` : 'JPG, PNG ou WebP com até 1,5 MB.'}</p>
                  <button type="button" className="ui-button" onClick={() => fileInput.current?.click()}>Escolher imagem</button>
                </div>
                <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(event) => handleAvatar(event.target.files?.[0])} />
              </div>

              <div className="ui-form">
                <label>Nome completo<input value={name} onChange={(event) => setName(event.target.value)} required /></label>
                <label>E-mail<input value={currentUser?.email || ''} readOnly /></label>
                <label>Telefone<input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="(11) 99999-9999" /></label>
                <label>
                  Fuso horário
                  <select value={timezone} onChange={(event) => setTimezone(event.target.value)}>
                    <option value="America/Sao_Paulo">Brasília (GMT-3)</option>
                    <option value="America/Fortaleza">Fortaleza (GMT-3)</option>
                    <option value="America/Manaus">Manaus (GMT-4)</option>
                    <option value="Europe/Lisbon">Lisboa</option>
                  </select>
                </label>
                <label>
                  Idioma
                  <select value={language} onChange={(event) => setLanguage(event.target.value)}>
                    <option value="pt">Português (Brasil)</option>
                    <option value="en">English</option>
                    <option value="es">Español</option>
                  </select>
                </label>
              </div>
            </section>

            <section className="page-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2>Trocar senha</h2>
                <LockKeyhole size={18} />
              </div>
              <p>Crie uma senha segura com no mínimo 8 caracteres.</p>
              <div className="ui-form" style={{ marginTop: 12 }}>
                <label>
                  Nova senha
                  <div className="field-with-icon"><KeyRound size={15} /><input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} autoComplete="new-password" /></div>
                </label>
                <label>
                  Confirmar nova senha
                  <div className="field-with-icon"><KeyRound size={15} /><input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" /></div>
                </label>
              </div>
              {passwordError && <p className="form-error">{passwordError}</p>}
            </section>

            <button className="ui-button primary" type="submit" disabled={saving}>
              <Check size={15} /> {saving ? 'Salvando...' : 'Salvar alterações'}
            </button>
          </form>
        ) : (
          <section className="settings-width page-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <h2>Preferências de notificações</h2>
                <p style={{ margin: 0 }}>Escolha quais avisos quer receber e por qual canal.</p>
              </div>
              <div className="ui-tools">
                <span className="ui-badge"><MessageCircle size={13} /> WhatsApp</span>
                <span className="ui-badge"><Mail size={13} /> E-mail</span>
              </div>
            </div>

            {preferenceGroups.map((group) => (
              <div key={group.title} style={{ marginTop: 20 }}>
                <h3>{group.title}</h3>
                <p style={{ fontSize: 13 }}>{group.description}</p>
                {group.items.map((item) => (
                  <div className="settings-row" key={item.key}>
                    <div>
                      <strong>{item.title}</strong>
                      <small>{item.description}{item.recommended ? ' · Recomendado' : ''}</small>
                    </div>
                    <div className="ui-tools">
                      {(['whatsapp', 'email'] as Channel[]).map((channel) => (
                        <button
                          key={channel}
                          type="button"
                          className="ui-switch"
                          role="switch"
                          aria-checked={preferences[item.key][channel]}
                          aria-label={`${item.title} por ${channel}`}
                          onClick={() => togglePreference(item.key, channel)}
                        >
                          <span aria-hidden="true">{preferences[item.key][channel] ? '✓' : ''}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ))}

            <div style={{ marginTop: 20 }}>
              <button type="button" className="ui-button primary" onClick={savePreferences}>
                <Check size={15} /> Salvar preferências
              </button>
            </div>
          </section>
        )}
      </section>
    </div>
  )
}

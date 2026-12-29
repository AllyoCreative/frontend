import { useEffect, useState } from 'react'
import {
  Bell,
  Check,
  ChevronRight,
  CreditCard,
  Gift,
  LockOpen,
  Sparkles,
} from 'lucide-react'
import { useApp } from '../AppContext'
import { api } from '../services/api'

export const ONBOARDING_PENDING_KEY = 'allyo-pending-onboarding'

const AD_SPEND_OPTIONS = [
  '< R$25 mil',
  'R$25–50 mil',
  'R$50–100 mil',
  'R$100–500 mil',
  'R$500 mil–1M',
  '> R$1M',
] as const

const AD_CHANNELS = [
  { provider: 'meta-ads', label: 'Meta', badge: 'M', color: '#1877f2' },
  { provider: 'tiktok-ads', label: 'TikTok', badge: 'T', color: '#111111' },
  { provider: 'linkedin-ads', label: 'LinkedIn', badge: 'in', color: '#0a66c2' },
  { provider: 'google-ads', label: 'Google', badge: 'G', color: '#ea4335' },
  { provider: 'reddit-ads', label: 'Reddit', badge: 'R', color: '#ff4500' },
] as const

const WELCOME_SLIDES = [
  {
    eyebrow: '01 · Bem-vindo à Allyo',
    title: 'Feche o ciclo com criativos prontos para rodar',
    description:
      'Relatórios construídos com seus dados de performance geram conceitos novos. Transforme os melhores em anúncios em poucos cliques.',
    pill: 'Seu relatório de conceitos está a caminho...',
    tone: 'loops',
  },
  {
    eyebrow: 'Fluxos com agentes de IA',
    title: 'Agentes que fazem o trabalho pesado por você',
    description:
      'Faça o briefing em segundos e receba criativos prontos para publicar, produzidos e revisados pelo time criativo da Allyo.',
    pill: 'Adaptar campanha para todos os canais →',
    tone: 'agents',
  },
  {
    eyebrow: 'Brand Brain',
    title: 'Sua marca integrada em tudo',
    description:
      'Todo briefing, revisão e geração com IA agora fala a língua da sua marca automaticamente usando o Brand Brain.',
    pill: 'Construindo seu Brand Kit...',
    tone: 'brand',
  },
] as const

export function OnboardingModal({ onClose }: { onClose: () => void }) {
  const { workspace, refreshAccount, refreshUser, notify } = useApp()
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1)
  const [companyName, setCompanyName] = useState(workspace?.name || '')
  const [website, setWebsite] = useState('')
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [adSpendIdx, setAdSpendIdx] = useState<number | null>(null)
  const [oauthProviders, setOauthProviders] = useState<Record<string, boolean>>({})
  const [connectedProviders, setConnectedProviders] = useState<string[]>([])
  const [connectingProvider, setConnectingProvider] = useState<string | null>(null)
  const [slideIdx, setSlideIdx] = useState(0)
  const [saving, setSaving] = useState(false)
  const [brandBuildState, setBrandBuildState] = useState<'idle' | 'building' | 'done'>('idle')

  useEffect(() => {
    if (!companyName && workspace?.name && !workspace.name.endsWith(' Workspace')) {
      setCompanyName(workspace.name)
    }
  }, [companyName, workspace?.name])

  useEffect(() => {
    if (step !== 3) return
    let active = true
    api.getDataSourcesOAuthStatus()
      .then((res) => {
        if (!active) return
        const map: Record<string, boolean> = {}
        for (const p of res.providers || []) map[p.provider] = p.configured
        setOauthProviders(map)
      })
      .catch(() => {})
    return () => { active = false }
  }, [step])

  const handleAcceptCompany = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!companyName.trim() || !acceptedTerms || saving) return
    setSaving(true)
    try {
      await api.completeOnboarding({ companyName: companyName.trim() })
      const cleanWebsite = website.trim()
      if (cleanWebsite) {
        setBrandBuildState('building')
        void api
          .generateBrandBrainKit({ name: companyName.trim(), websiteUrl: cleanWebsite })
          .then(() => {
            setBrandBuildState('done')
            void refreshAccount()
          })
          .catch(() => {
            setBrandBuildState('idle')
          })
      }
      setStep(2)
    } catch {
      notify('Não foi possível salvar os dados da empresa.')
    } finally {
      setSaving(false)
    }
  }

  const handleSaveAdSpend = async (skip = false) => {
    if (!skip && adSpendIdx !== null) {
      void api.completeOnboarding({ monthlyAdSpend: AD_SPEND_OPTIONS[adSpendIdx] }).catch(() => {})
    }
    setStep(3)
  }

  const handleConnectChannel = async (provider: string, label: string) => {
    if (connectedProviders.includes(provider) || connectingProvider) return
    if (!oauthProviders[provider]) {
      notify(`Integração OAuth oficial com ${label} ainda está em configuração no servidor. Você pode pular esta etapa e conectar depois em Conta → Fontes de dados.`)
      return
    }
    setConnectingProvider(provider)
    try {
      await api.connectDataSource({ provider, label, category: 'ads' })
      setConnectedProviders((curr) => [...curr, provider])
    } catch {
      notify(`Não foi possível conectar ${label} agora.`)
    } finally {
      setConnectingProvider(null)
    }
  }

  const handleStartTrial = async (startTrial: boolean) => {
    setSaving(true)
    try {
      await api.completeOnboarding({ startTrial })
      await Promise.allSettled([refreshUser(), refreshAccount()])
    } catch {
      // non-fatal
    } finally {
      setSaving(false)
      setStep(5)
    }
  }

  const finishOnboarding = () => {
    try {
      window.localStorage.removeItem(ONBOARDING_PENDING_KEY)
    } catch {
      // ignore
    }
    void refreshAccount()
    onClose()
  }

  const currentSlide = WELCOME_SLIDES[slideIdx]

  return (
    <div className="ss-onb-backdrop" role="dialog" aria-modal="true" aria-label="Configuração inicial Allyo">
      {step < 5 ? (
        <div className={`ss-onb-card${step === 4 ? ' ss-onb-card--trial' : ''}`}>
          <div className="ss-onb-stepbar">
            {step > 1 && (
              <button
                type="button"
                className="ss-onb-back"
                aria-label="Voltar etapa"
                onClick={() => setStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4 | 5)}
              >
                ‹
              </button>
            )}
            <span>{step} / 5</span>
          </div>

          {step === 1 && (
            <form onSubmit={handleAcceptCompany} className="ss-onb-body">
              <h2>Dados da empresa</h2>
              <p className="ss-onb-sub">Usaremos essas informações para personalizar sua experiência e construir seu Brand Brain.</p>

              <label className="ss-onb-field">
                <span>Nome da empresa</span>
                <input
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Ex.: Asterysko"
                  required
                />
              </label>

              <label className="ss-onb-field">
                <span>Site</span>
                <input
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="suaempresa.com.br"
                />
              </label>

              <label className="ss-onb-check">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                />
                <span>
                  Concordo com os <u>Termos de Uso</u> e os <u>Termos do Allyo Pro</u> em nome da minha organização.
                </span>
              </label>

              <div className="ss-onb-actions ss-onb-actions--center">
                <button
                  type="submit"
                  className="ss-onb-btn-primary"
                  disabled={!companyName.trim() || !acceptedTerms || saving}
                >
                  {saving ? 'Salvando...' : 'Aceitar'}
                </button>
              </div>
            </form>
          )}

          {step === 2 && (
            <div className="ss-onb-body">
              <h2>Qual é seu investimento mensal em mídia?</h2>
              <p className="ss-onb-sub">Uma estimativa é suficiente. Seus dados permanecem privados e ajudam a calibrar os insights.</p>

              <div className="ss-onb-slider-box">
                <span className="ss-onb-slider-title">
                  {adSpendIdx !== null ? AD_SPEND_OPTIONS[adSpendIdx] : 'Selecione o investimento'}
                </span>
                <input
                  type="range"
                  min={0}
                  max={AD_SPEND_OPTIONS.length - 1}
                  step={1}
                  value={adSpendIdx ?? 0}
                  onChange={(e) => setAdSpendIdx(Number(e.target.value))}
                  aria-label="Investimento mensal em mídia"
                />
                <div className="ss-onb-slider-labels">
                  {AD_SPEND_OPTIONS.map((label, idx) => (
                    <button
                      key={label}
                      type="button"
                      className={adSpendIdx === idx ? 'is-active' : undefined}
                      onClick={() => setAdSpendIdx(idx)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="ss-onb-actions ss-onb-actions--center">
                <button type="button" className="ss-onb-btn-ghost" onClick={() => void handleSaveAdSpend(true)}>
                  Não sei
                </button>
                <button
                  type="button"
                  className="ss-onb-btn-primary"
                  disabled={adSpendIdx === null}
                  onClick={() => void handleSaveAdSpend(false)}
                >
                  Continuar
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="ss-onb-body">
              <h2>Conecte suas contas de anúncios</h2>
              <p className="ss-onb-sub">Acesso somente leitura para transformar dados de performance em insights criativos.</p>

              <div className="ss-onb-channel-list">
                {AD_CHANNELS.map((ch) => {
                  const connected = connectedProviders.includes(ch.provider)
                  const isOAuthReady = Boolean(oauthProviders[ch.provider])
                  return (
                    <button
                      key={ch.provider}
                      type="button"
                      className={`ss-onb-channel-row${connected ? ' is-connected' : ''}`}
                      disabled={connectingProvider === ch.provider}
                      onClick={() => void handleConnectChannel(ch.provider, ch.label)}
                    >
                      <span className="ss-onb-channel-left">
                        <span className="ss-onb-channel-badge" style={{ background: ch.color }}>{ch.badge}</span>
                        <span>{ch.label}</span>
                      </span>
                      {connected ? (
                        <span className="ss-onb-channel-ok"><Check size={14} /> Conectado</span>
                      ) : isOAuthReady ? (
                        <ChevronRight size={15} />
                      ) : (
                        <span style={{ fontSize: 11, color: '#6b7280', fontWeight: 500 }}>Em configuração</span>
                      )}
                    </button>
                  )
                })}
              </div>

              <div className="ss-onb-actions ss-onb-actions--center">
                <button type="button" className="ss-onb-btn-primary" onClick={() => setStep(4)}>
                  {connectedProviders.length > 0 ? 'Continuar' : 'Pular'}
                </button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="ss-onb-body">
              <h2>Comece seu teste gratuito de 14 dias</h2>
              <p className="ss-onb-sub">Nada é cobrado hoje. Cancele quando quiser.</p>

              <div className="ss-onb-trial-panel">
                <span className="ss-onb-trial-kicker">Plano Pro</span>
                <div className="ss-onb-trial-price">
                  <strong>R$ 0</strong>
                  <span>hoje</span>
                </div>
                <small className="ss-onb-trial-note">Acesso completo durante o período de teste</small>

                <div className="ss-onb-trial-gift">
                  <Gift size={18} />
                  <div>
                    <strong>20 créditos gratuitos inclusos</strong>
                    <small>Liberados ao iniciar o teste. Use em anúncios, posts, motion e mais.</small>
                  </div>
                </div>

                <div className="ss-onb-trial-timeline">
                  <div>
                    <span className="ss-onb-tl-dot"><LockOpen size={12} /></span>
                    <div>
                      <strong>Hoje</strong>
                      <small>Acesso completo ao Allyo Pro + 20 créditos iniciais.</small>
                    </div>
                  </div>
                  <div>
                    <span className="ss-onb-tl-dot"><Bell size={12} /></span>
                    <div>
                      <strong>Dia 12</strong>
                      <small>Avisamos antes do encerramento do período de teste.</small>
                    </div>
                  </div>
                  <div>
                    <span className="ss-onb-tl-dot"><CreditCard size={12} /></span>
                    <div>
                      <strong>Dia 14</strong>
                      <small>Escolha seu plano ou cancele sem compromisso até 24h antes.</small>
                    </div>
                  </div>
                </div>
              </div>

              <div className="ss-onb-actions ss-onb-actions--stack">
                <button
                  type="button"
                  className="ss-onb-btn-primary"
                  disabled={saving}
                  onClick={() => void handleStartTrial(true)}
                >
                  {saving ? 'Ativando...' : 'Iniciar teste grátis de 14 dias'}
                </button>
                <button type="button" className="ss-onb-btn-ghost" onClick={() => void handleStartTrial(false)}>
                  Pular
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="ss-onb-card ss-onb-card--welcome">
          <div className="ss-onb-welcome-top">
            <button type="button" className="ss-onb-btn-ghost" onClick={finishOnboarding}>
              {slideIdx === WELCOME_SLIDES.length - 1 ? 'Fechar' : 'Pular'}
            </button>
          </div>

          <div className={`ss-onb-hero-visual is-${currentSlide.tone}`}>
            <span className="ss-onb-hero-pill">
              <Sparkles size={13} />
              {slideIdx === 2 && brandBuildState === 'done'
                ? 'Seu Brand Kit já está pronto!'
                : currentSlide.pill}
            </span>
            {slideIdx === 2 && (
              <div className="ss-onb-brand-preview">
                <span className="ss-onb-brand-aa">Aa</span>
                <div className="ss-onb-brand-dots">
                  <i style={{ background: '#141715' }} />
                  <i style={{ background: '#1f4e3d' }} />
                  <i style={{ background: '#a7e37e' }} />
                  <i style={{ background: '#f5a5d8' }} />
                  <i style={{ background: '#8cbcff' }} />
                </div>
              </div>
            )}
          </div>

          <div className="ss-onb-welcome-copy">
            <span>{currentSlide.eyebrow}</span>
            <h2>{currentSlide.title}</h2>
            <p>{currentSlide.description}</p>
          </div>

          <div className="ss-onb-welcome-nav">
            <button
              type="button"
              className="ss-onb-btn-ghost"
              disabled={slideIdx === 0}
              onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
            >
              Voltar
            </button>

            <div className="ss-onb-dots" aria-hidden="true">
              {WELCOME_SLIDES.map((s, idx) => (
                <span key={s.eyebrow} className={idx === slideIdx ? 'is-active' : undefined} />
              ))}
            </div>

            {slideIdx < WELCOME_SLIDES.length - 1 ? (
              <button
                type="button"
                className="ss-onb-btn-primary"
                onClick={() => setSlideIdx((i) => Math.min(WELCOME_SLIDES.length - 1, i + 1))}
              >
                Próximo
              </button>
            ) : (
              <button type="button" className="ss-onb-btn-primary" onClick={finishOnboarding}>
                Ir para o app
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

import { useCallback, useEffect, useRef, useState } from 'react'
import { GoogleAuthButton } from '../components/GoogleAuthButton'
import { Logo } from '../components/Logo'
import { ONBOARDING_PENDING_KEY } from '../components/OnboardingModal'
import { api } from '../services/api'

type LoginStep = 'identity' | 'signup' | 'forgot' | 'reset' | 'code' | 'welcome'

const EMPTY_CODE = ['', '', '', '', '', '']
const STEP_EXIT_MS = 320
const WELCOME_HOLD_MS = 950
const PLATFORM_LAUNCH_MS = 850

export function LoginPage({ onAuthenticated }: { onAuthenticated: () => void }) {
  const [step, setStep] = useState<LoginStep>('identity')
  const [identity, setIdentity] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [googleClientId, setGoogleClientId] = useState<string | null>(
    (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() || null,
  )
  const [signupName, setSignupName] = useState('')
  const [signupPassword, setSignupPassword] = useState('')
  const [signupTerms, setSignupTerms] = useState(false)
  const [resetCode, setResetCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [isSignupFlow, setIsSignupFlow] = useState(false)
  const [code, setCode] = useState(EMPTY_CODE)

  useEffect(() => {
    api.getAuthProviders().then((res) => {
      if (res.googleClientId) setGoogleClientId(res.googleClientId)
    }).catch(() => { })
  }, [])
  const [isLeaving, setIsLeaving] = useState(false)
  const [isLaunching, setIsLaunching] = useState(false)
  const [resendSeconds, setResendSeconds] = useState(10)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [sentCodeHint, setSentCodeHint] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const inputs = useRef<Array<HTMLInputElement | null>>([])
  const transitionTimer = useRef<number | undefined>(undefined)

  const changeStep = useCallback((nextStep: LoginStep) => {
    if (transitionTimer.current) return

    setIsLeaving(true)
    transitionTimer.current = window.setTimeout(() => {
      setStep(nextStep)
      setIsLeaving(false)
      transitionTimer.current = undefined
    }, STEP_EXIT_MS)
  }, [])

  const handleLoginSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const cleanEmail = identity.trim().toLowerCase()
    if (!cleanEmail || !loginPassword || loading) return
    setErrorMessage(null)
    setIsSignupFlow(false)
    setLoading(true)
    try {
      await api.loginWithPassword(cleanEmail, loginPassword)
      changeStep('welcome')
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'E-mail ou senha incorretos.')
    } finally {
      setLoading(false)
    }
  }

  const handleRequestPasswordReset = async (event: React.FormEvent) => {
    event.preventDefault()
    const cleanEmail = identity.trim().toLowerCase()
    if (!cleanEmail || loading) return
    setErrorMessage(null)
    setLoading(true)
    try {
      const res = await api.requestPasswordReset(cleanEmail)
      if (res.debugCode) setSentCodeHint(res.debugCode)
      setResetCode('')
      setNewPassword('')
      setConfirmNewPassword('')
      changeStep('reset')
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Não foi possível enviar o código.')
    } finally {
      setLoading(false)
    }
  }

  const handleConfirmPasswordReset = async (event: React.FormEvent) => {
    event.preventDefault()
    const cleanEmail = identity.trim().toLowerCase()
    if (!cleanEmail || resetCode.trim().length !== 6 || !newPassword || loading) return
    if (newPassword.length < 8) {
      setErrorMessage('A nova senha deve ter pelo menos 8 caracteres.')
      return
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMessage('As senhas não conferem.')
      return
    }
    setErrorMessage(null)
    setLoading(true)
    try {
      await api.confirmPasswordReset({
        email: cleanEmail,
        code: resetCode.trim(),
        newPassword,
      })
      changeStep('welcome')
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Código inválido ou expirado.')
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleCredential = async (credential: string, allowSignup: boolean) => {
    if (loading) return
    setErrorMessage(null)
    setLoading(true)
    try {
      const res = await api.loginWithGoogle(credential, allowSignup)
      if (res.isNewAccount) {
        try {
          window.localStorage.setItem(ONBOARDING_PENDING_KEY, '1')
        } catch {
          // ignore
        }
      }
      changeStep('welcome')
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Não foi possível entrar com o Google.')
    } finally {
      setLoading(false)
    }
  }

  const handleSignup = async (event: React.FormEvent) => {
    event.preventDefault()
    const cleanEmail = identity.trim().toLowerCase()
    if (!cleanEmail || !signupName.trim() || !signupTerms || loading) return
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMessage('Por favor, digite um e-mail corporativo válido.')
      return
    }
    if (signupPassword && signupPassword.length < 12) {
      setErrorMessage('A senha deve ter pelo menos 12 caracteres.')
      return
    }
    setErrorMessage(null)
    setIsSignupFlow(true)
    setLoading(true)
    try {
      const res = await api.signup({
        email: cleanEmail,
        name: signupName.trim(),
        password: signupPassword || undefined,
      })
      if (res.debugCode) {
        setSentCodeHint(res.debugCode)
      }
      changeStep('code')
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Não foi possível criar a conta.')
    } finally {
      setLoading(false)
    }
  }

  const confirmCode = useCallback(async (codeToVerify?: string[]) => {
    const codeString = (codeToVerify || code).join('')
    if (codeString.length !== 6 || loading) return
    setErrorMessage(null)
    setLoading(true)
    try {
      await api.verifyOtp(identity.trim(), codeString)
      if (isSignupFlow) {
        try {
          window.localStorage.setItem(ONBOARDING_PENDING_KEY, '1')
        } catch {
          // ignore
        }
      }
      changeStep('welcome')
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Código incorreto ou expirado. Tente novamente.'
      setErrorMessage(errorMsg)
      setCode(EMPTY_CODE)
      inputs.current[0]?.focus()
    } finally {
      setLoading(false)
    }
  }, [changeStep, code, identity, isSignupFlow, loading])

  const setDigit = (index: number, value: string) => {
    const digits = value.replace(/\D/g, '')

    if (digits.length > 1) {
      const nextCode = [...code]
      digits.slice(0, 6 - index).split('').forEach((digit, offset) => {
        nextCode[index + offset] = digit
      })
      setCode(nextCode)

      if (nextCode.every(Boolean)) confirmCode(nextCode)
      else inputs.current[Math.min(index + digits.length, 5)]?.focus()
      return
    }

    const digit = digits.slice(-1)
    const nextCode = code.map((item, itemIndex) => itemIndex === index ? digit : item)
    setCode(nextCode)

    if (digit && index < 5) inputs.current[index + 1]?.focus()
    if (nextCode.every(Boolean)) confirmCode(nextCode)
  }

  const handleKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace' && !code[index] && index > 0) {
      inputs.current[index - 1]?.focus()
    }
  }

  const handlePaste = (event: React.ClipboardEvent<HTMLDivElement>) => {
    event.preventDefault()
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (!pasted) return

    const nextCode = EMPTY_CODE.map((_, index) => pasted[index] ?? '')
    setCode(nextCode)

    if (pasted.length === 6) confirmCode(nextCode)
    else inputs.current[pasted.length]?.focus()
  }

  const resendCode = async () => {
    setCode(EMPTY_CODE)
    setResendSeconds(10)
    setErrorMessage(null)
    inputs.current[0]?.focus()
    try {
      const res = await api.sendOtp(identity.trim())
      if (res.debugCode) setSentCodeHint(res.debugCode)
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    if (step !== 'code' || resendSeconds === 0) return

    const timer = window.setTimeout(() => {
      setResendSeconds((seconds) => Math.max(0, seconds - 1))
    }, 1000)

    return () => window.clearTimeout(timer)
  }, [resendSeconds, step])

  useEffect(() => {
    if (step !== 'welcome') return

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const reducedMotionTimer = window.setTimeout(onAuthenticated, 120)
      return () => window.clearTimeout(reducedMotionTimer)
    }

    const launchTimer = window.setTimeout(() => setIsLaunching(true), WELCOME_HOLD_MS)
    const authenticationTimer = window.setTimeout(onAuthenticated, WELCOME_HOLD_MS + PLATFORM_LAUNCH_MS)

    return () => {
      window.clearTimeout(launchTimer)
      window.clearTimeout(authenticationTimer)
    }
  }, [step, onAuthenticated])

  useEffect(() => () => {
    if (transitionTimer.current) window.clearTimeout(transitionTimer.current)
  }, [])

  return (
    <div
      className="ss-auth-scene"
      data-node-id={step === 'identity' ? '1:1844' : step === 'code' ? '1:1858' : '1:3'}
    >
      {/* Preview desfocado da Dashboard ao fundo */}
      <div className="ss-auth-bg" aria-hidden="true">
        <div className="ss-auth-bg-rail">
          <span className="ss-auth-bg-logo" />
          <div className="ss-auth-bg-dots">
            <i /><i /><i /><i /><i /><i />
          </div>
          <div className="ss-auth-bg-dots ss-auth-bg-dots--bottom">
            <i /><i /><i className="is-avatar" />
          </div>
        </div>
        <div className="ss-auth-bg-main">
          <div className="ss-auth-bg-hero">
            <span className="ss-auth-bg-pill" />
            <div className="ss-auth-bg-lines">
              <i /><i />
            </div>
            <div className="ss-auth-bg-search" />
          </div>
          <div className="ss-auth-bg-lower" />
        </div>
      </div>

      <main className={`ss-auth-stage ${isLaunching ? 'auth-card--launching' : ''}`} aria-live="polite">
        {step !== 'welcome' && (
          <header className="ss-auth-brand">
            <span>Bem-vindo à</span>
            <h1>Allyo</h1>
          </header>
        )}

        {step === 'identity' && (
          <form
            className={`ss-auth-modal auth-step-enter ${isLeaving ? 'auth-step-leave' : ''}`}
            onSubmit={handleLoginSubmit}
          >
            <h2>Entrar</h2>
            <p className="ss-signup-sub">Acesse sua conta com Google ou e-mail e senha.</p>

            <GoogleAuthButton
              clientId={googleClientId}
              text="continue_with"
              disabled={loading}
              onCredential={(cred) => void handleGoogleCredential(cred, false)}
            />

            <label className="ss-onb-field" htmlFor="identity">
              <span>E-mail</span>
              <input
                id="identity"
                type="email"
                value={identity}
                onChange={(event) => setIdentity(event.target.value)}
                placeholder="Digite seu e-mail"
                autoComplete="email"
                required
                disabled={loading}
              />
            </label>

            <label className="ss-onb-field" htmlFor="login-password">
              <span>Senha</span>
              <input
                id="login-password"
                type="password"
                value={loginPassword}
                onChange={(event) => setLoginPassword(event.target.value)}
                placeholder="Digite sua senha"
                autoComplete="current-password"
                required
                disabled={loading}
              />
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: -4, marginBottom: 4 }}>
              <button
                type="button"
                className="ss-signup-foot-link"
                style={{ fontSize: 12.5, background: 'none', border: 0, padding: 0, color: '#5c6662', textDecoration: 'underline', cursor: 'pointer' }}
                onClick={() => {
                  setErrorMessage(null)
                  setSentCodeHint(null)
                  changeStep('forgot')
                }}
              >
                Esqueci minha senha
              </button>
            </div>

            {errorMessage && (
              <p className="ss-auth-error">{errorMessage}</p>
            )}

            <button
              type="submit"
              className="ss-onb-btn-primary ss-onb-btn-full"
              disabled={!identity.trim() || !loginPassword || isLeaving || loading}
            >
              {loading ? 'Entrando...' : 'Entrar'}
            </button>

            <p className="ss-signup-foot">
              Não tem conta?{' '}
              <button
                type="button"
                onClick={() => {
                  setErrorMessage(null)
                  changeStep('signup')
                }}
              >
                Criar uma
              </button>
            </p>
          </form>
        )}

        {step === 'forgot' && (
          <form
            className={`ss-auth-modal auth-step-enter ${isLeaving ? 'auth-step-leave' : ''}`}
            onSubmit={handleRequestPasswordReset}
          >
            <h2>Redefinir senha</h2>
            <p className="ss-signup-sub">Informe seu e-mail para receber um código de 6 dígitos e criar uma nova senha.</p>

            <label className="ss-onb-field" htmlFor="forgot-email">
              <span>E-mail</span>
              <input
                id="forgot-email"
                type="email"
                value={identity}
                onChange={(event) => setIdentity(event.target.value)}
                placeholder="Digite seu e-mail"
                autoComplete="email"
                required
                disabled={loading}
              />
            </label>

            {errorMessage && <p className="ss-auth-error">{errorMessage}</p>}

            <button
              type="submit"
              className="ss-onb-btn-primary ss-onb-btn-full"
              disabled={!identity.trim() || isLeaving || loading}
            >
              {loading ? 'Enviando código...' : 'Enviar código'}
            </button>

            <p className="ss-signup-foot">
              Lembrou a senha?{' '}
              <button
                type="button"
                onClick={() => {
                  setErrorMessage(null)
                  changeStep('identity')
                }}
              >
                Voltar ao login
              </button>
            </p>
          </form>
        )}

        {step === 'reset' && (
          <form
            className={`ss-auth-modal auth-step-enter ${isLeaving ? 'auth-step-leave' : ''}`}
            onSubmit={handleConfirmPasswordReset}
          >
            <h2>Criar nova senha</h2>
            <p className="ss-signup-sub">
              Enviamos um código de 6 dígitos para <strong>{identity.trim()}</strong>.
            </p>
            {sentCodeHint && (
              <p className="ss-signup-sub" style={{ color: '#1c3d32', fontWeight: 600 }}>
                Código (dev): {sentCodeHint}
              </p>
            )}

            <label className="ss-onb-field" htmlFor="reset-code">
              <span>Código de 6 dígitos</span>
              <input
                id="reset-code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={resetCode}
                onChange={(event) => setResetCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                required
                disabled={loading}
              />
            </label>

            <label className="ss-onb-field" htmlFor="reset-new-password">
              <span>Nova senha (mínimo 8 caracteres)</span>
              <input
                id="reset-new-password"
                type="password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                placeholder="Digite a nova senha"
                autoComplete="new-password"
                required
                disabled={loading}
              />
            </label>

            <label className="ss-onb-field" htmlFor="reset-confirm-password">
              <span>Confirmar nova senha</span>
              <input
                id="reset-confirm-password"
                type="password"
                value={confirmNewPassword}
                onChange={(event) => setConfirmNewPassword(event.target.value)}
                placeholder="Repita a nova senha"
                autoComplete="new-password"
                required
                disabled={loading}
              />
            </label>

            {errorMessage && <p className="ss-auth-error">{errorMessage}</p>}

            <button
              type="submit"
              className="ss-onb-btn-primary ss-onb-btn-full"
              disabled={resetCode.trim().length !== 6 || newPassword.length < 8 || isLeaving || loading}
            >
              {loading ? 'Salvando...' : 'Salvar nova senha e entrar'}
            </button>

            <p className="ss-signup-foot">
              <button
                type="button"
                onClick={() => {
                  setErrorMessage(null)
                  changeStep('forgot')
                }}
              >
                Reenviar código
              </button>
            </p>
          </form>
        )}

        {step === 'signup' && (
          <form
            className={`ss-auth-modal auth-step-enter ${isLeaving ? 'auth-step-leave' : ''}`}
            onSubmit={handleSignup}
          >
            <h2>Crie sua conta</h2>
            <p className="ss-signup-sub">Cadastre-se com seu e-mail corporativo. Não exige cartão de crédito.</p>

            <GoogleAuthButton
              clientId={googleClientId}
              text="signup_with"
              disabled={loading}
              onCredential={(cred) => void handleGoogleCredential(cred, true)}
            />

            <label className="ss-onb-field">
              <span>E-mail corporativo</span>
              <input
                type="email"
                value={identity}
                onChange={(e) => setIdentity(e.target.value)}
                placeholder="Digite seu e-mail corporativo"
                autoComplete="email"
                required
                disabled={loading}
              />
            </label>

            <label className="ss-onb-field">
              <span>Nome</span>
              <input
                value={signupName}
                onChange={(e) => setSignupName(e.target.value)}
                placeholder="Digite seu nome"
                autoComplete="name"
                required
                disabled={loading}
              />
            </label>

            <label className="ss-onb-field">
              <span>Senha</span>
              <input
                type="password"
                value={signupPassword}
                onChange={(e) => setSignupPassword(e.target.value)}
                placeholder="Digite uma senha"
                autoComplete="new-password"
                minLength={12}
                disabled={loading}
              />
              <small className="ss-signup-hint">Deve ter pelo menos 12 caracteres</small>
            </label>

            <label className="ss-onb-check">
              <input
                type="checkbox"
                checked={signupTerms}
                onChange={(e) => setSignupTerms(e.target.checked)}
                disabled={loading}
              />
              <span>
                Concordo com os <u>Termos de Uso</u> para criar minha conta de usuário.
              </span>
            </label>

            {errorMessage && (
              <p className="ss-auth-error">{errorMessage}</p>
            )}

            <button
              type="submit"
              className="ss-onb-btn-primary ss-onb-btn-full"
              disabled={!identity.trim() || !signupName.trim() || !signupTerms || loading}
            >
              {loading ? 'Criando conta...' : 'Criar conta'}
            </button>

            <p className="ss-signup-foot">
              Já possui uma conta?{' '}
              <button
                type="button"
                onClick={() => {
                  setErrorMessage(null)
                  changeStep('identity')
                }}
              >
                Entrar
              </button>
            </p>
          </form>
        )}

        {step === 'code' && (
          <section className={`ss-auth-modal ss-auth-modal--otp auth-otp-enter ${isLeaving ? 'auth-step-leave' : ''}`}>
            <h2>Verificar e-mail</h2>
            <p className="ss-signup-sub">
              Para confirmar seu e-mail, enviamos um código único (OTP) para:{' '}
              <strong>{identity.trim().toLowerCase()}</strong>
            </p>
            {sentCodeHint && (
              <p className="ss-auth-debug">
                Código gerado: <strong>{sentCodeHint}</strong>
              </p>
            )}

            <div className="ss-otp-block">
              <span className="ss-otp-label">Digite o código</span>
              <div className="ss-otp-grid" onPaste={handlePaste}>
                {code.map((digit, index) => (
                  <input
                    key={index}
                    ref={(element) => { inputs.current[index] = element }}
                    value={digit}
                    onChange={(event) => setDigit(index, event.target.value)}
                    onKeyDown={(event) => handleKeyDown(index, event)}
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={1}
                    aria-label={`Dígito ${index + 1}`}
                    autoComplete={index === 0 ? 'one-time-code' : 'off'}
                    disabled={isLeaving || loading}
                  />
                ))}
              </div>
              <p className="ss-otp-resend">
                {resendSeconds > 0 ? (
                  <>Reenviar código em {resendSeconds}s</>
                ) : (
                  <button type="button" onClick={resendCode}>Reenviar código agora</button>
                )}
              </p>
            </div>

            {errorMessage && (
              <p className="ss-auth-error">{errorMessage}</p>
            )}

            <button
              type="button"
              className="ss-onb-btn-primary ss-onb-btn-full"
              disabled={code.join('').length !== 6 || loading}
              onClick={() => void confirmCode()}
            >
              {loading ? 'Verificando...' : 'Verificar'}
            </button>

            <p className="ss-signup-foot">
              <button
                type="button"
                onClick={() => {
                  setErrorMessage(null)
                  setCode(EMPTY_CODE)
                  changeStep(isSignupFlow ? 'signup' : 'identity')
                }}
              >
                Usar outro e-mail
              </button>
            </p>
          </section>
        )}

        {step === 'welcome' && (
          <section
            className={`ss-auth-welcome auth-welcome-enter ${isLaunching ? 'auth-content--launching' : ''}`}
            data-node-id="4:8"
          >
            <Logo light />
            <p>Bem-vindo ao</p>
            <h1>Allyo Space</h1>
          </section>
        )}
      </main>

      <div className={`auth-launch-curtain ${isLaunching ? 'auth-launch-curtain--active' : ''}`} aria-hidden="true">
        <Logo />
      </div>
    </div>
  )
}

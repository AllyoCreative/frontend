import { useEffect, useRef } from 'react'

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: { client_id: string; callback: (response: { credential?: string }) => void }) => void
          renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void
        }
      }
    }
  }
}

let gsiPromise: Promise<void> | null = null

function loadGoogleScript(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve()
  if (gsiPromise) return gsiPromise
  gsiPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[src="https://accounts.google.com/gsi/client"]')
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true })
      existing.addEventListener('error', () => reject(new Error('Falha ao carregar Google')), { once: true })
      return
    }
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Falha ao carregar Google'))
    document.head.appendChild(script)
  })
  return gsiPromise
}

export function GoogleAuthButton({
  clientId,
  text = 'continue_with',
  onCredential,
  disabled,
}: {
  clientId: string | null
  text?: 'signin_with' | 'signup_with' | 'continue_with'
  onCredential: (credential: string) => void
  disabled?: boolean
}) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const callbackRef = useRef(onCredential)
  callbackRef.current = onCredential

  useEffect(() => {
    if (!clientId || !containerRef.current) return
    let active = true
    loadGoogleScript()
      .then(() => {
        if (!active || !containerRef.current || !window.google?.accounts?.id) return
        containerRef.current.innerHTML = ''
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (resp) => {
            if (resp.credential) callbackRef.current(resp.credential)
          },
        })
        window.google.accounts.id.renderButton(containerRef.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          text,
          locale: 'pt-BR',
          width: containerRef.current.offsetWidth || 336,
        })
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [clientId, text])

  if (!clientId) return null

  return (
    <div style={{ width: '100%', minHeight: 40, opacity: disabled ? 0.5 : 1, pointerEvents: disabled ? 'none' : 'auto' }}>
      <div ref={containerRef} style={{ width: '100%' }} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '10px 0 0', fontSize: 12, color: '#8a908c' }}>
        <span style={{ flex: 1, height: 1, background: '#e5e8e5' }} />
        <span>ou</span>
        <span style={{ flex: 1, height: 1, background: '#e5e8e5' }} />
      </div>
    </div>
  )
}

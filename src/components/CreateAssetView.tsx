import { type FormEvent, useEffect, useRef, useState } from 'react'
import { ArrowUp, Download, Image as ImageIcon, Loader2, Mic, RefreshCw, Sparkles, FileText } from 'lucide-react'
import { api } from '../services/api'
import { useApp } from '../AppContext'
import { useSpeechToText } from './briefStudio/useSpeechToText'

type AspectRatio = '1:1' | '4:5' | '9:16' | '16:9'

interface AssetMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  imageUrl?: string
  brandName?: string | null
  aspectRatio?: string
  loading?: boolean
  error?: string
}

const RATIOS: Array<{ value: AspectRatio; label: string }> = [
  { value: '1:1', label: '1:1 Feed' },
  { value: '4:5', label: '4:5 Retrato' },
  { value: '9:16', label: '9:16 Stories' },
  { value: '16:9', label: '16:9 Banner' },
]

const STYLES = ['Fotografia comercial', 'Editorial minimalista', 'Produto 3D / Estúdio', 'Ilustração moderna']

export function CreateAssetView({
  initialPrompt,
  renderLeadingControls,
  onStartBriefFromAsset,
}: {
  initialPrompt?: string
  renderLeadingControls?: () => React.ReactNode
  onStartBriefFromAsset: (prompt: string) => void
}) {
  const { brands, notify } = useApp()
  const [selectedBrandId, setSelectedBrandId] = useState<string>(() => brands[0]?.id || '')
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('1:1')
  const [style, setStyle] = useState<string>(STYLES[0])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [messages, setMessages] = useState<AssetMessage[]>([])
  const initializedRef = useRef(false)
  const endRef = useRef<HTMLDivElement>(null)

  const voice = useSpeechToText({
    onTranscript: (text) => setDraft((prev) => (prev ? `${prev.trimEnd()} ${text}` : text)),
    onError: (msg) => notify(msg),
  })

  useEffect(() => {
    if (!selectedBrandId && brands[0]?.id) setSelectedBrandId(brands[0].id)
  }, [brands, selectedBrandId])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, busy])

  const runGeneration = async (rawPrompt: string) => {
    const cleanPrompt = rawPrompt.replace(/^\[Criar ativo\]\s*/i, '').trim()
    if (!cleanPrompt || busy) return
    setBusy(true)
    const userMsgId = `u-${Date.now()}`
    const botMsgId = `a-${Date.now() + 1}`
    setMessages((curr) => [
      ...curr,
      { id: userMsgId, role: 'user', text: cleanPrompt },
      { id: botMsgId, role: 'assistant', text: 'Gerando imagem alinhada ao seu Brand Kit...', loading: true },
    ])
    try {
      const res = await api.generateBrandAsset({
        prompt: cleanPrompt,
        brandId: selectedBrandId || undefined,
        aspectRatio,
        style,
      })
      setMessages((curr) =>
        curr.map((m) =>
          m.id === botMsgId
            ? {
                ...m,
                loading: false,
                text: res.caption,
                imageUrl: res.imageUrl,
                brandName: res.brandName,
                aspectRatio: res.aspectRatio,
              }
            : m,
        ),
      )
    } catch (err: any) {
      const message = err?.message || 'Não foi possível gerar a imagem agora.'
      setMessages((curr) =>
        curr.map((m) =>
          m.id === botMsgId
            ? { ...m, loading: false, text: message, error: message }
            : m,
        ),
      )
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (initializedRef.current) return
    const cleaned = (initialPrompt || '').replace(/^\[Criar ativo\]\s*/i, '').trim()
    if (cleaned) {
      initializedRef.current = true
      void runGeneration(cleaned)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt])

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!draft.trim() || busy) return
    const text = draft.trim()
    setDraft('')
    void runGeneration(text)
  }

  const downloadImage = (url: string, idx: number) => {
    const a = document.createElement('a')
    a.href = url
    a.download = `allyo-ativo-${idx + 1}.png`
    a.target = '_blank'
    a.rel = 'noreferrer'
    a.click()
  }

  return (
    <div className="inbox-chat-shell" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <header className="inbox-proj-topbar" style={{ justifyContent: 'space-between', gap: 12, paddingRight: 18 }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          {renderLeadingControls?.()}
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '4px 10px',
              borderRadius: 999,
              background: '#e7f4ea',
              color: '#1b5e36',
              fontSize: 12.5,
              fontWeight: 600,
            }}
          >
            <ImageIcon size={13} /> Criar ativo
          </span>
          <strong style={{ fontSize: 13.5, fontWeight: 500, color: '#1b1d1f' }}>
            Imagens alinhadas à marca
          </strong>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {brands.length > 0 && (
            <select
              value={selectedBrandId}
              onChange={(e) => setSelectedBrandId(e.target.value)}
              aria-label="Brand Kit"
              style={{
                height: 32,
                padding: '0 10px',
                borderRadius: 999,
                border: '1px solid #e2e5df',
                background: '#fff',
                fontSize: 12,
                fontWeight: 500,
                color: '#1b1d1f',
              }}
            >
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  Brand Kit: {b.name}
                </option>
              ))}
            </select>
          )}
          <select
            value={aspectRatio}
            onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
            aria-label="Proporção"
            style={{
              height: 32,
              padding: '0 10px',
              borderRadius: 999,
              border: '1px solid #e2e5df',
              background: '#fff',
              fontSize: 12,
              fontWeight: 500,
              color: '#1b1d1f',
            }}
          >
            {RATIOS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
          <select
            value={style}
            onChange={(e) => setStyle(e.target.value)}
            aria-label="Estilo visual"
            style={{
              height: 32,
              padding: '0 10px',
              borderRadius: 999,
              border: '1px solid #e2e5df',
              background: '#fff',
              fontSize: 12,
              fontWeight: 500,
              color: '#1b1d1f',
            }}
          >
            {STYLES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </header>

      <div style={{ flex: 1, overflowY: 'auto', padding: '24px 20px' }}>
        <div style={{ maxWidth: 760, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
          {messages.length === 0 && (
            <div style={{ textAlign: 'center', padding: '56px 16px' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 44,
                  height: 44,
                  borderRadius: 14,
                  background: '#edf5e4',
                  color: '#3f6a29',
                  marginBottom: 14,
                }}
              >
                <Sparkles size={20} />
              </span>
              <h2 style={{ fontSize: 20, fontWeight: 500, margin: '0 0 8px', color: '#1b1d1f' }}>
                Crie imagens alinhadas ao seu Brand Kit
              </h2>
              <p style={{ fontSize: 13.5, color: '#6b726d', margin: 0, maxWidth: 480, marginInline: 'auto', lineHeight: 1.5 }}>
                Descreva a cena, produto ou campanha. A IA aplica automaticamente a paleta, o posicionamento e a direção visual da sua marca.
              </p>
            </div>
          )}

          {messages.map((msg, index) => (
            <div
              key={msg.id}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: msg.role === 'user' ? 'flex-end' : 'flex-start',
                gap: 8,
              }}
            >
              {msg.role === 'user' ? (
                <div
                  style={{
                    maxWidth: '78%',
                    padding: '10px 16px',
                    borderRadius: '18px 18px 4px 18px',
                    background: '#1c3227',
                    color: '#fff',
                    fontSize: 13.5,
                    lineHeight: 1.45,
                  }}
                >
                  {msg.text}
                </div>
              ) : (
                <div style={{ width: '100%', maxWidth: 520 }}>
                  {msg.loading ? (
                    <div
                      style={{
                        borderRadius: 16,
                        border: '1px solid #e6e8e3',
                        background: '#f7f8f5',
                        padding: 18,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 500, color: '#3b4a3e', marginBottom: 12 }}>
                        <Loader2 size={15} className="animate-spin" />
                        <span>{msg.text}</span>
                      </div>
                      <div
                        style={{
                          width: '100%',
                          aspectRatio: aspectRatio.replace(':', ' / '),
                          maxHeight: 340,
                          borderRadius: 12,
                          background: 'linear-gradient(90deg, #eceee9 25%, #f4f6f1 50%, #eceee9 75%)',
                        }}
                      />
                    </div>
                  ) : msg.error ? (
                    <div
                      style={{
                        borderRadius: 14,
                        border: '1px solid #f5d0d0',
                        background: '#fef5f5',
                        color: '#9b2c2c',
                        padding: '12px 14px',
                        fontSize: 13,
                      }}
                    >
                      {msg.error}
                    </div>
                  ) : (
                    <div
                      style={{
                        borderRadius: 16,
                        border: '1px solid #e6e8e3',
                        background: '#fff',
                        overflow: 'hidden',
                        boxShadow: '0 6px 20px rgba(15, 23, 42, 0.05)',
                      }}
                    >
                      {msg.imageUrl && (
                        <img
                          src={msg.imageUrl}
                          alt={msg.text}
                          style={{ display: 'block', width: '100%', maxHeight: 460, objectFit: 'contain', background: '#f5f6f3' }}
                        />
                      )}
                      <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                        <p style={{ margin: 0, fontSize: 12.5, color: '#555d57', lineHeight: 1.45 }}>{msg.text}</p>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                          {msg.imageUrl && (
                            <button
                              type="button"
                              onClick={() => downloadImage(msg.imageUrl!, index)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 6,
                                height: 32,
                                padding: '0 12px',
                                borderRadius: 999,
                                border: '1px solid #dfe3da',
                                background: '#fff',
                                fontSize: 12,
                                fontWeight: 600,
                                color: '#1b1d1f',
                                cursor: 'pointer',
                              }}
                            >
                              <Download size={13} /> Baixar
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              const prevUser = [...messages].slice(0, index).reverse().find((m) => m.role === 'user')
                              if (prevUser) void runGeneration(`${prevUser.text} (nova variação visual)`)
                            }}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                              height: 32,
                              padding: '0 12px',
                              borderRadius: 999,
                              border: '1px solid #dfe3da',
                              background: '#fff',
                              fontSize: 12,
                              fontWeight: 600,
                              color: '#1b1d1f',
                              cursor: 'pointer',
                            }}
                          >
                            <RefreshCw size={13} /> Gerar variação
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const prevUser = [...messages].slice(0, index).reverse().find((m) => m.role === 'user')
                              onStartBriefFromAsset(
                                `Criar campanha / peças baseadas na imagem gerada: ${prevUser?.text || msg.text}`,
                              )
                            }}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                              height: 32,
                              padding: '0 12px',
                              borderRadius: 999,
                              border: 0,
                              background: '#1c3227',
                              fontSize: 12,
                              fontWeight: 600,
                              color: '#fff',
                              cursor: 'pointer',
                            }}
                          >
                            <FileText size={13} /> Transformar em briefing
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
          <div ref={endRef} />
        </div>
      </div>

      <div style={{ padding: '12px 20px 20px' }}>
        <form
          onSubmit={handleSubmit}
          style={{
            maxWidth: 760,
            margin: '0 auto',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '8px 10px 8px 16px',
            borderRadius: 999,
            border: '1px solid #e1e4de',
            background: '#fff',
            boxShadow: '0 4px 16px rgba(15, 23, 42, 0.05)',
          }}
        >
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Descreva a imagem ou peça ajustes (cores, cenário, estilo)..."
            style={{ flex: 1, border: 0, outline: 'none', fontSize: 13.5, background: 'transparent', color: '#1b1d1f' }}
          />
          {voice.isSupported && (
            <button
              type="button"
              onClick={voice.toggleListening}
              aria-label="Falar comando"
              style={{
                width: 32,
                height: 32,
                borderRadius: '50%',
                border: 0,
                background: voice.isListening ? '#e7f4ea' : 'transparent',
                color: voice.isListening ? '#1b5e36' : '#6b726d',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <Mic size={16} />
            </button>
          )}
          <button
            type="submit"
            disabled={!draft.trim() || busy}
            aria-label="Gerar imagem"
            style={{
              width: 34,
              height: 34,
              borderRadius: '50%',
              border: 0,
              background: !draft.trim() || busy ? '#d5d9d2' : '#1c3227',
              color: '#fff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: !draft.trim() || busy ? 'not-allowed' : 'pointer',
            }}
          >
            {busy ? <Loader2 size={15} className="animate-spin" /> : <ArrowUp size={16} />}
          </button>
        </form>
      </div>
    </div>
  )
}

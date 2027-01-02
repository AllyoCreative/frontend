import { type FormEvent, useEffect, useRef, useState } from 'react'
import { ArrowUp, Download, Image as ImageIcon, Loader2, Mic, Plus, RefreshCw, Sparkles, FileText, ShieldCheck } from 'lucide-react'
import { api } from '../services/api'
import { useApp } from '../AppContext'
import { useSpeechToText } from './briefStudio/useSpeechToText'
import { BrandModelModal, type BrandModelSummary } from './BrandModelModal'

type AspectRatio = '1:1' | '4:5' | '9:16' | '16:9'

interface AssetMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  imageUrl?: string
  brandModelName?: string
  referencesUsed?: number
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

const STYLES = ['Fiel ao Brand Model', 'Fotografia comercial', 'Editorial minimalista', 'Produto 3D / Estúdio', 'Ilustração']

export function CreateAssetView({
  initialPrompt,
  renderLeadingControls,
  onStartBriefFromAsset,
}: {
  initialPrompt?: string
  renderLeadingControls?: () => React.ReactNode
  onStartBriefFromAsset: (prompt: string) => void
}) {
  const { notify } = useApp()
  const [models, setModels] = useState<BrandModelSummary[]>([])
  const [loadingModels, setLoadingModels] = useState(true)
  const [selectedModelId, setSelectedModelId] = useState<string>('')
  const [modalOpen, setModalOpen] = useState(false)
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
    let active = true
    setLoadingModels(true)
    api.getBrandModels()
      .then((res) => {
        if (!active) return
        const list = res.models || []
        setModels(list)
        if (list[0]?.id) setSelectedModelId(list[0].id)
      })
      .catch(() => {
        if (active) setModels([])
      })
      .finally(() => {
        if (active) setLoadingModels(false)
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, busy])

  const selectedModel = models.find((m) => m.id === selectedModelId) || models[0] || null

  const runGeneration = async (rawPrompt: string, explicitModelId?: string) => {
    const cleanPrompt = rawPrompt.replace(/^\[Criar ativo\]\s*/i, '').trim()
    const targetModelId = explicitModelId || selectedModel?.id
    if (!cleanPrompt || busy) return
    if (!targetModelId) {
      setModalOpen(true)
      return
    }
    const targetModel = models.find((m) => m.id === targetModelId) || selectedModel
    setBusy(true)
    const userMsgId = `u-${Date.now()}`
    const botMsgId = `a-${Date.now() + 1}`
    setMessages((curr) => [
      ...curr,
      { id: userMsgId, role: 'user', text: cleanPrompt },
      {
        id: botMsgId,
        role: 'assistant',
        text: `Gerando imagem com o Brand Model "${targetModel?.name || 'da marca'}"...`,
        loading: true,
      },
    ])
    try {
      const res = await api.generateBrandAsset({
        prompt: cleanPrompt,
        brandModelId: targetModelId,
        aspectRatio,
        style: style === STYLES[0] ? undefined : style,
      })
      setMessages((curr) =>
        curr.map((m) =>
          m.id === botMsgId
            ? {
                ...m,
                loading: false,
                text: res.caption,
                imageUrl: res.imageUrl,
                brandModelName: res.brandModelName,
                referencesUsed: res.referencesUsed,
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

  // Só dispara geração automática inicial SE já houver um Brand Model configurado
  useEffect(() => {
    if (loadingModels || initializedRef.current) return
    const cleaned = (initialPrompt || '').replace(/^\[Criar ativo\]\s*/i, '').trim()
    if (!cleaned) return
    initializedRef.current = true
    if (selectedModel?.id) {
      void runGeneration(cleaned, selectedModel.id)
    } else {
      setDraft(cleaned)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadingModels, initialPrompt, selectedModel?.id])

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!draft.trim() || busy) return
    if (!selectedModel?.id) {
      setModalOpen(true)
      return
    }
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
            Geração via Brand Model
          </strong>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {models.length > 0 && (
            <select
              value={selectedModel?.id || ''}
              onChange={(e) => setSelectedModelId(e.target.value)}
              aria-label="Brand Model"
              style={{
                height: 32,
                padding: '0 10px',
                borderRadius: 999,
                border: '1px solid #c9d8b6',
                background: '#f6f9f0',
                fontSize: 12,
                fontWeight: 600,
                color: '#2b471b',
              }}
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  Brand Model: {m.name} ({m.images.length} refs)
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              height: 32,
              padding: '0 11px',
              borderRadius: 999,
              border: '1px solid #dfe3da',
              background: '#fff',
              fontSize: 12,
              fontWeight: 600,
              color: '#1b1d1f',
              cursor: 'pointer',
            }}
          >
            <Plus size={13} /> Novo Brand Model
          </button>
          {models.length > 0 && (
            <>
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
            </>
          )}
        </div>
      </header>

      <div style={{ flex: 1, overflowY: 'auto', padding: '24px 20px' }}>
        <div style={{ maxWidth: 760, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
          {loadingModels ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '64px 16px', fontSize: 13, color: '#6b726d' }}>
              <Loader2 size={16} className="animate-spin" />
              <span>Verificando Brand Models disponíveis para esta conta...</span>
            </div>
          ) : models.length === 0 ? (
            <div
              style={{
                marginTop: 28,
                borderRadius: 18,
                border: '1px solid #e4e7e0',
                background: '#fafbf8',
                padding: '36px 28px',
                textAlign: 'center',
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 46,
                  height: 46,
                  borderRadius: 14,
                  background: '#edf5e4',
                  color: '#3f6a29',
                  marginBottom: 14,
                }}
              >
                <ShieldCheck size={22} />
              </span>
              <h2 style={{ fontSize: 19, fontWeight: 600, margin: '0 0 8px', color: '#1b1d1f' }}>
                Nenhum Brand Model disponível nesta conta ainda
              </h2>
              <p style={{ fontSize: 13.5, color: '#5d6560', margin: '0 auto 20px', maxWidth: 500, lineHeight: 1.55 }}>
                Para gerar imagens fiéis à marca sem risco de descaracterização, crie primeiro um <strong>Brand Model</strong> com 3 a 20 imagens consistentes (fotografia, produto ou estilo visual próprio).
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 7,
                    height: 40,
                    padding: '0 20px',
                    borderRadius: 999,
                    border: 0,
                    background: '#1c3227',
                    color: '#fff',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <Sparkles size={15} /> Criar Brand Model agora
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onStartBriefFromAsset(
                      'Criar conjunto inicial de imagens consistentes da marca para alimentar nosso Brand Model (fotografia/estilo visual oficial).',
                    )
                  }
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 7,
                    height: 40,
                    padding: '0 18px',
                    borderRadius: 999,
                    border: '1px solid #d5dccb',
                    background: '#ffffff',
                    color: '#1c3227',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <FileText size={14} /> Ainda não tenho imagens · Criar com a equipe
                </button>
              </div>
            </div>
          ) : (
            <>
              {messages.length === 0 && selectedModel && (
                <div style={{ textAlign: 'center', padding: '44px 16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginBottom: 16 }}>
                    {selectedModel.images.slice(0, 5).map((img, i) => (
                      img.url ? (
                        <img
                          key={i}
                          src={img.url}
                          alt={img.name}
                          style={{ width: 48, height: 48, borderRadius: 10, objectFit: 'cover', border: '1px solid #e4e7e0' }}
                        />
                      ) : null
                    ))}
                  </div>
                  <h2 style={{ fontSize: 19, fontWeight: 500, margin: '0 0 6px', color: '#1b1d1f' }}>
                    Brand Model ativo: {selectedModel.name}
                  </h2>
                  <p style={{ fontSize: 13, color: '#6b726d', margin: 0, maxWidth: 480, marginInline: 'auto', lineHeight: 1.5 }}>
                    Descreva abaixo a cena ou ativo que você precisa. A IA vai seguir fielmente as {selectedModel.images.length} referências visuais deste modelo.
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
                        <div style={{ borderRadius: 16, border: '1px solid #e6e8e3', background: '#f7f8f5', padding: 18 }}>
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
                        <div style={{ borderRadius: 14, border: '1px solid #f5d0d0', background: '#fef5f5', color: '#9b2c2c', padding: '12px 14px', fontSize: 13 }}>
                          {msg.error}
                        </div>
                      ) : (
                        <div style={{ borderRadius: 16, border: '1px solid #e6e8e3', background: '#fff', overflow: 'hidden', boxShadow: '0 6px 20px rgba(15, 23, 42, 0.05)' }}>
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
            </>
          )}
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
            opacity: !selectedModel ? 0.65 : 1,
            boxShadow: '0 4px 16px rgba(15, 23, 42, 0.05)',
          }}
        >
          <input
            value={draft}
            disabled={!selectedModel}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              selectedModel
                ? `Descreva a imagem para gerar com "${selectedModel.name}"...`
                : 'Crie um Brand Model primeiro para liberar a geração de imagens...'
            }
            style={{ flex: 1, border: 0, outline: 'none', fontSize: 13.5, background: 'transparent', color: '#1b1d1f' }}
          />
          {voice.isSupported && selectedModel && (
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
            disabled={!selectedModel || !draft.trim() || busy}
            aria-label="Gerar imagem"
            style={{
              width: 34,
              height: 34,
              borderRadius: '50%',
              border: 0,
              background: !selectedModel || !draft.trim() || busy ? '#d5d9d2' : '#1c3227',
              color: '#fff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: !selectedModel || !draft.trim() || busy ? 'not-allowed' : 'pointer',
            }}
          >
            {busy ? <Loader2 size={15} className="animate-spin" /> : <ArrowUp size={16} />}
          </button>
        </form>
      </div>

      <BrandModelModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={(created) => {
          setModels((curr) => [created, ...curr])
          setSelectedModelId(created.id)
          if (draft.trim()) {
            const pendingPrompt = draft.trim()
            setDraft('')
            void runGeneration(pendingPrompt, created.id)
          }
        }}
      />
    </div>
  )
}

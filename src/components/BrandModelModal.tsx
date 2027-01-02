import { type FormEvent, useEffect, useRef, useState } from 'react'
import { Check, Folder, Loader2, Sparkles, Trash2, Upload, X } from 'lucide-react'
import { api } from '../services/api'
import { useApp } from '../AppContext'

export interface BrandModelSummary {
  id: string
  name: string
  instructions: string
  brandId: string | null
  brandName: string | null
  images: Array<{ fileKey: string | null; name: string; url: string | null }>
  createdAt: string
}

interface UploadedRefImage {
  id: string
  name: string
  fileKey: string | null
  fileUrl: string | null
  previewUrl: string
}

interface LibraryImageCandidate {
  id: string
  name: string
  folderName: string
  fileKey: string | null
  url: string
}

export function BrandModelModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  onCreated: (model: BrandModelSummary) => void
}) {
  const { brands, notify } = useApp()
  const [name, setName] = useState('')
  const [brandId, setBrandId] = useState<string>(() => brands[0]?.id || '')
  const [instructions, setInstructions] = useState('')
  const [images, setImages] = useState<UploadedRefImage[]>([])
  const [libraryImages, setLibraryImages] = useState<LibraryImageCandidate[]>([])
  const [showLibraryPicker, setShowLibraryPicker] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    let active = true
    api.getBrandKit(brandId || undefined)
      .then((folders) => {
        if (!active) return
        const found: LibraryImageCandidate[] = []
        for (const folder of folders || []) {
          for (const res of folder.resources || []) {
            const ct = String(res.contentType || '').toLowerCase()
            const url = String(res.fileUrl || '')
            const isImg = ct.startsWith('image/') || /\.(png|jpe?g|webp)(\?|$)/i.test(url)
            if (isImg && url) {
              found.push({
                id: res.id,
                name: res.name,
                folderName: folder.name,
                fileKey: (res as any).fileKey || null,
                url,
              })
            }
          }
        }
        setLibraryImages(found)
      })
      .catch(() => {})
    return () => { active = false }
  }, [open, brandId])

  if (!open) return null

  const toggleLibraryImage = (candidate: LibraryImageCandidate) => {
    setError(null)
    setImages((curr) => {
      const exists = curr.some((i) => i.id === `lib:${candidate.id}`)
      if (exists) return curr.filter((i) => i.id !== `lib:${candidate.id}`)
      if (curr.length >= 20) {
        setError('Limite máximo de 20 imagens por Brand Model.')
        return curr
      }
      return [
        ...curr,
        {
          id: `lib:${candidate.id}`,
          name: candidate.name,
          fileKey: candidate.fileKey,
          fileUrl: candidate.fileKey ? null : candidate.url,
          previewUrl: candidate.url,
        },
      ]
    })
  }

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList?.length) return
    const incoming = Array.from(fileList).filter((f) => f.type.startsWith('image/'))
    if (incoming.length === 0) {
      setError('Selecione apenas arquivos de imagem (.jpg, .png ou .webp).')
      return
    }
    const remainingSlots = Math.max(0, 20 - images.length)
    const slice = incoming.slice(0, remainingSlots)
    if (slice.length === 0) {
      setError('Limite máximo de 20 imagens por Brand Model.')
      return
    }
    setError(null)
    setUploading(true)
    try {
      const uploadedList: UploadedRefImage[] = []
      for (const file of slice) {
        const previewUrl = URL.createObjectURL(file)
        const uploaded = await api.uploadFile(file, 'brand-kit')
        uploadedList.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          fileKey: uploaded.fileKey,
          fileUrl: null,
          previewUrl,
        })
      }
      setImages((curr) => [...curr, ...uploadedList])
    } catch (err: any) {
      setError(err?.message || 'Não foi possível enviar uma ou mais imagens.')
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (name.trim().length < 2) {
      setError('Dê um nome para o Brand Model (ex.: Fotografia de produto).')
      return
    }
    if (images.length < 3) {
      setError('Envie pelo menos 3 imagens consistentes da marca para criar o Brand Model.')
      return
    }
    setError(null)
    setSaving(true)
    try {
      const created = await api.createBrandModel({
        name: name.trim(),
        instructions: instructions.trim(),
        brandId: brandId || brands[0]?.id || null,
        images: images.map((img) => ({
          fileKey: img.fileKey,
          fileUrl: img.fileUrl,
          name: img.name,
        })),
      })
      notify(`Brand Model "${created.name}" criado com sucesso!`)
      setName('')
      setInstructions('')
      setImages([])
      onCreated(created)
      onClose()
    } catch (err: any) {
      setError(err?.message || 'Não foi possível criar o Brand Model.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Criar Brand Model"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10050,
        background: 'rgba(16, 29, 23, 0.56)',
        backdropFilter: 'blur(4px)',
        display: 'grid',
        placeItems: 'center',
        padding: 20,
      }}
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        style={{
          width: '100%',
          maxWidth: 620,
          maxHeight: '90vh',
          overflowY: 'auto',
          borderRadius: 18,
          background: '#ffffff',
          border: '1px solid #e4e7e0',
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.22)',
          padding: 24,
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                background: '#edf5e4',
                color: '#3f6a29',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Sparkles size={17} />
            </span>
            <div>
              <h2 style={{ margin: 0, fontSize: 17, fontWeight: 600, color: '#1b1d1f' }}>Criar Brand Model</h2>
              <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#6b726d' }}>
                Selecione de 3 a 20 imagens consistentes da marca para treinar o estilo visual.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            style={{
              width: 32,
              height: 32,
              borderRadius: '50%',
              border: 0,
              background: '#f3f5f2',
              color: '#484b4b',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: brands.length > 1 ? '1fr 190px' : '1fr', gap: 12 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, fontWeight: 600, color: '#2b302c' }}>
            Nome do modelo *
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Fotografia de produto, Editorial, Ilustrações"
              style={{
                height: 40,
                padding: '0 12px',
                borderRadius: 10,
                border: '1px solid #dce0d8',
                fontSize: 13.5,
                outline: 'none',
              }}
            />
          </label>
          {brands.length > 1 && (
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, fontWeight: 600, color: '#2b302c' }}>
              Marca
              <select
                value={brandId || brands[0]?.id || ''}
                onChange={(e) => setBrandId(e.target.value)}
                style={{
                  height: 40,
                  padding: '0 10px',
                  borderRadius: 10,
                  border: '1px solid #dce0d8',
                  fontSize: 13,
                  background: '#fff',
                }}
              >
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, fontWeight: 600, color: '#2b302c' }}>
          Instruções de estilo visual
          <textarea
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            rows={3}
            placeholder="Descreva iluminação, paleta, enquadramento e o que evitar (ex.: luz natural quente, fundo limpo, sem elementos genéricos)..."
            style={{
              padding: '10px 12px',
              borderRadius: 10,
              border: '1px solid #dce0d8',
              fontSize: 13,
              resize: 'vertical',
              outline: 'none',
              fontFamily: 'inherit',
            }}
          />
        </label>

        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
            <span style={{ fontSize: 12.5, fontWeight: 600, color: '#2b302c' }}>
              Imagens de referência ({images.length}/20 · mínimo 3)
            </span>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {libraryImages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowLibraryPicker((prev) => !prev)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    height: 32,
                    padding: '0 12px',
                    borderRadius: 999,
                    border: '1px solid #dfe3da',
                    background: showLibraryPicker ? '#edf5e4' : '#fff',
                    color: '#2b302c',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <Folder size={13} /> {showLibraryPicker ? 'Ocultar Biblioteca' : `Escolher da Biblioteca (${libraryImages.length})`}
                </button>
              )}
              <button
                type="button"
                disabled={uploading || images.length >= 20}
                onClick={() => fileInputRef.current?.click()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  height: 32,
                  padding: '0 12px',
                  borderRadius: 999,
                  border: '1px solid #d5dcc9',
                  background: '#f6f9f0',
                  color: '#3f5a25',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {uploading ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                {uploading ? 'Enviando...' : 'Enviar imagens'}
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              style={{ display: 'none' }}
              onChange={(e) => void handleFiles(e.target.files)}
            />
          </div>

          {showLibraryPicker && libraryImages.length > 0 && (
            <div
              style={{
                marginBottom: 12,
                padding: 10,
                borderRadius: 12,
                border: '1px solid #e4e7e0',
                background: '#f9faf7',
                maxHeight: 190,
                overflowY: 'auto',
              }}
            >
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(74px, 1fr))', gap: 8 }}>
                {libraryImages.map((cand) => {
                  const selected = images.some((i) => i.id === `lib:${cand.id}`)
                  return (
                    <button
                      key={cand.id}
                      type="button"
                      onClick={() => toggleLibraryImage(cand)}
                      title={`${cand.name} (${cand.folderName})`}
                      style={{
                        position: 'relative',
                        aspectRatio: '1 / 1',
                        padding: 0,
                        borderRadius: 9,
                        overflow: 'hidden',
                        border: selected ? '2px solid #3f6a29' : '1px solid #dfe3da',
                        background: '#fff',
                        cursor: 'pointer',
                      }}
                    >
                      <img src={cand.url} alt={cand.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      {selected && (
                        <span
                          style={{
                            position: 'absolute',
                            top: 4,
                            right: 4,
                            width: 18,
                            height: 18,
                            borderRadius: '50%',
                            background: '#3f6a29',
                            color: '#fff',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Check size={11} />
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {images.length === 0 ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              style={{
                width: '100%',
                minHeight: 128,
                borderRadius: 12,
                border: '1.5px dashed #cfd6c5',
                background: '#fafbf8',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                color: '#5f6a5b',
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              <Upload size={20} />
              <strong>Clique para enviar imagens próprias da marca</strong>
              <span style={{ fontSize: 11.5, color: '#838b81' }}>JPG, PNG ou WebP · evite imagens genéricas de banco</span>
            </button>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(88px, 1fr))', gap: 8 }}>
              {images.map((img) => (
                <div
                  key={img.id}
                  style={{
                    position: 'relative',
                    aspectRatio: '1 / 1',
                    borderRadius: 10,
                    overflow: 'hidden',
                    border: '1px solid #e4e7e0',
                    background: '#f5f6f3',
                  }}
                >
                  <img src={img.previewUrl} alt={img.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  <button
                    type="button"
                    onClick={() => setImages((curr) => curr.filter((i) => i.id !== img.id))}
                    aria-label="Remover imagem"
                    style={{
                      position: 'absolute',
                      top: 4,
                      right: 4,
                      width: 22,
                      height: 22,
                      borderRadius: '50%',
                      border: 0,
                      background: 'rgba(0,0,0,0.65)',
                      color: '#fff',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {error && (
          <div style={{ borderRadius: 10, background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '10px 12px', fontSize: 12.5 }}>
            {error}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, paddingTop: 4 }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              height: 38,
              padding: '0 16px',
              borderRadius: 999,
              border: '1px solid #dce0d8',
              background: '#fff',
              color: '#2b302c',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving || uploading || images.length < 3 || name.trim().length < 2}
            style={{
              height: 38,
              padding: '0 18px',
              borderRadius: 999,
              border: 0,
              background: saving || uploading || images.length < 3 || name.trim().length < 2 ? '#c5ccc1' : '#1c3227',
              color: '#fff',
              fontSize: 13,
              fontWeight: 600,
              cursor: saving || uploading || images.length < 3 || name.trim().length < 2 ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            {saving && <Loader2 size={14} className="animate-spin" />}
            {saving ? 'Criando...' : 'Criar Brand Model'}
          </button>
        </div>
      </form>
    </div>
  )
}

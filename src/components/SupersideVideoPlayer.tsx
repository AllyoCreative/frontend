import { useEffect, useRef, useState } from 'react'
import { Info, Pause, Play, Repeat, Volume2, VolumeX } from 'lucide-react'

const PLAYBACK_RATES = [1, 1.25, 1.5, 2, 0.5]

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const total = Math.floor(seconds)
  const mins = Math.floor(total / 60)
  const secs = total % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

export function SupersideVideoPlayer({
  src,
  title,
  poster,
  onDimensions,
}: {
  src: string
  title: string
  poster?: string
  onDimensions?: (width: number, height: number) => void
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [loop, setLoop] = useState(false)
  const [rateIndex, setRateIndex] = useState(0)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [dimensions, setDimensions] = useState<{ w: number; h: number } | null>(null)
  const [infoOpen, setInfoOpen] = useState(false)

  const rate = PLAYBACK_RATES[rateIndex]

  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    el.playbackRate = rate
  }, [rate])

  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    el.loop = loop
  }, [loop])

  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    el.muted = muted
  }, [muted])

  const togglePlay = () => {
    const el = videoRef.current
    if (!el) return
    if (el.paused) {
      void el.play().catch(() => {})
    } else {
      el.pause()
    }
  }

  const cycleRate = () => {
    setRateIndex((prev) => (prev + 1) % PLAYBACK_RATES.length)
  }

  const seekTo = (event: React.MouseEvent<HTMLDivElement>) => {
    const el = videoRef.current
    if (!el || !duration) return
    const rect = event.currentTarget.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
    el.currentTime = ratio * duration
    setCurrentTime(el.currentTime)
  }

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0

  return (
    <div
      className="ss-video-card"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="ss-video-card__stage" onClick={togglePlay}>
        <video
          ref={videoRef}
          className="ss-video-card__media"
          src={src}
          poster={poster}
          playsInline
          preload="metadata"
          aria-label={title}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => {
            const el = e.currentTarget
            setDuration(el.duration || 0)
            if (el.videoWidth && el.videoHeight) {
              setDimensions({ w: el.videoWidth, h: el.videoHeight })
              onDimensions?.(el.videoWidth, el.videoHeight)
            }
          }}
        />
      </div>

      <div className="ss-video-card__controls">
        <div
          className="ss-video-card__scrubber"
          role="slider"
          aria-label="Progresso do vídeo"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(currentTime)}
          tabIndex={0}
          onClick={seekTo}
        >
          <div className="ss-video-card__scrubber-fill" style={{ width: `${progress}%` }} />
        </div>

        <div className="ss-video-card__bar">
          <div className="ss-video-card__left">
            <button
              type="button"
              className="ss-video-card__btn ss-video-card__btn--play"
              onClick={togglePlay}
              aria-label={playing ? 'Pausar vídeo' : 'Reproduzir vídeo'}
              title={playing ? 'Pausar' : 'Reproduzir'}
            >
              {playing ? <Pause size={13} /> : <Play size={13} />}
            </button>

            <button
              type="button"
              className="ss-video-card__btn ss-video-card__btn--rate"
              onClick={cycleRate}
              aria-label={`Velocidade ${rate}x`}
              title="Alterar velocidade de reprodução"
            >
              {rate}×
            </button>

            <button
              type="button"
              className={`ss-video-card__btn${muted ? ' is-active' : ''}`}
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? 'Ativar som' : 'Silenciar'}
              title={muted ? 'Ativar som' : 'Silenciar'}
            >
              {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>

            <button
              type="button"
              className={`ss-video-card__btn${loop ? ' is-active' : ''}`}
              onClick={() => setLoop((l) => !l)}
              aria-label={loop ? 'Desativar repetição' : 'Repetir vídeo'}
              title={loop ? 'Repetição ativada' : 'Repetir vídeo'}
            >
              <Repeat size={14} />
            </button>

            <span className="ss-video-card__time">
              <strong>{formatTime(currentTime)}</strong>
              <span> / {formatTime(duration)}</span>
            </span>
          </div>

          <div className="ss-video-card__right">
            <button
              type="button"
              className={`ss-video-card__btn${infoOpen ? ' is-active' : ''}`}
              onClick={() => setInfoOpen((open) => !open)}
              aria-label="Detalhes do vídeo"
              title="Detalhes do vídeo"
            >
              <Info size={15} />
            </button>

            {infoOpen && (
              <div className="ss-video-card__info-pop" role="dialog" aria-label="Informações do vídeo">
                <strong>{title}</strong>
                {dimensions && (
                  <span>Resolução: {dimensions.w} × {dimensions.h}px</span>
                )}
                <span>Duração: {formatTime(duration)}</span>
                <span>Velocidade: {rate}×</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

import { useState } from 'react'
import { resolveStorageUrl } from '../services/api'
import { formatRoleLabel } from '../utils/roleLabels'

export interface ChannelParticipant {
  id: string
  name: string
  role?: string | null
  initials?: string | null
  avatarUrl?: string | null
}

const AVATAR_TONES = [
  { bg: '#fde8e8', fg: '#9b1c1c' },
  { bg: '#e6f4ea', fg: '#1b4332' },
  { bg: '#e8eefc', fg: '#1e3a8a' },
  { bg: '#fef3c7', fg: '#92400e' },
  { bg: '#f3e8ff', fg: '#6b21a8' },
]

function initialsOf(name: string, explicit?: string | null): string {
  if (explicit && explicit.trim()) return explicit.trim().slice(0, 2).toUpperCase()
  const parts = (name || 'AL').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase()
}

function localTimeLabel(): string {
  try {
    return `${new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(new Date())} horário local`
  } catch {
    return ''
  }
}

export function ChannelAvatarStack({
  participants,
  maxVisible = 5,
}: {
  participants: ChannelParticipant[]
  maxVisible?: number
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)

  if (!participants.length) return null
  const visible = participants.slice(0, maxVisible)
  const overflow = participants.length - visible.length
  const hovered = hoveredIdx != null ? visible[hoveredIdx] : null
  const hoveredTone = hoveredIdx != null ? AVATAR_TONES[hoveredIdx % AVATAR_TONES.length] : AVATAR_TONES[0]
  const hoveredSrc = hovered?.avatarUrl ? resolveStorageUrl(hovered.avatarUrl) : ''

  return (
    <div
      style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}
      onMouseLeave={() => setHoveredIdx(null)}
    >
      <div style={{ display: 'inline-flex', alignItems: 'center' }}>
        {visible.map((person, idx) => {
          const tone = AVATAR_TONES[idx % AVATAR_TONES.length]
          const src = person.avatarUrl ? resolveStorageUrl(person.avatarUrl) : ''
          const isActive = hoveredIdx === idx
          return (
            <button
              key={person.id}
              type="button"
              onMouseEnter={() => setHoveredIdx(idx)}
              onFocus={() => setHoveredIdx(idx)}
              onBlur={() => setHoveredIdx(null)}
              aria-label={`${person.name}${person.role ? ` — ${formatRoleLabel(person.role)}` : ''}`}
              style={{
                position: 'relative',
                zIndex: isActive ? 20 : visible.length - idx,
                marginLeft: idx === 0 ? 0 : -7,
                width: 28,
                height: 28,
                padding: 0,
                borderRadius: '50%',
                border: '2px solid #ffffff',
                background: tone.bg,
                color: tone.fg,
                fontSize: 10.5,
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                cursor: 'pointer',
                transform: isActive ? 'translateY(-1px) scale(1.06)' : 'none',
                transition: 'transform 140ms ease',
                boxShadow: isActive ? '0 3px 10px rgba(0,0,0,0.14)' : 'none',
              }}
            >
              {src ? (
                <img
                  src={src}
                  alt={person.name}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              ) : (
                initialsOf(person.name, person.initials)
              )}
            </button>
          )
        })}
        {overflow > 0 && (
          <span
            style={{
              position: 'relative',
              zIndex: 0,
              marginLeft: -7,
              width: 28,
              height: 28,
              borderRadius: '50%',
              border: '2px solid #ffffff',
              background: '#eef0ed',
              color: '#474c49',
              fontSize: 10,
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            +{overflow}
          </span>
        )}
      </div>

      {hovered && (
        <div
          role="tooltip"
          style={{
            position: 'absolute',
            top: 'calc(100% + 10px)',
            right: 0,
            zIndex: 80,
            minWidth: 268,
            maxWidth: 320,
            padding: '16px 20px',
            borderRadius: 18,
            background: '#ffffff',
            border: '1px solid rgba(27, 29, 31, 0.08)',
            boxShadow: '0 14px 36px rgba(15, 23, 42, 0.14)',
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              width: 60,
              height: 60,
              borderRadius: '50%',
              background: hoveredTone.bg,
              color: hoveredTone.fg,
              fontSize: 20,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              flexShrink: 0,
            }}
          >
            {hoveredSrc ? (
              <img
                src={hoveredSrc}
                alt={hovered.name}
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            ) : (
              initialsOf(hovered.name, hovered.initials)
            )}
          </div>
          <div style={{ minWidth: 0 }}>
            <strong
              style={{
                display: 'block',
                fontSize: 15.5,
                fontWeight: 600,
                color: '#1b1d1f',
                lineHeight: 1.25,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {hovered.name}
            </strong>
            <span
              style={{
                display: 'block',
                marginTop: 3,
                fontSize: 13,
                color: '#585a58',
                lineHeight: 1.3,
              }}
            >
              {formatRoleLabel(hovered.role, undefined, 'Equipe Allyo')}
            </span>
            <span
              style={{
                display: 'block',
                marginTop: 3,
                fontSize: 12,
                color: '#7a7e7b',
                lineHeight: 1.3,
              }}
            >
              {localTimeLabel()}
            </span>
          </div>
        </div>
      )}
    </div>
  )
}

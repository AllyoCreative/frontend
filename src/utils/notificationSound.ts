const MUTE_KEY = 'allyo-space:notif-sound-muted'
const SOUND_URL = '/sounds/notification.mp3'
const COOLDOWN_MS = 1800

let audioEl: HTMLAudioElement | null = null
let lastPlayedAt = 0

function getAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null
  if (!audioEl) {
    audioEl = new Audio(SOUND_URL)
    audioEl.preload = 'auto'
    audioEl.volume = 0.45
  }
  return audioEl
}

export function isNotificationSoundMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1'
  } catch {
    return false
  }
}

export function setNotificationSoundMuted(muted: boolean): void {
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0')
  } catch {
    // ignore storage quota errors
  }
}

export function playNotificationSound(force = false): void {
  if (typeof window === 'undefined') return
  if (!force && isNotificationSoundMuted()) return
  const now = Date.now()
  if (!force && now - lastPlayedAt < COOLDOWN_MS) return
  const el = getAudio()
  if (!el) return
  lastPlayedAt = now
  try {
    el.currentTime = 0
    void el.play().catch(() => {
      // Browser blocked autoplay before user interaction — ignore silently
    })
  } catch {
    // ignore
  }
}

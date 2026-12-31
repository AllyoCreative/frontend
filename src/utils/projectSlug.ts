/**
 * Deterministic 6-digit numeric public ID for a project (shared algorithm with Ops).
 * Keeps URLs clean (`/projetos/574100`) while backend API calls continue using the internal UUID.
 */
export function toSixDigitProjectId(rawId: string): string {
  const trimmed = String(rawId || '').trim()
  if (!trimmed) return ''
  if (/^\d{6}$/.test(trimmed)) return trimmed
  const digitsOnly = trimmed.replace(/\D/g, '')
  let hash = 2166136261
  for (let i = 0; i < trimmed.length; i += 1) {
    hash ^= trimmed.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  const num = 100000 + (Math.abs(hash) % 900000)
  return String(digitsOnly.length === 6 ? digitsOnly : num)
}

export function projectPath(projectId: string, subPath?: string): string {
  const slug = toSixDigitProjectId(projectId)
  if (!subPath) return `/projetos/${slug}`
  return `/projetos/${slug}/${subPath.replace(/^\/+/, '')}`
}

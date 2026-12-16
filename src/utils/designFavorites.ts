export function designFavoriteKey(designId: string | number, workspaceId?: string, userId?: string) {
  return workspaceId && userId ? `allyo:design-favorite:${workspaceId}:${userId}:${designId}` : null
}

export function readDesignFavorite(key: string | null) {
  if (!key) return undefined
  try {
    const value = localStorage.getItem(key)
    if (value === 'true') return true
    if (value === 'false') return false
  } catch {
    return undefined
  }
  return undefined
}

const fieldLabels: Record<string, string> = {
  title: 'Título',
  headline: 'Título',
  body: 'Texto',
  cta: 'CTA',
  hashtags: 'Hashtags',
  notes: 'Orientações complementares',
}

const ALLOWED_TAGS = new Set([
  'a', 'b', 'blockquote', 'br', 'code', 'div', 'em', 'h1', 'h2', 'h3',
  'hr', 'i', 'li', 'ol', 'p', 'pre', 's', 'span', 'strike', 'strong', 'u', 'ul',
])
const DROP_WITH_CONTENT = new Set(['audio', 'embed', 'iframe', 'object', 'script', 'style', 'svg', 'video'])

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')

const safeStyle = (value: string): string =>
  value
    .split(';')
    .map((d) => d.trim())
    .filter(Boolean)
    .map((d) => {
      const sep = d.indexOf(':')
      if (sep < 0) return ''
      const prop = d.slice(0, sep).trim().toLowerCase()
      const val = d.slice(sep + 1).trim()
      if (prop === 'text-align' && /^(left|center|right|justify)$/i.test(val)) return `${prop}: ${val}`
      if (prop === 'color' && /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|[a-z]+)$/i.test(val)) return `${prop}: ${val}`
      if (prop === 'background-color' && /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|[a-z]+)$/i.test(val)) return `${prop}: ${val}`
      return ''
    })
    .filter(Boolean)
    .join('; ')

const isSafeLink = (value: string): boolean => {
  const n = value.trim().toLowerCase()
  return n.startsWith('https://') || n.startsWith('http://') || n.startsWith('mailto:')
}

export function sanitizeCopyHtml(html: string): string {
  if (!html) return ''
  if (typeof DOMParser === 'undefined') return escapeHtml(html).replace(/\r?\n/g, '<br>')

  const parsed = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html')
  const elements = Array.from(parsed.body.querySelectorAll('*')).reverse()

  elements.forEach((el) => {
    const tag = el.tagName.toLowerCase()
    if (DROP_WITH_CONTENT.has(tag)) {
      el.remove()
      return
    }
    if (!ALLOWED_TAGS.has(tag)) {
      el.replaceWith(...Array.from(el.childNodes))
      return
    }
    Array.from(el.attributes).forEach((attr) => {
      const name = attr.name.toLowerCase()
      if (name === 'style') {
        const cleaned = safeStyle(attr.value)
        if (cleaned) el.setAttribute('style', cleaned)
        else el.removeAttribute(attr.name)
        return
      }
      if (tag === 'a' && name === 'href' && isSafeLink(attr.value)) return
      if (tag === 'a' && name === 'title') return
      el.removeAttribute(attr.name)
    })
    if (tag === 'a') {
      el.setAttribute('target', '_blank')
      el.setAttribute('rel', 'noopener noreferrer')
    }
  })

  return parsed.body.innerHTML
}

function htmlToPreservedText(html: string): string {
  if (!html) return ''
  if (typeof DOMParser === 'undefined') return html.replace(/<[^>]+>/g, '').trim()
  const parsed = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html')
  parsed.body.querySelectorAll('br').forEach((el) => el.replaceWith('\n'))
  parsed.body.querySelectorAll('p,div,h1,h2,h3,li,blockquote,pre').forEach((el) => {
    el.append('\n')
  })
  return (parsed.body.textContent || '')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export type CopyField = { key: string; label: string; text: string; html: string }

export function parseCopyContent(value?: string | null) {
  const source = value?.trim() || ''
  if (!source) {
    return { plainText: '', html: '', fields: [] as CopyField[], wordCount: 0 }
  }

  if (!source.includes('data-allyo-field') || typeof DOMParser === 'undefined') {
    const looksLikeHtml = /<(?:p|div|br|strong|em|ul|ol|li|h[1-3]|blockquote)\b/i.test(source)
    const html = looksLikeHtml ? sanitizeCopyHtml(source) : escapeHtml(source).replace(/\r?\n/g, '<br>')
    const plainText = looksLikeHtml ? htmlToPreservedText(html) : source
    const words = plainText.trim() ? plainText.trim().split(/\s+/).length : 0
    return { plainText, html, fields: [] as CopyField[], wordCount: words }
  }

  const doc = new DOMParser().parseFromString(source, 'text/html')
  const fields = Array.from(doc.querySelectorAll<HTMLElement>('[data-allyo-field]'))
    .map((node) => {
      const key = node.dataset.allyoField || 'content'
      let rawHtml = node.innerHTML
      if (key === 'notes') {
        rawHtml = rawHtml
          .replace(/^\s*<strong>\s*(?:Orientações complementares|Notas e referências)\s*<\/strong>\s*(?:<br\s*\/?>)?\s*/i, '')
          .trim()
      }
      const html = sanitizeCopyHtml(rawHtml)
      const text = htmlToPreservedText(html)
      return { key, label: fieldLabels[key] || 'Conteúdo', text, html }
    })
    .filter((field) => field.text)

  const plainText = fields.map((field) => field.text).join('\n\n')
  const html = fields.map((field) => field.html).join('<br><br>')
  const wordCount = plainText.trim() ? plainText.trim().split(/\s+/).length : 0
  return { plainText, html, fields, wordCount }
}

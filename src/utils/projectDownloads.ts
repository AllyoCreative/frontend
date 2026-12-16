export type ProjectDownload = { name: string; url?: string; text?: string }

async function readDownload(file: ProjectDownload) {
  if (!file.url) return new Blob([file.text || ''], { type: 'text/plain' })
  const response = await fetch(file.url)
  if (!response.ok) throw new Error(`Não foi possível baixar ${file.name}`)
  return response.blob()
}

function saveDownload(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function downloadProjectFile(file: ProjectDownload) {
  saveDownload(file.name, await readDownload(file))
}

const crcTable = Uint32Array.from({ length: 256 }, (_, index) => {
  let crc = index
  for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  return crc
})

function crc32(data: Uint8Array) {
  let crc = 0xffffffff
  for (const byte of data) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 0xff]
  return (crc ^ 0xffffffff) >>> 0
}

export async function downloadProjectArchive(name: string, files: ProjectDownload[]) {
  // The files already use their delivery formats, so the ZIP stores each entry without recompressing it.
  if (!files.length || files.length > 0xffff) throw new Error('Não foi possível montar o pacote de arquivos')
  const encoder = new TextEncoder()
  const entries: BlobPart[] = []
  const directory: ArrayBuffer[] = []
  const filenames = new Set<string>()
  let position = 0
  let directorySize = 0
  for (const file of files) {
    const base = file.name.replace(/[\\/:*?"<>|]/g, '_').replace(/^\.+/, '') || 'Arquivo'
    let uniqueName = base
    for (let suffix = 2; filenames.has(uniqueName); suffix++) {
      const extension = base.lastIndexOf('.')
      uniqueName = extension > 0 ? `${base.slice(0, extension)} (${suffix})${base.slice(extension)}` : `${base} (${suffix})`
    }
    filenames.add(uniqueName)
    const filename = encoder.encode(uniqueName)
    const payload = await (await readDownload(file)).arrayBuffer()
    const size = payload.byteLength
    const crc = crc32(new Uint8Array(payload))
    const local = new ArrayBuffer(30)
    const localHeader = new DataView(local)
    localHeader.setUint32(0, 0x04034b50, true)
    localHeader.setUint16(4, 20, true)
    localHeader.setUint16(6, 0x800, true)
    localHeader.setUint16(12, 0x21, true)
    localHeader.setUint32(14, crc, true)
    localHeader.setUint32(18, size, true)
    localHeader.setUint32(22, size, true)
    localHeader.setUint16(26, filename.length, true)

    const central = new ArrayBuffer(46)
    const centralHeader = new DataView(central)
    centralHeader.setUint32(0, 0x02014b50, true)
    centralHeader.setUint16(4, 20, true)
    centralHeader.setUint16(6, 20, true)
    centralHeader.setUint16(8, 0x800, true)
    centralHeader.setUint16(14, 0x21, true)
    centralHeader.setUint32(16, crc, true)
    centralHeader.setUint32(20, size, true)
    centralHeader.setUint32(24, size, true)
    centralHeader.setUint16(28, filename.length, true)
    centralHeader.setUint32(42, position, true)

    entries.push(local, filename, payload)
    directory.push(central, filename.buffer)
    position += local.byteLength + filename.length + size
    directorySize += central.byteLength + filename.length
    if (position + directorySize + 22 > 0xffffffff) throw new Error('O pacote é grande demais para baixar de uma vez')
  }

  const end = new ArrayBuffer(22)
  const endRecord = new DataView(end)
  endRecord.setUint32(0, 0x06054b50, true)
  endRecord.setUint16(8, files.length, true)
  endRecord.setUint16(10, files.length, true)
  endRecord.setUint32(12, directorySize, true)
  endRecord.setUint32(16, position, true)
  saveDownload(name, new Blob([...entries, ...directory, end], { type: 'application/zip' }))
}

export const CV_FILES = '.pdf,application/pdf,.json,application/json'
const WRONG_FILE = 'Choisissez un PDF ou un fichier CV (.json). Depuis Word : Fichier, Enregistrer sous, PDF.'

type OpenedFile = { text: string; handle: FileSystemFileHandle } | { pdf: ArrayBuffer }

type PickerWindow = Window & {
  showOpenFilePicker?: (options: object) => Promise<FileSystemFileHandle[]>
  showSaveFilePicker?: (options: object) => Promise<FileSystemFileHandle>
}

type Writable = FileSystemFileHandle & { requestPermission?: (options: object) => Promise<string> }

const JSON_FILES = [{ description: 'Profil JSON', accept: { 'application/json': ['.json'] } }]

const ALL_FILES = [
  { description: 'CV (PDF ou JSON)', accept: { 'application/pdf': ['.pdf'], 'application/json': ['.json'] } },
]

export function isPdf(name: string | undefined, text: string): boolean {
  if (text.startsWith('%PDF-')) return true
  if (name && !name.toLowerCase().endsWith('.json') && !text.trimStart().startsWith('{')) throw WRONG_FILE
  return false
}

export function hasDirectAccess(): boolean {
  return typeof (window as PickerWindow).showOpenFilePicker === 'function'
}

export async function pickWithDirectAccess(): Promise<OpenedFile> {
  const [handle] = await (window as PickerWindow).showOpenFilePicker!({ types: ALL_FILES })
  const file = await handle.getFile()
  const text = await file.text()
  if (isPdf(file.name, text)) return { pdf: await file.arrayBuffer() }
  await (handle as Writable).requestPermission?.({ mode: 'readwrite' })
  return { text, handle }
}

export async function pickNewFile(): Promise<FileSystemFileHandle> {
  return (window as PickerWindow).showSaveFilePicker!({ suggestedName: 'mon-cv.json', types: JSON_FILES })
}

export async function readFile(handle: FileSystemFileHandle): Promise<string> {
  return (await handle.getFile()).text()
}

export async function writeFile(handle: FileSystemFileHandle, text: string): Promise<void> {
  const writable = await handle.createWritable()
  await writable.write(text)
  await writable.close()
}

export function watch(
  handle: FileSystemFileHandle,
  onChange: (text: string) => void,
  onError: (message: string) => void,
): () => void {
  let last: number | null = null
  handle.getFile().then((file) => (last ??= file.lastModified))
  const timer = setInterval(async () => {
    try {
      const file = await handle.getFile()
      if (last !== null && file.lastModified !== last) onChange(await file.text())
      last = file.lastModified
    } catch {
      onError("Votre fichier CV n'est plus lisible (déplacé ou supprimé ?) : rouvrez-le avec « Ouvrir mon CV ».")
    }
  }, 1000)
  return () => clearInterval(timer)
}

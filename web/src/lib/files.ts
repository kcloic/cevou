export type OpenedFile = { text: string; handle: FileSystemFileHandle | null }

type PickerWindow = Window & {
  showOpenFilePicker?: (options: object) => Promise<FileSystemFileHandle[]>
  showSaveFilePicker?: (options: object) => Promise<FileSystemFileHandle>
}

type Writable = FileSystemFileHandle & { requestPermission?: (options: object) => Promise<string> }

const JSON_FILES = [{ description: 'Profil JSON', accept: { 'application/json': ['.json'] } }]

export function hasDirectAccess(): boolean {
  return typeof (window as PickerWindow).showOpenFilePicker === 'function'
}

export async function pickWithDirectAccess(): Promise<OpenedFile> {
  const [handle] = await (window as PickerWindow).showOpenFilePicker!({ types: JSON_FILES })
  await (handle as Writable).requestPermission?.({ mode: 'readwrite' })
  return { text: await (await handle.getFile()).text(), handle }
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

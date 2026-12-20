export type OpenedFile = { text: string; handle: FileSystemFileHandle | null }

type PickerWindow = Window & {
  showOpenFilePicker?: (options: object) => Promise<FileSystemFileHandle[]>
}

export function hasDirectAccess(): boolean {
  return typeof (window as PickerWindow).showOpenFilePicker === 'function'
}

export async function pickWithDirectAccess(): Promise<OpenedFile> {
  const [handle] = await (window as PickerWindow).showOpenFilePicker!({
    types: [{ description: 'Profil JSON', accept: { 'application/json': ['.json'] } }],
  })
  return { text: await (await handle.getFile()).text(), handle }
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
      onError("Le profil n'est plus lisible (déplacé ou supprimé ?) : rouvrez-le avec « Ouvrir mon profil ».")
    }
  }, 1000)
  return () => clearInterval(timer)
}

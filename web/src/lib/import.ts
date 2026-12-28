type Imported = { profile: string; leftovers: string[] }

type Reply = { ready?: true; result?: Imported; error?: string }

const NOT_STARTED = "Le lecteur de PDF n'a pas pu démarrer. Enregistrez votre CV, rechargez la page, puis réessayez."
const UNREADABLE = "Ce PDF n'a pas pu être lu."
const MAX_READING_MS = 10_000

export function importPdf(bytes: ArrayBuffer): Promise<Imported> {
  const worker = new Worker(new URL('./import.worker.ts', import.meta.url), { type: 'module' })
  let timer: ReturnType<typeof setTimeout> | undefined
  let failure = NOT_STARTED
  return new Promise<Imported>((resolve, reject) => {
    worker.onerror = (e) => {
      e.preventDefault()
      reject(failure)
    }
    worker.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (data.ready) {
        failure = UNREADABLE
        timer = setTimeout(() => reject(UNREADABLE), MAX_READING_MS)
        worker.postMessage(bytes, [bytes])
      } else if (data.result) resolve(data.result)
      else reject(data.error ?? failure)
    }
  }).finally(() => {
    clearTimeout(timer)
    worker.terminate()
  })
}

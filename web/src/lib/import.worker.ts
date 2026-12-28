import { core, ready } from './core'

self.onmessage = ({ data }: MessageEvent<ArrayBuffer>) => {
  try {
    self.postMessage({ result: core.importPdf(new Uint8Array(data)) })
  } catch (e) {
    self.postMessage({ error: typeof e === 'string' ? e : undefined })
  }
}

try {
  await ready()
  self.postMessage({ ready: true })
} catch {
  self.postMessage({})
}

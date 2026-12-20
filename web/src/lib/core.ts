import init, * as wasm from '../wasm/cv_wasm'

export type VersionChoice = { id: string; template: string }
export type TemplateChoice = { id: string; name: string }
export type ProfileInfo = { versions: VersionChoice[]; templates: TemplateChoice[]; photo: string | null }
export type Photo = { bytes: Uint8Array; extension: string }

export async function ready(): Promise<void> {
  await init()
}

export const core = {
  example: (): string => wasm.example(),
  profile: (json: string): ProfileInfo => wasm.profile(json),
  preview: (json: string, version: string, template: string, photo: Photo | null): string[] =>
    wasm.preview(json, version, template, photo?.bytes, photo?.extension),
  exportPdf: (json: string, version: string, template: string, photo: Photo | null): Uint8Array =>
    wasm.exportPdf(json, version, template, photo?.bytes, photo?.extension),
  fileName: (json: string, version: string): string => wasm.fileName(json, version),
}

import init, * as wasm from '../wasm/cv_wasm'

export type VersionChoice = { id: string; name: string; template: string }
export type TemplateChoice = { id: string; name: string }
export type ProfileInfo = { versions: VersionChoice[]; templates: TemplateChoice[]; photo: string | null }
export type SoftSkills = { found: { label: string; chosen: boolean }[]; total: number; typed: string[]; own: boolean }
export type Photo = { bytes: Uint8Array; extension: string }

export async function ready(): Promise<void> {
  await init()
}

export const core = {
  importPdf: (bytes: Uint8Array): { profile: string; leftovers: string[] } => JSON.parse(wasm.importPdf(bytes)),
  example: (): string => wasm.example(),
  profile: (json: string): ProfileInfo => wasm.profile(json),
  preview: (json: string, version: string, template: string, photo: Photo | null): string[] =>
    wasm.preview(json, version, template, photo?.bytes, photo?.extension),
  exportPdf: (json: string, version: string, template: string, photo: Photo | null): Uint8Array =>
    wasm.exportPdf(json, version, template, photo?.bytes, photo?.extension),
  fileName: (json: string, version: string): string => wasm.fileName(json, version),
  withIds: (json: string): string => wasm.withIds(json),
  nameParts: (json: string): string[] => wasm.nameParts(json),
  languageNames: (): string[] => wasm.languageNames(),
  canonicalLanguage: (name: string): string | undefined => wasm.canonicalLanguage(name),
  emptyProfile: (): string => wasm.emptyProfile(),
  normalize: (json: string): string => wasm.normalize(json),
  summaryOf: (json: string, version: string): string | null => wasm.summaryOf(json, version) ?? null,
  addEntry: (json: string, version: string, section: string): string => wasm.addEntry(json, version, section),
  missingFrom: (json: string, section: string, id: string): string[] => wasm.missingFrom(json, section, id),
  usedBy: (json: string, section: string, id: string): string[] => wasm.usedBy(json, section, id),
  removeEntry: (json: string, section: string, index: number): string => wasm.removeEntry(json, section, index),
  setBullets: (json: string, section: string, index: number, order: number[]): string =>
    wasm.setBullets(json, section, index, new Uint32Array(order)),
  versionId: (json: string, name: string, current: string | null): string =>
    wasm.versionId(json, name, current ?? undefined),
  addVersion: (json: string, from: string, name: string): string => wasm.addVersion(json, from, name),
  renameVersion: (json: string, id: string, name: string): string => wasm.renameVersion(json, id, name),
  heirsOf: (json: string, id: string): string[] => wasm.heirsOf(json, id),
  removeVersion: (json: string, id: string): string => wasm.removeVersion(json, id),
  baseChoices: (json: string, id: string): string[] => wasm.baseChoices(json, id),
  suggestVersion: (json: string, version: string, name: string, offer: string): string =>
    wasm.suggestVersion(json, version, name, offer),
  searchJobs: (query: string): string => wasm.searchJobs(query),
  jobsOf: (json: string, version: string): string => wasm.jobsOf(json, version),
  setJobs: (json: string, version: string, codes: string[] | null, everywhere: boolean): string =>
    wasm.setJobs(json, version, codes ?? undefined, everywhere),
  coverageOf: (json: string, version: string, offer: string): string => wasm.coverageOf(json, version, offer),
  offerMarks: (json: string, version: string, offer: string): string => wasm.offerMarks(json, version, offer),
  addSkill: (json: string, group: number, label: string): string => wasm.addSkill(json, group, label),
  softSkills: (json: string, query: string): SoftSkills => JSON.parse(wasm.softSkills(json, query)),
  addSoftSkills: (json: string, labels: string[]): string => wasm.addSoftSkills(json, labels),
  removeSoftSkill: (json: string, label: string): string => wasm.removeSoftSkill(json, label),
  setVersionField: (json: string, version: string, key: string, value: string | null): string =>
    wasm.setVersionField(json, version, key, value ?? undefined),
  newSummary: (json: string, version: string): string => wasm.newSummary(json, version),
  contentOf: (json: string, version: string, section: string): string => wasm.contentOf(json, version, section),
  toggleEntry: (json: string, version: string, section: string, id: string): string =>
    wasm.toggleEntry(json, version, section, id),
  moveShown: (json: string, version: string, section: string, id: string, by: number): string =>
    wasm.moveShown(json, version, section, id, by),
  toggleBullet: (json: string, version: string, section: string, id: string, bullet: number): string =>
    wasm.toggleBullet(json, version, section, id, bullet),
  resetContent: (json: string, version: string, section: string): string => wasm.resetContent(json, version, section),
  settingsOf: (json: string, version: string): string => wasm.settingsOf(json, version),
  setSetting: (json: string, version: string, key: string, value: string | null, everywhere: boolean): string =>
    wasm.setSetting(json, version, key, value ?? undefined, everywhere),
  palette: (): [string, string][] => JSON.parse(wasm.palette()),
  defaultTitles: (): Record<string, string> => JSON.parse(wasm.defaultTitles()),
}

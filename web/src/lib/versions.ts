import type { VersionChoice } from './core'

export function mainVersion(versions: VersionChoice[]): VersionChoice {
  return versions.find((v) => v.id === 'default') ?? versions[0]
}

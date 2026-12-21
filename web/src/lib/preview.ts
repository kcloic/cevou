export function svgSource(page: string): string {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(page)
}

export function svgSource(page: string): string {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(page)
}

export function renderInTurn(
  keys: string[],
  render: (key: string) => string,
  done: (key: string, src: string | null) => void,
): () => void {
  let timer: ReturnType<typeof setTimeout>
  const next = (index: number) => {
    if (index === keys.length) return
    timer = setTimeout(() => {
      let src: string | null = null
      try {
        src = svgSource(render(keys[index]))
      } catch {}
      done(keys[index], src)
      next(index + 1)
    })
  }
  next(0)
  return () => clearTimeout(timer)
}

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderInTurn } from './preview'

const KEYS = ['a', 'b', 'c']

describe('miniatures une à une', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('rend la main entre deux ; un échec donne null et n’arrête pas les autres', () => {
    const done: [string, string | null][] = []
    const render = vi.fn((key: string) => {
      if (key === 'b') throw 'Aperçu impossible'
      return `<svg id="${key}"/>`
    })
    renderInTurn(KEYS, render, (key, src) => done.push([key, src && decodeURIComponent(src)]))
    expect(render).not.toHaveBeenCalled()
    for (const count of [1, 2, 3]) {
      vi.advanceTimersToNextTimer()
      expect(render).toHaveBeenCalledTimes(count)
    }
    expect(done.map(([key, src]) => [key, src?.split(',')[1] ?? null])).toEqual([
      ['a', '<svg id="a"/>'],
      ['b', null],
      ['c', '<svg id="c"/>'],
    ])
    expect(vi.getTimerCount()).toBe(0)
  })

  it('arrêté, il ne calcule ni n’affiche plus rien', () => {
    const render = vi.fn(() => '<svg/>')
    const done = vi.fn()
    const stop = renderInTurn(KEYS, render, done)
    vi.advanceTimersToNextTimer()
    stop()
    vi.runAllTimers()
    expect(render).toHaveBeenCalledTimes(1)
    expect(done).toHaveBeenCalledTimes(1)
  })
})

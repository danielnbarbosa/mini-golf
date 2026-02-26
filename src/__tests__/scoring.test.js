import { describe, it, expect, vi } from 'vitest'

// Phaser is browser-only — mock it so we can import the scene modules in Node
vi.mock('phaser', () => ({
  default: { Scene: class {} },
}))

import { getScoreInfo } from '../scenes/HoleCompleteScene.js'
import { getRelative, getRelativeColor } from '../scenes/ScorecardScene.js'

describe('getScoreInfo', () => {
  it('returns Albatross for -3', () => {
    const info = getScoreInfo(0, 3) // 0 - 3 = -3
    expect(info.label).toBe('Albatross!')
    expect(info.color).toBe('#FFD700')
  })

  it('returns Eagle for -2', () => {
    const info = getScoreInfo(1, 3)
    expect(info.label).toBe('Eagle!')
    expect(info.color).toBe('#FFD700')
  })

  it('returns Birdie for -1', () => {
    const info = getScoreInfo(2, 3)
    expect(info.label).toBe('Birdie!')
    expect(info.color).toBe('#66BB6A')
  })

  it('returns Par for even', () => {
    const info = getScoreInfo(3, 3)
    expect(info.label).toBe('Par')
    expect(info.color).toBe('#FFFFFF')
  })

  it('returns Bogey for +1', () => {
    const info = getScoreInfo(4, 3)
    expect(info.label).toBe('Bogey')
    expect(info.color).toBe('#FF8A65')
  })

  it('returns Double Bogey for +2', () => {
    const info = getScoreInfo(5, 3)
    expect(info.label).toBe('Double Bogey')
    expect(info.color).toBe('#EF5350')
  })

  it('returns +N label for anything worse than double bogey', () => {
    const info = getScoreInfo(7, 3) // +4
    expect(info.label).toBe('+4')
    expect(info.color).toBe('#EF5350')
  })

  it('Albatross! also covers anything better than -3', () => {
    // The fallback for diff < -3 returns Albatross
    const info = getScoreInfo(0, 5) // -5
    expect(info.label).toBe('Albatross!')
  })

  it('works with par 4 hole', () => {
    expect(getScoreInfo(3, 4).label).toBe('Birdie!')
    expect(getScoreInfo(4, 4).label).toBe('Par')
    expect(getScoreInfo(5, 4).label).toBe('Bogey')
  })
})

describe('getRelative', () => {
  it('returns "E" for even par', () => {
    expect(getRelative(3, 3)).toBe('E')
    expect(getRelative(4, 4)).toBe('E')
  })

  it('returns negative string for under par', () => {
    expect(getRelative(2, 3)).toBe('-1')
    expect(getRelative(1, 3)).toBe('-2')
    expect(getRelative(1, 4)).toBe('-3')
  })

  it('returns "+N" string for over par', () => {
    expect(getRelative(4, 3)).toBe('+1')
    expect(getRelative(5, 3)).toBe('+2')
    expect(getRelative(9, 3)).toBe('+6')
  })
})

describe('getRelativeColor', () => {
  it('returns gold for under par', () => {
    expect(getRelativeColor(1, 3)).toBe('#FFD700')
    expect(getRelativeColor(2, 3)).toBe('#FFD700')
  })

  it('returns white for even par', () => {
    expect(getRelativeColor(3, 3)).toBe('#FFFFFF')
  })

  it('returns orange for +1 (bogey)', () => {
    expect(getRelativeColor(4, 3)).toBe('#FF8A65')
  })

  it('returns red for +2 or worse', () => {
    expect(getRelativeColor(5, 3)).toBe('#EF5350')
    expect(getRelativeColor(10, 3)).toBe('#EF5350')
  })
})

import { describe, it, expect } from 'vitest'
import { HOLE_SEQUENCE, LEVELS } from '../levels.js'

describe('HOLE_SEQUENCE', () => {
  it('is a non-empty array', () => {
    expect(Array.isArray(HOLE_SEQUENCE)).toBe(true)
    expect(HOLE_SEQUENCE.length).toBeGreaterThan(0)
  })

  it('starts with hole01', () => {
    expect(HOLE_SEQUENCE[0]).toBe('hole01')
  })

  it('contains hole01 and hole02', () => {
    expect(HOLE_SEQUENCE).toContain('hole01')
    expect(HOLE_SEQUENCE).toContain('hole02')
  })
})

describe('LEVELS', () => {
  it('has an entry for every hole in HOLE_SEQUENCE', () => {
    for (const holeId of HOLE_SEQUENCE) {
      expect(LEVELS[holeId], `Missing level data for ${holeId}`).toBeDefined()
    }
  })

  it.each(Object.entries(LEVELS))('%s has required top-level fields', (_, level) => {
    expect(level).toHaveProperty('par')
    expect(level).toHaveProperty('maxStrokes')
    expect(level).toHaveProperty('boundary')
    expect(level).toHaveProperty('tee')
    expect(level).toHaveProperty('cup')
    expect(level).toHaveProperty('obstacles')
  })

  it.each(Object.entries(LEVELS))('%s par and maxStrokes are valid', (_, level) => {
    expect(level.par).toBeGreaterThan(0)
    expect(level.maxStrokes).toBeGreaterThanOrEqual(level.par)
  })

  it.each(Object.entries(LEVELS))('%s boundary has at least 3 [x,y] vertices', (_, level) => {
    expect(level.boundary.length).toBeGreaterThanOrEqual(3)
    for (const vertex of level.boundary) {
      expect(vertex).toHaveLength(2)
      expect(typeof vertex[0]).toBe('number')
      expect(typeof vertex[1]).toBe('number')
    }
  })

  it.each(Object.entries(LEVELS))('%s tee and cup have numeric x/y', (_, level) => {
    expect(typeof level.tee.x).toBe('number')
    expect(typeof level.tee.y).toBe('number')
    expect(typeof level.cup.x).toBe('number')
    expect(typeof level.cup.y).toBe('number')
  })

  it.each(Object.entries(LEVELS))('%s obstacles have required fields', (_, level) => {
    for (const obs of level.obstacles) {
      expect(obs).toHaveProperty('type')
      expect(obs).toHaveProperty('x')
      expect(obs).toHaveProperty('y')
      expect(obs).toHaveProperty('width')
      expect(obs).toHaveProperty('height')
    }
  })

  it('hole01 has correct par and tee/cup positions', () => {
    const h = LEVELS.hole01
    expect(h.par).toBe(3)
    expect(h.tee).toEqual({ x: 300, y: 565 })
    expect(h.cup).toEqual({ x: 760, y: 145 })
  })

  it('hole02 has correct par and tee/cup positions', () => {
    const h = LEVELS.hole02
    expect(h.par).toBe(3)
    expect(h.tee).toEqual({ x: 450, y: 590 })
    expect(h.cup).toEqual({ x: 450, y: 75 })
  })
})

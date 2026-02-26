import { describe, it, expect } from 'vitest'
import { BALL_RADIUS, checkBallSink } from '../helpers/BallManager.js'

// BallManager has no Phaser imports — checkBallSink is pure math.
// checkBallSink needs: ball.body.velocity, ball.visual.{x,y}, levelData.cup

function makeBall(x, y, vx, vy) {
  return {
    body: { velocity: { x: vx, y: vy } },
    visual: { x, y },
  }
}

const CUP = { x: 100, y: 100 }
const levelData = { cup: CUP }
// CUP_SINK_RADIUS = 22, CUP_SINK_SPEED = 3 (from BallManager internals)

describe('BALL_RADIUS', () => {
  it('is 12', () => {
    expect(BALL_RADIUS).toBe(12)
  })
})

describe('checkBallSink', () => {
  it('returns true when ball is within sink radius and moving slowly', () => {
    // dist = 10 (< 22), speed ≈ 0.71 (< 3)
    const ball = makeBall(100, 110, 0.5, 0.5)
    expect(checkBallSink(ball, levelData)).toBe(true)
  })

  it('returns true at exact cup position while stationary', () => {
    const ball = makeBall(100, 100, 0, 0)
    expect(checkBallSink(ball, levelData)).toBe(true)
  })

  it('returns true just inside the sink radius (dist = 21)', () => {
    const ball = makeBall(121, 100, 0, 0) // dist = 21 < 22
    expect(checkBallSink(ball, levelData)).toBe(true)
  })

  it('returns false when ball is too far from cup (dist = 23)', () => {
    const ball = makeBall(123, 100, 0, 0) // dist = 23 > 22
    expect(checkBallSink(ball, levelData)).toBe(false)
  })

  it('returns false when ball is close but moving too fast', () => {
    // dist = 10, speed = √(9+9) ≈ 4.24 > 3
    const ball = makeBall(100, 110, 3, 3)
    expect(checkBallSink(ball, levelData)).toBe(false)
  })

  it('returns false when ball is at exact speed threshold but too far', () => {
    // dist = 50, speed = 2.9
    const ball = makeBall(150, 100, 2.9, 0)
    expect(checkBallSink(ball, levelData)).toBe(false)
  })

  it('returns false when ball is far away and stationary', () => {
    const ball = makeBall(500, 500, 0, 0)
    expect(checkBallSink(ball, levelData)).toBe(false)
  })

  it('uses 2D distance (not just x or y)', () => {
    // Diagonal: dist = √(16² + 16²) ≈ 22.6 > 22 → false
    const ball = makeBall(100 + 16, 100 + 16, 0, 0)
    expect(checkBallSink(ball, levelData)).toBe(false)
  })

  it('uses 2D distance — diagonal inside radius', () => {
    // dist = √(15² + 15²) ≈ 21.2 < 22 → true
    const ball = makeBall(100 + 15, 100 + 15, 0, 0)
    expect(checkBallSink(ball, levelData)).toBe(true)
  })
})

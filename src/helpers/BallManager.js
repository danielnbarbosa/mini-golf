export const BALL_RADIUS = 12
const CUP_SINK_SPEED = 3
const CUP_SINK_RADIUS = 22

export function createBall(scene, levelData) {
  const { tee } = levelData

  // Shadow (drawn before ball so it's behind)
  const shadow = scene.add.arc(tee.x + 3, tee.y + 3, BALL_RADIUS)
  shadow.setFillStyle(0x000000)
  shadow.setAlpha(0.25)
  shadow.setDepth(3)

  // Ball visual with physics body
  const visual = scene.add.arc(tee.x, tee.y, BALL_RADIUS)
  visual.setFillStyle(0xF0F0F0)
  visual.setStrokeStyle(1, 0x999999)
  visual.setDepth(4)

  // Dimples + stripe drawn on a graphics object above the ball
  const dimples = scene.add.graphics()
  dimples.setDepth(5)
  drawBallDecals(dimples, tee.x, tee.y, 0, 0)

  // Highlight: small arc offset up-left to simulate light
  const highlight = scene.add.arc(tee.x - 4, tee.y - 4, 4)
  highlight.setFillStyle(0xFFFFFF)
  highlight.setAlpha(0.7)
  highlight.setDepth(6)

  scene.matter.add.gameObject(visual, {
    shape: { type: 'circle', radius: BALL_RADIUS },
    restitution: 0.85,
    friction: 0.001,
    frictionAir: 0.022,
    frictionStatic: 0,
    label: 'ball',
    mass: 1,
  })

  return {
    body: visual.body,
    visual,
    shadow,
    highlight,
    dimples,
    angle: 0,
    lastTravelAngle: 0,
  }
}

export function drawBallDecals(dimples, x, y, rollAngle, travelAngle) {
  dimples.clear()

  const tCos = Math.cos(travelAngle)
  const tSin = Math.sin(travelAngle)
  const pCos = -tSin  // perpendicular to travel
  const pSin = tCos
  const r = BALL_RADIUS

  // 3 rolling chords at different phases — like latitude lines on a globe
  for (const phase of [0, Math.PI / 3, Math.PI * 2 / 3]) {
    const offset = Math.sin(rollAngle + phase) * r * 0.9
    const halfLen = Math.sqrt(Math.max(0, r * r - offset * offset)) * 0.92
    const alpha = (halfLen / r) * 0.55
    dimples.lineStyle(1.5, 0xAAAAAA, alpha)
    const cx = x + tCos * offset
    const cy = y + tSin * offset
    dimples.lineBetween(
      cx + pCos * halfLen, cy + pSin * halfLen,
      cx - pCos * halfLen, cy - pSin * halfLen
    )
  }

  // Rolling dimples — sweep across the ball surface in the direction of travel
  const dots = [
    { perp: 0, phase: 0 },
    { perp: 5, phase: Math.PI * 0.4 },
    { perp: -5, phase: Math.PI * 0.8 },
    { perp: 3, phase: Math.PI * 1.2 },
    { perp: -3, phase: Math.PI * 1.6 },
    { perp: 7, phase: Math.PI * 0.6 },
    { perp: -7, phase: Math.PI * 1.4 },
  ]
  for (const d of dots) {
    const depth = Math.cos(rollAngle + d.phase)
    if (depth < 0) continue // on the underside — hidden
    const along = Math.sin(rollAngle + d.phase) * r * 0.8
    const dx = x + tCos * along + pCos * d.perp
    const dy = y + tSin * along + pSin * d.perp
    const distSq = (dx - x) * (dx - x) + (dy - y) * (dy - y)
    if (distSq > (r - 2) * (r - 2)) continue // clip to ball edge
    dimples.fillStyle(0x999999, depth * 0.45)
    dimples.fillCircle(dx, dy, 1 + depth * 0.6)
  }
}

export function updateBallVisuals(ball) {
  const bx = ball.visual.x
  const by = ball.visual.y

  const vel = ball.body.velocity
  const speed = Math.sqrt(vel.x * vel.x + vel.y * vel.y)
  ball.angle += speed / BALL_RADIUS
  if (speed > 0.5) ball.lastTravelAngle = Math.atan2(vel.y, vel.x)

  ball.shadow.setPosition(bx + 3, by + 3)
  drawBallDecals(ball.dimples, bx, by, ball.angle, ball.lastTravelAngle)
  ball.highlight.setPosition(bx - 4, by - 4)
}

export function checkBallSink(ball, levelData) {
  const vel = ball.body.velocity
  const speed = Math.sqrt(vel.x * vel.x + vel.y * vel.y)
  const { cup } = levelData
  const dist = Math.sqrt(
    (ball.visual.x - cup.x) ** 2 + (ball.visual.y - cup.y) ** 2
  )
  return dist < CUP_SINK_RADIUS && speed < CUP_SINK_SPEED
}

export function sinkBall(scene, ball, levelData, onComplete) {
  const { cup } = levelData

  // Stop physics
  scene.matter.body.setVelocity(ball.body, { x: 0, y: 0 })
  scene.matter.body.setStatic(ball.body, true)

  // Advance only after BOTH the ball animation and the sink sound finish
  let animDone = false
  let soundDone = false
  const tryAdvance = () => { if (animDone && soundDone) onComplete() }

  scene.sinkSound.once('complete', () => { soundDone = true; tryAdvance() })

  // Animate ball into cup
  scene.tweens.add({
    targets: [ball.visual, ball.shadow, ball.highlight],
    x: cup.x,
    y: cup.y,
    scaleX: 0,
    scaleY: 0,
    alpha: 0,
    duration: 500,
    ease: 'Cubic.easeIn',
    onUpdate: () => { ball.dimples.clear() },
    onComplete: () => { animDone = true; tryAdvance() },
  })
}

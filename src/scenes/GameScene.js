import Phaser from 'phaser'
import { LEVELS, HOLE_SEQUENCE } from '../levels.js'

const BALL_RADIUS = 12
const MAX_DRAG = 200
const MAX_VELOCITY = 15       // px per physics step
const STOP_THRESHOLD = 0.4   // px per step
const CUP_SINK_SPEED = 3     // px per step
const CUP_VISUAL_RADIUS = 14
const CUP_SINK_RADIUS = 22   // ~1 ball-width from center
const WALL_THICKNESS = 20

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene')
  }

  init(data) {
    this.holeIndex = data.holeIndex ?? 0
    this.scores = data.scores ?? []
    this.strokes = 0
    this.isDragging = false
    this.ballStopped = true
    this.ballSunk = false
    this.currentPointer = null
  }

  create() {
    this.levelData = LEVELS[HOLE_SEQUENCE[this.holeIndex]]

    // Audio
    this.setupSounds()
    if (this.holeIndex === 0) {
      const bgMusic = this.sound.get('bgmusic')
      if (bgMusic && !bgMusic.isPlaying) {
        bgMusic.setVolume(0)
        bgMusic.play()
        this.tweens.add({ targets: bgMusic, volume: 0.35, duration: 1000 })
      }
    }

    // Draw course (below everything)
    this.drawCourse()

    // Physics boundary walls
    this.createBoundaryWalls()

    // Obstacles (visual + physics)
    this.createObstacles()

    // Cup visual
    this.drawCup()

    // Ball
    this.createBall()

    // Aim indicator (top layer)
    this.aimGfx = this.add.graphics().setDepth(10)

    // HUD (always on top)
    this.createHUD()

    // Input
    this.input.on('pointerdown', this.onPointerDown, this)
    this.input.on('pointermove', this.onPointerMove, this)
    this.input.on('pointerup', this.onPointerUp, this)

    this.cameras.main.fadeIn(300, 0, 0, 0)

    this.events.on('shutdown', this.cleanup, this)
  }

  cleanup() {
    this.input.off('pointerdown', this.onPointerDown, this)
    this.input.off('pointermove', this.onPointerMove, this)
    this.input.off('pointerup', this.onPointerUp, this)
    if (this.matter && this.matter.world) {
      this.matter.world.off('collisionstart', this._onCollision, this)
    }
  }

  setupSounds() {
    this.shotSound    = this.sound.add('shot_fired',    { volume: 0.8 })
    this.sinkSound    = this.sound.add('ball_sinking',  { volume: 0.9 })
    this.sinkSound.addMarker({ name: 'play', start: 0.5, duration: 2.092 })
    this.rollingSound = this.sound.add('ball_rolling',  { loop: true, volume: 0.25 })

    // Bounce sounds clipped to first ~1 second (first bounce hit only)
    this.wallSound     = this.sound.add('ball_wall',     { volume: 0.7 })
    this.obstacleSound = this.sound.add('ball_obstacle', { volume: 0.7 })
    this.wallSound.addMarker({ name: 'hit', start: 0.3, duration: 1 })
    this.obstacleSound.addMarker({ name: 'hit', start: 0.3, duration: 1 })

    // Debounce: track last bounce time to avoid rapid-fire repeats
    this._lastBounceAt = 0

    this.matter.world.on('collisionstart', this._onCollision, this)
  }

  drawCourse() {
    const { boundary, tee } = this.levelData
    const gfx = this.add.graphics()

    // Fairway fill
    gfx.fillStyle(0x4CAF50)
    gfx.beginPath()
    gfx.moveTo(boundary[0][0], boundary[0][1])
    for (let i = 1; i < boundary.length; i++) {
      gfx.lineTo(boundary[i][0], boundary[i][1])
    }
    gfx.closePath()
    gfx.fillPath()

    // Tee box (lighter green)
    gfx.fillStyle(0x81C784)
    gfx.fillRect(tee.x - 44, tee.y - 44, 88, 88)

    // Border outline
    gfx.lineStyle(8, 0x2E7D32, 1)
    gfx.beginPath()
    gfx.moveTo(boundary[0][0], boundary[0][1])
    for (let i = 1; i < boundary.length; i++) {
      gfx.lineTo(boundary[i][0], boundary[i][1])
    }
    gfx.closePath()
    gfx.strokePath()

    // Inner border highlight
    gfx.lineStyle(3, 0x66BB6A, 0.4)
    gfx.beginPath()
    gfx.moveTo(boundary[0][0], boundary[0][1])
    for (let i = 1; i < boundary.length; i++) {
      gfx.lineTo(boundary[i][0], boundary[i][1])
    }
    gfx.closePath()
    gfx.strokePath()
  }

  createBoundaryWalls() {
    const { boundary } = this.levelData
    const n = boundary.length

    for (let i = 0; i < n; i++) {
      const [x1, y1] = boundary[i]
      const [x2, y2] = boundary[(i + 1) % n]

      const cx = (x1 + x2) / 2
      const cy = (y1 + y2) / 2
      const len = Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2)
      const angle = Math.atan2(y2 - y1, x2 - x1)

      this.matter.add.rectangle(cx, cy, len, WALL_THICKNESS, {
        isStatic: true,
        angle,
        restitution: 0.85,
        friction: 0,
        frictionStatic: 0,
        label: 'wall',
      })
    }
  }

  createObstacles() {
    const { obstacles } = this.levelData
    const gfx = this.add.graphics().setDepth(1)

    for (const obs of obstacles) {
      if (obs.type === 'wall') {
        // Visual
        gfx.fillStyle(0x795548)
        gfx.fillRect(obs.x - obs.width / 2, obs.y - obs.height / 2, obs.width, obs.height)
        gfx.lineStyle(3, 0x4E342E, 1)
        gfx.strokeRect(obs.x - obs.width / 2, obs.y - obs.height / 2, obs.width, obs.height)

        // Physics
        this.matter.add.rectangle(obs.x, obs.y, obs.width, obs.height, {
          isStatic: true,
          restitution: 0.85,
          friction: 0,
          frictionStatic: 0,
          label: 'obstacle',
        })
      }
    }
  }

  drawCup() {
    const { cup } = this.levelData
    const gfx = this.add.graphics().setDepth(2)

    // Shadow
    gfx.fillStyle(0x000000, 0.3)
    gfx.fillCircle(cup.x + 2, cup.y + 2, CUP_VISUAL_RADIUS)

    // Cup hole
    gfx.fillStyle(0x111111)
    gfx.fillCircle(cup.x, cup.y, CUP_VISUAL_RADIUS)

    // Inner rim
    gfx.lineStyle(2, 0x333333)
    gfx.strokeCircle(cup.x, cup.y, CUP_VISUAL_RADIUS)

    // Flag pole
    gfx.lineStyle(2, 0xEEEEEE)
    gfx.beginPath()
    gfx.moveTo(cup.x, cup.y - CUP_VISUAL_RADIUS + 2)
    gfx.lineTo(cup.x, cup.y - CUP_VISUAL_RADIUS - 32)
    gfx.strokePath()

    // Flag
    gfx.fillStyle(0xFF3333)
    gfx.fillTriangle(
      cup.x, cup.y - CUP_VISUAL_RADIUS - 32,
      cup.x + 16, cup.y - CUP_VISUAL_RADIUS - 24,
      cup.x, cup.y - CUP_VISUAL_RADIUS - 16
    )
  }

  createBall() {
    const { tee } = this.levelData

    // Shadow (drawn before ball so it's behind)
    this.ballShadow = this.add.arc(tee.x + 3, tee.y + 3, BALL_RADIUS)
    this.ballShadow.setFillStyle(0x000000)
    this.ballShadow.setAlpha(0.25)
    this.ballShadow.setDepth(3)

    // Ball visual with physics body
    this.ballVisual = this.add.arc(tee.x, tee.y, BALL_RADIUS)
    this.ballVisual.setFillStyle(0xF0F0F0)
    this.ballVisual.setStrokeStyle(1, 0x999999)
    this.ballVisual.setDepth(4)

    // Dimples + stripe drawn on a graphics object above the ball
    this.ballAngle = 0
    this.lastTravelAngle = 0
    this.ballDimples = this.add.graphics()
    this.ballDimples.setDepth(5)
    this._drawBallDecals(tee.x, tee.y, 0, 0)

    // Highlight: small arc offset up-left to simulate light
    this.ballHighlight = this.add.arc(tee.x - 4, tee.y - 4, 4)
    this.ballHighlight.setFillStyle(0xFFFFFF)
    this.ballHighlight.setAlpha(0.7)
    this.ballHighlight.setDepth(6)

    this.matter.add.gameObject(this.ballVisual, {
      shape: { type: 'circle', radius: BALL_RADIUS },
      restitution: 0.85,
      friction: 0.001,
      frictionAir: 0.022,
      frictionStatic: 0,
      label: 'ball',
      mass: 1,
    })

    this.ball = this.ballVisual.body
  }

  _onCollision(event) {
    for (const pair of event.pairs) {
      const la = pair.bodyA.label
      const lb = pair.bodyB.label
      if (la !== 'ball' && lb !== 'ball') continue

      const vel = this.ball.velocity
      const speed = Math.sqrt(vel.x * vel.x + vel.y * vel.y)
      if (speed < 1) continue  // ignore grazing contacts

      const now = this.time.now
      if (now - this._lastBounceAt < 80) continue  // debounce 80ms
      this._lastBounceAt = now

      if (la === 'wall' || lb === 'wall') {
        this.wallSound.play('hit')
      } else if (la === 'obstacle' || lb === 'obstacle') {
        this.obstacleSound.play('hit')
      }
    }
  }

  _drawBallDecals(x, y, rollAngle, travelAngle) {
    this.ballDimples.clear()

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
      this.ballDimples.lineStyle(1.5, 0xAAAAAA, alpha)
      const cx = x + tCos * offset
      const cy = y + tSin * offset
      this.ballDimples.lineBetween(
        cx + pCos * halfLen, cy + pSin * halfLen,
        cx - pCos * halfLen, cy - pSin * halfLen
      )
    }

    // Rolling dimples — sweep across the ball surface in the direction of travel
    const dimples = [
      { perp: 0, phase: 0 },
      { perp: 5, phase: Math.PI * 0.4 },
      { perp: -5, phase: Math.PI * 0.8 },
      { perp: 3, phase: Math.PI * 1.2 },
      { perp: -3, phase: Math.PI * 1.6 },
      { perp: 7, phase: Math.PI * 0.6 },
      { perp: -7, phase: Math.PI * 1.4 },
    ]
    for (const d of dimples) {
      const depth = Math.cos(rollAngle + d.phase)
      if (depth < 0) continue // on the underside — hidden
      const along = Math.sin(rollAngle + d.phase) * r * 0.8
      const dx = x + tCos * along + pCos * d.perp
      const dy = y + tSin * along + pSin * d.perp
      const distSq = (dx - x) * (dx - x) + (dy - y) * (dy - y)
      if (distSq > (r - 2) * (r - 2)) continue // clip to ball edge
      this.ballDimples.fillStyle(0x999999, depth * 0.45)
      this.ballDimples.fillCircle(dx, dy, 1 + depth * 0.6)
    }
  }

  createHUD() {
    const { par, maxStrokes } = this.levelData
    const holeNum = this.holeIndex + 1

    this.hudBg = this.add.rectangle(10, 10, 260, 40, 0x000000, 0.55)
      .setOrigin(0, 0)
      .setDepth(20)

    this.hudText = this.add.text(20, 18, '', {
      fontSize: '18px',
      fontFamily: 'system-ui, Arial, sans-serif',
      color: '#FFFFFF',
      fontStyle: 'bold',
    }).setDepth(20)

    this.updateHUD()
  }

  updateHUD() {
    const { par, maxStrokes } = this.levelData
    const holeNum = this.holeIndex + 1
    this.hudText.setText(`Hole ${holeNum}   Stroke: ${this.strokes} / ${maxStrokes}   Par ${par}`)
    const textWidth = this.hudText.width + 20
    this.hudBg.setSize(Math.max(textWidth + 20, 260), 40)
  }

  onPointerDown(pointer) {
    if (!this.ballStopped || this.ballSunk) return

    const dist = Phaser.Math.Distance.Between(
      pointer.x, pointer.y,
      this.ballVisual.x, this.ballVisual.y
    )

    if (dist < BALL_RADIUS * 3.5) {
      this.isDragging = true
      this.currentPointer = pointer
    }
  }

  onPointerMove(pointer) {
    if (!this.isDragging) return
    this.currentPointer = pointer
    this.updateAimIndicator(pointer)
  }

  onPointerUp(pointer) {
    if (!this.isDragging) return
    this.isDragging = false
    this.aimGfx.clear()
    this.fireShot(pointer)
    this.currentPointer = null
  }

  updateAimIndicator(pointer) {
    const bx = this.ballVisual.x
    const by = this.ballVisual.y
    const dx = pointer.x - bx
    const dy = pointer.y - by
    const rawDist = Math.sqrt(dx * dx + dy * dy)

    if (rawDist < 2) {
      this.aimGfx.clear()
      return
    }

    const dist = Math.min(rawDist, MAX_DRAG)
    const power = dist / MAX_DRAG
    const angle = Math.atan2(dy, dx)
    const shotAngle = angle + Math.PI // opposite direction

    // Arrow length scales with power (20–120px)
    const arrowLen = 20 + power * 100

    // Color: green → yellow → red
    let color
    if (power < 0.4) color = 0x00E676
    else if (power < 0.7) color = 0xFFEA00
    else color = 0xFF1744

    this.aimGfx.clear()

    // Arrow shaft
    this.aimGfx.lineStyle(3, color, 0.9)
    this.aimGfx.beginPath()
    this.aimGfx.moveTo(bx, by)
    this.aimGfx.lineTo(
      bx + Math.cos(shotAngle) * arrowLen,
      by + Math.sin(shotAngle) * arrowLen
    )
    this.aimGfx.strokePath()

    // Arrowhead
    const tipX = bx + Math.cos(shotAngle) * arrowLen
    const tipY = by + Math.sin(shotAngle) * arrowLen
    const headLen = 12
    this.aimGfx.fillStyle(color)
    this.aimGfx.fillTriangle(
      tipX, tipY,
      tipX - headLen * Math.cos(shotAngle - 0.4), tipY - headLen * Math.sin(shotAngle - 0.4),
      tipX - headLen * Math.cos(shotAngle + 0.4), tipY - headLen * Math.sin(shotAngle + 0.4)
    )

    // Drag circle (shows max range)
    if (rawDist > MAX_DRAG) {
      this.aimGfx.lineStyle(1, color, 0.3)
      this.aimGfx.strokeCircle(bx, by, MAX_DRAG)
    }
  }

  fireShot(pointer) {
    const bx = this.ballVisual.x
    const by = this.ballVisual.y
    const dx = pointer.x - bx
    const dy = pointer.y - by
    const rawDist = Math.sqrt(dx * dx + dy * dy)

    if (rawDist < 5) return

    const dist = Math.min(rawDist, MAX_DRAG)
    const power = dist / MAX_DRAG
    const angle = Math.atan2(dy, dx)

    const vx = -Math.cos(angle) * power * MAX_VELOCITY
    const vy = -Math.sin(angle) * power * MAX_VELOCITY

    this.matter.body.setVelocity(this.ball, { x: vx, y: vy })

    this.strokes++
    this.ballStopped = false
    this.updateHUD()

    this.shotSound.play()
    if (!this.rollingSound.isPlaying) this.rollingSound.play()
  }

  checkBallState() {
    const vel = this.ball.velocity
    const speed = Math.sqrt(vel.x * vel.x + vel.y * vel.y)

    // Always check cup proximity when ball is moving
    if (!this.ballStopped) {
      const { cup } = this.levelData
      const dist = Phaser.Math.Distance.Between(
        this.ballVisual.x, this.ballVisual.y,
        cup.x, cup.y
      )
      if (dist < CUP_SINK_RADIUS && speed < CUP_SINK_SPEED) {
        this.sinkBall()
        return
      }
    }

    // Check if ball has come to rest
    if (!this.ballStopped && speed < STOP_THRESHOLD) {
      this.matter.body.setVelocity(this.ball, { x: 0, y: 0 })
      this.ballStopped = true
      this.rollingSound.stop()

      if (this.strokes >= this.levelData.maxStrokes) {
        this.time.delayedCall(600, () => this.completeHole())
      }
    }
  }

  sinkBall() {
    if (this.ballSunk) return
    this.ballSunk = true

    const { cup } = this.levelData

    // Stop physics
    this.matter.body.setVelocity(this.ball, { x: 0, y: 0 })
    this.matter.body.setStatic(this.ball, true)
    this.rollingSound.stop()
    this.sinkSound.play('play')

    // Advance only after BOTH the ball animation and the sink sound finish
    let animDone = false
    let soundDone = false
    const tryAdvance = () => { if (animDone && soundDone) this.completeHole() }

    this.sinkSound.once('complete', () => { soundDone = true; tryAdvance() })

    // Animate ball into cup
    this.tweens.add({
      targets: [this.ballVisual, this.ballShadow, this.ballHighlight],
      x: cup.x,
      y: cup.y,
      scaleX: 0,
      scaleY: 0,
      alpha: 0,
      duration: 500,
      ease: 'Cubic.easeIn',
      onUpdate: () => { this.ballDimples.clear() },
      onComplete: () => { animDone = true; tryAdvance() },
    })
  }

  completeHole() {
    const { par } = this.levelData
    const newScores = [...this.scores, { strokes: this.strokes, par }]
    const isLastHole = this.holeIndex >= HOLE_SEQUENCE.length - 1

    if (isLastHole) {
      this.cameras.main.fadeOut(300, 0, 0, 0)
      this.time.delayedCall(300, () => {
        this.scene.start('ScorecardScene', { scores: newScores })
      })
    } else {
      this.cameras.main.fadeOut(300, 0, 0, 0)
      this.time.delayedCall(300, () => {
        this.scene.start('HoleCompleteScene', {
          strokes: this.strokes,
          par,
          holeIndex: this.holeIndex,
          scores: newScores,
          sunk: this.ballSunk,
        })
      })
    }
  }

  update() {
    if (this.ballSunk) return

    const bx = this.ballVisual.x
    const by = this.ballVisual.y

    // Accumulate rolling angle based on distance traveled this frame
    const vel = this.ball.velocity
    const speed = Math.sqrt(vel.x * vel.x + vel.y * vel.y)
    this.ballAngle += speed / BALL_RADIUS
    if (speed > 0.5) this.lastTravelAngle = Math.atan2(vel.y, vel.x)

    // Sync shadow to ball
    this.ballShadow.setPosition(bx + 3, by + 3)
    this._drawBallDecals(bx, by, this.ballAngle, this.lastTravelAngle)
    this.ballHighlight.setPosition(bx - 4, by - 4)

    // Physics state checks
    this.checkBallState()
  }
}

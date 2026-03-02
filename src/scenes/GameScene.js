import Phaser from 'phaser'
import { LEVELS, HOLE_SEQUENCE } from '../levels.js'
import { drawCourse, createBoundaryWalls, createObstacles, drawCup } from '../helpers/CourseRenderer.js'
import { createBall, updateBallVisuals, checkBallSink, sinkBall, BALL_RADIUS } from '../helpers/BallManager.js'

const WORLD_W = 900
const WORLD_H = 700
const MAX_DRAG = 200
const MAX_VELOCITY = 15       // px per physics step
const STOP_THRESHOLD = 0.4   // px per step

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene')
  }

  init(data) {
    this.holeIndex    = data.holeIndex  ?? 0
    this.scores       = data.scores     ?? []
    this.fromEditor   = data.fromEditor ?? false
    this.editorLevel  = data.levelData  ?? null
    this.strokes      = 0
    this.isDragging   = false
    this.ballStopped  = true
    this.ballSunk     = false
    this.currentPointer = null
  }

  create() {
    this.levelData = this.editorLevel ?? LEVELS[HOLE_SEQUENCE[this.holeIndex]]

    // Camera: zoom to fit 900x700 game world in available viewport
    this.setupCamera(this.scale.width, this.scale.height)
    this.scale.on('resize', this._onResize, this)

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
    drawCourse(this, this.levelData)

    // Physics boundary walls
    createBoundaryWalls(this, this.levelData)

    // Obstacles (visual + physics)
    createObstacles(this, this.levelData)

    // Store sand traps for per-frame friction checks
    this.sandTraps = (this.levelData.obstacles ?? []).filter(o => o.type === 'sand')

    // Cup visual
    drawCup(this, this.levelData)

    // Ball
    this.ball = createBall(this, this.levelData)

    // Aim indicator (top layer)
    this.aimGfx = this.add.graphics().setDepth(10)

    // HUD (always on top, fixed to viewport)
    this.createHUD()

    // Input
    this.input.on('pointerdown', this.onPointerDown, this)
    this.input.on('pointermove', this.onPointerMove, this)
    this.input.on('pointerup', this.onPointerUp, this)

    // ESC: cancel shot if dragging, otherwise return to editor in test mode
    this.input.keyboard.on('keydown-ESC', () => {
      if (this.isDragging) {
        this.isDragging = false
        this.aimGfx.clear()
        this.currentPointer = null
        return
      }
      if (this.fromEditor) {
        this.cameras.main.fadeOut(200, 0, 0, 0)
        this.time.delayedCall(200, () => this.scene.start('EditorScene'))
      }
    })

    this.cameras.main.fadeIn(300, 0, 0, 0)

    this.events.on('shutdown', this.cleanup, this)
  }

  setupCamera(w, h) {
    const zoom = Math.min(w / WORLD_W, h / WORLD_H)
    this.cameras.main.setZoom(zoom)
    this.cameras.main.centerOn(WORLD_W / 2, WORLD_H / 2)
  }

  _onResize(gameSize) {
    this.setupCamera(gameSize.width, gameSize.height)
    if (this.hudContainer) {
      this.hudContainer.setScale(1 / this.cameras.main.zoom)
    }
  }

  cleanup() {
    this.scale.off('resize', this._onResize, this)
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

    this.wallSound     = this.sound.add('ball_wall',     { volume: 0.7 })
    this.obstacleSound = this.sound.add('ball_obstacle', { volume: 0.7 })
    this.wallSound.addMarker({ name: 'hit', start: 0.3, duration: 1 })
    this.obstacleSound.addMarker({ name: 'hit', start: 0.3, duration: 1 })

    this._lastBounceAt = 0

    this.matter.world.on('collisionstart', this._onCollision, this)
  }

  _onCollision(event) {
    for (const pair of event.pairs) {
      const la = pair.bodyA.label
      const lb = pair.bodyB.label
      if (la !== 'ball' && lb !== 'ball') continue

      const vel = this.ball.body.velocity
      const speed = Math.sqrt(vel.x * vel.x + vel.y * vel.y)
      if (speed < 1) continue

      const now = this.time.now
      if (now - this._lastBounceAt < 80) continue
      this._lastBounceAt = now

      if (la === 'wall' || lb === 'wall') {
        this.wallSound.play('hit')
      } else if (la === 'obstacle' || lb === 'obstacle') {
        this.obstacleSound.play('hit')
      }
    }
  }

  createHUD() {
    const invZ = 1 / this.cameras.main.zoom

    this.hudContainer = this.add.container(0, 0)
      .setScrollFactor(0)
      .setScale(invZ)
      .setDepth(20)

    this.hudBg = this.add.rectangle(10, 10, 260, 40, 0x000000, 0.55)
      .setOrigin(0, 0)

    this.hudText = this.add.text(20, 18, '', {
      fontSize: '18px',
      fontFamily: 'system-ui, Arial, sans-serif',
      color: '#FFFFFF',
      fontStyle: 'bold',
    })

    this.hudContainer.add([this.hudBg, this.hudText])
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
      pointer.worldX, pointer.worldY,
      this.ball.visual.x, this.ball.visual.y
    )

    if (dist < BALL_RADIUS * 5) {
      this.isDragging = true
      this.dragOriginX = pointer.worldX
      this.dragOriginY = pointer.worldY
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
    const bx = this.ball.visual.x
    const by = this.ball.visual.y
    const dx = pointer.worldX - this.dragOriginX
    const dy = pointer.worldY - this.dragOriginY
    const rawDist = Math.sqrt(dx * dx + dy * dy)

    if (rawDist < 2) {
      this.aimGfx.clear()
      return
    }

    const dist = Math.min(rawDist, MAX_DRAG)
    const power = dist / MAX_DRAG
    const angle = Math.atan2(dy, dx)
    const shotAngle = angle + Math.PI

    const arrowLen = 20 + power * 100

    let color
    if (power < 0.4) color = 0x00E676
    else if (power < 0.7) color = 0xFFEA00
    else color = 0xFF1744

    this.aimGfx.clear()

    // Arrow shaft
    this.aimGfx.lineStyle(4, color, 0.9)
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
    const dx = pointer.worldX - this.dragOriginX
    const dy = pointer.worldY - this.dragOriginY
    const rawDist = Math.sqrt(dx * dx + dy * dy)

    if (rawDist < 5) return

    const dist = Math.min(rawDist, MAX_DRAG)
    const power = dist / MAX_DRAG
    const angle = Math.atan2(dy, dx)

    const vx = -Math.cos(angle) * power * MAX_VELOCITY
    const vy = -Math.sin(angle) * power * MAX_VELOCITY

    this.matter.body.setVelocity(this.ball.body, { x: vx, y: vy })

    this.strokes++
    this.ballStopped = false
    this.updateHUD()

    this.shotSound.play()
    if (!this.rollingSound.isPlaying) this.rollingSound.play()
  }

  checkBallState() {
    const vel = this.ball.body.velocity
    const speed = Math.sqrt(vel.x * vel.x + vel.y * vel.y)

    // Always check cup proximity when ball is moving
    if (!this.ballStopped) {
      if (checkBallSink(this.ball, this.levelData)) {
        this.doSinkBall()
        return
      }
    }

    // Check if ball has come to rest
    if (!this.ballStopped && speed < STOP_THRESHOLD) {
      this.matter.body.setVelocity(this.ball.body, { x: 0, y: 0 })
      this.ballStopped = true
      this.rollingSound.stop()

      if (this.strokes >= this.levelData.maxStrokes) {
        this.time.delayedCall(600, () => this.completeHole())
      }
    }
  }

  doSinkBall() {
    if (this.ballSunk) return
    this.ballSunk = true
    this.rollingSound.stop()
    this.sinkSound.play('play')

    sinkBall(this, this.ball, this.levelData, () => this.completeHole())
  }

  completeHole() {
    // In test mode, always return to the editor
    if (this.fromEditor) {
      this.cameras.main.fadeOut(300, 0, 0, 0)
      this.time.delayedCall(300, () => this.scene.start('EditorScene'))
      return
    }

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

  applySandFriction() {
    const bx = this.ball.visual.x
    const by = this.ball.visual.y
    const inSand = this.sandTraps.some(s =>
      bx >= s.x - s.width / 2 && bx <= s.x + s.width / 2 &&
      by >= s.y - s.height / 2 && by <= s.y + s.height / 2
    )
    this.ball.body.frictionAir = inSand ? 0.18 : 0.022
  }

  update() {
    if (this.ballSunk) return

    updateBallVisuals(this.ball)
    this.applySandFriction()
    this.checkBallState()
  }
}

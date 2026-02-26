import Phaser from 'phaser'
import { HOLE_SEQUENCE } from '../levels.js'

const SCORE_LABELS = [
  { diff: -3, label: 'Albatross!', color: '#FFD700' },
  { diff: -2, label: 'Eagle!', color: '#FFD700' },
  { diff: -1, label: 'Birdie!', color: '#66BB6A' },
  { diff:  0, label: 'Par',     color: '#FFFFFF' },
  { diff:  1, label: 'Bogey',   color: '#FF8A65' },
  { diff:  2, label: 'Double Bogey', color: '#EF5350' },
]

export function getScoreInfo(strokes, par) {
  const diff = strokes - par
  for (const entry of SCORE_LABELS) {
    if (entry.diff === diff) return entry
  }
  if (diff < -2) return { label: 'Albatross!', color: '#FFD700' }
  return { label: `+${diff}`, color: '#EF5350' }
}

export default class HoleCompleteScene extends Phaser.Scene {
  constructor() {
    super('HoleCompleteScene')
  }

  init(data) {
    this.strokes = data.strokes
    this.par = data.par
    this.holeIndex = data.holeIndex
    this.scores = data.scores
    this.sunk = data.sunk ?? true
  }

  create() {
    const { width, height } = this.scale
    const scoreInfo = getScoreInfo(this.strokes, this.par)

    this.sound.play('hole_complete', { volume: 0.8 })
    const holeNum = this.holeIndex + 1

    // Dim overlay
    const overlay = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0)
    this.tweens.add({ targets: overlay, alpha: 0.55, duration: 300 })

    // Card background
    const card = this.add.rectangle(width / 2, height / 2, 380, 260, 0x1B5E20)
    card.setStrokeStyle(3, 0x4CAF50)
    card.setAlpha(0)
    this.tweens.add({ targets: card, alpha: 1, duration: 300 })

    // Hole number
    this.add.text(width / 2, height / 2 - 95, `HOLE ${holeNum}`, {
      fontSize: '22px',
      fontFamily: 'system-ui, Arial, sans-serif',
      color: '#81C784',
      fontStyle: 'bold',
    }).setOrigin(0.5).setAlpha(0)
      .setData('tween', true)

    // Score label (Birdie! / Par / Bogey etc.)
    const labelText = this.add.text(width / 2, height / 2 - 45, scoreInfo.label, {
      fontSize: '52px',
      fontFamily: 'system-ui, Arial, sans-serif',
      color: scoreInfo.color,
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 4,
    }).setOrigin(0.5).setScale(0)

    this.tweens.add({
      targets: labelText,
      scaleX: 1, scaleY: 1,
      duration: 400,
      ease: 'Back.easeOut',
      delay: 200,
    })

    // Strokes info
    const relDiff = this.strokes - this.par
    const relStr = relDiff === 0 ? 'E' : relDiff > 0 ? `+${relDiff}` : `${relDiff}`
    this.add.text(width / 2, height / 2 + 25, `${this.strokes} stroke${this.strokes !== 1 ? 's' : ''}  (${relStr})`, {
      fontSize: '26px',
      fontFamily: 'system-ui, Arial, sans-serif',
      color: '#FFFFFF',
    }).setOrigin(0.5).setAlpha(0)

    // Fade in text elements
    this.children.list
      .filter(obj => obj.getData && obj.getData('tween'))
      .forEach(obj => obj.setAlpha(0))

    this.time.delayedCall(100, () => {
      this.children.list
        .filter(obj => obj.type === 'Text' && obj !== labelText)
        .forEach(obj => {
          this.tweens.add({ targets: obj, alpha: 1, duration: 300 })
        })
    })

    // Continue prompt
    const continueText = this.add.text(width / 2, height / 2 + 90, 'Click to continue →', {
      fontSize: '18px',
      fontFamily: 'system-ui, Arial, sans-serif',
      color: '#A5D6A7',
    }).setOrigin(0.5).setAlpha(0)

    this.time.delayedCall(1500, () => {
      this.tweens.add({ targets: continueText, alpha: 1, duration: 400 })
      this.tweens.add({
        targets: continueText,
        alpha: 0.4,
        duration: 700,
        yoyo: true,
        repeat: -1,
      })
    })

    // Auto-advance after 3 seconds, or on click
    this.advanceTimer = this.time.delayedCall(3000, () => this.advance())
    this.input.once('pointerdown', () => {
      if (this.advanceTimer) this.advanceTimer.remove()
      this.time.delayedCall(100, () => this.advance())
    })
  }

  advance() {
    this.cameras.main.fadeOut(250, 0, 0, 0)
    this.time.delayedCall(250, () => {
      this.scene.start('GameScene', {
        holeIndex: this.holeIndex + 1,
        scores: this.scores,
      })
    })
  }
}

import Phaser from 'phaser'
import { HOLE_SEQUENCE } from '../levels.js'

export default class MenuScene extends Phaser.Scene {
  constructor() {
    super('MenuScene')
  }

  create() {
    const { width, height } = this.scale

    // Background
    this.add.rectangle(width / 2, height / 2, width, height, 0x2E7D32)

    // Decorative circles (course silhouette)
    const deco = this.add.graphics()
    deco.fillStyle(0x388E3C, 0.5)
    deco.fillCircle(width * 0.17, height * 0.18, 80)
    deco.fillCircle(width * 0.83, height * 0.7, 100)
    deco.fillCircle(width * 0.55, height * 0.25, 60)

    // Title
    this.add.text(width / 2, height / 2 - 130, 'MINI GOLF', {
      fontSize: '72px',
      fontFamily: 'system-ui, Arial, sans-serif',
      color: '#FFFFFF',
      fontStyle: 'bold',
      stroke: '#1B5E20',
      strokeThickness: 8,
    }).setOrigin(0.5)

    // Subtitle
    this.add.text(width / 2, height / 2 - 60, '⛳ Aim. Shoot. Sink.', {
      fontSize: '24px',
      fontFamily: 'system-ui, Arial, sans-serif',
      color: '#A5D6A7',
    }).setOrigin(0.5)

    // Play button (starts from hole 1)
    const btnBg = this.add.rectangle(width / 2, height / 2 + 30, 220, 65, 0x4CAF50)
      .setInteractive({ cursor: 'pointer' })
    const btnText = this.add.text(width / 2, height / 2 + 30, 'PLAY', {
      fontSize: '36px',
      fontFamily: 'system-ui, Arial, sans-serif',
      color: '#FFFFFF',
      fontStyle: 'bold',
    }).setOrigin(0.5)

    btnBg.on('pointerover', () => {
      btnBg.setFillStyle(0x66BB6A)
      btnText.setScale(1.05)
    })
    btnBg.on('pointerout', () => {
      btnBg.setFillStyle(0x4CAF50)
      btnText.setScale(1)
    })
    btnBg.on('pointerdown', () => {
      this.cameras.main.fadeOut(200, 0, 0, 0)
      this.time.delayedCall(200, () => {
        this.scene.start('GameScene', { holeIndex: 0, scores: [] })
      })
    })

    // Jump-to-hole row
    this.add.text(width / 2, height / 2 + 115, 'jump to hole', {
      fontSize: '15px',
      fontFamily: 'system-ui, Arial, sans-serif',
      color: '#81C784',
    }).setOrigin(0.5)

    const holeBtnSize = 52
    const holeBtnGap = 14
    const totalW = HOLE_SEQUENCE.length * holeBtnSize + (HOLE_SEQUENCE.length - 1) * holeBtnGap
    const startX = width / 2 - totalW / 2 + holeBtnSize / 2

    HOLE_SEQUENCE.forEach((_, i) => {
      const bx = startX + i * (holeBtnSize + holeBtnGap)
      const by = height / 2 + 162

      const bg = this.add.rectangle(bx, by, holeBtnSize, holeBtnSize, 0x1B5E20)
        .setStrokeStyle(2, 0x4CAF50)
        .setInteractive({ cursor: 'pointer' })
      const label = this.add.text(bx, by, `${i + 1}`, {
        fontSize: '24px',
        fontFamily: 'system-ui, Arial, sans-serif',
        color: '#FFFFFF',
        fontStyle: 'bold',
      }).setOrigin(0.5)

      bg.on('pointerover', () => { bg.setFillStyle(0x2E7D32); label.setScale(1.1) })
      bg.on('pointerout',  () => { bg.setFillStyle(0x1B5E20); label.setScale(1) })
      bg.on('pointerdown', () => {
        this.cameras.main.fadeOut(200, 0, 0, 0)
        this.time.delayedCall(200, () => {
          this.scene.start('GameScene', { holeIndex: i, scores: [] })
        })
      })
    })

    // Level Editor button
    const edBg = this.add.rectangle(width / 2, height / 2 + 220, 180, 40, 0x1B5E20)
      .setStrokeStyle(2, 0x81C784)
      .setInteractive({ cursor: 'pointer' })
    const edText = this.add.text(width / 2, height / 2 + 220, '✏ Level Editor', {
      fontSize: '18px',
      fontFamily: 'system-ui, Arial, sans-serif',
      color: '#A5D6A7',
    }).setOrigin(0.5)

    edBg.on('pointerover', () => { edBg.setFillStyle(0x2E7D32); edText.setColor('#FFFFFF') })
    edBg.on('pointerout',  () => { edBg.setFillStyle(0x1B5E20); edText.setColor('#A5D6A7') })
    edBg.on('pointerdown', () => {
      this.cameras.main.fadeOut(200, 0, 0, 0)
      this.time.delayedCall(200, () => {
        this.scene.start('EditorScene')
      })
    })

    // Controls hint
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0
    const controlsHint = isTouch
      ? 'Tap & drag the ball to aim — release to shoot'
      : 'Click & drag the ball to aim — release to shoot'
    this.add.text(width / 2, height - 24, controlsHint, {
      fontSize: '16px',
      fontFamily: 'system-ui, Arial, sans-serif',
      color: '#81C784',
    }).setOrigin(0.5)

    // Background music — start once, let it loop across all scenes
    let bgMusic = this.sound.get('bgmusic')
    if (!bgMusic) {
      bgMusic = this.sound.add('bgmusic', { loop: true, volume: 0.35 })
      bgMusic.play()
    } else if (!bgMusic.isPlaying) {
      bgMusic.setVolume(0.35)
      bgMusic.play()
    }

    this.cameras.main.fadeIn(300, 0, 0, 0)
  }
}

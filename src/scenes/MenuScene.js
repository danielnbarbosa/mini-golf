import Phaser from 'phaser'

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
    deco.fillCircle(150, 150, 80)
    deco.fillCircle(750, 500, 100)
    deco.fillCircle(500, 200, 60)

    // Title
    this.add.text(width / 2, height / 2 - 100, 'MINI GOLF', {
      fontSize: '72px',
      fontFamily: 'system-ui, Arial, sans-serif',
      color: '#FFFFFF',
      fontStyle: 'bold',
      stroke: '#1B5E20',
      strokeThickness: 8,
    }).setOrigin(0.5)

    // Subtitle
    this.add.text(width / 2, height / 2 - 30, '⛳ Aim. Shoot. Sink.', {
      fontSize: '24px',
      fontFamily: 'system-ui, Arial, sans-serif',
      color: '#A5D6A7',
    }).setOrigin(0.5)

    // Play button background
    const btnBg = this.add.rectangle(width / 2, height / 2 + 80, 220, 65, 0x4CAF50)
      .setInteractive({ cursor: 'pointer' })
    const btnText = this.add.text(width / 2, height / 2 + 80, 'PLAY', {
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

    // Controls hint
    this.add.text(width / 2, height - 40, 'Click & drag the ball to aim — release to shoot', {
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

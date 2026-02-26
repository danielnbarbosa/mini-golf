import Phaser from 'phaser'

export function getRelative(strokes, par) {
  const diff = strokes - par
  if (diff === 0) return 'E'
  return diff > 0 ? `+${diff}` : `${diff}`
}

export function getRelativeColor(strokes, par) {
  const diff = strokes - par
  if (diff < 0) return '#FFD700'
  if (diff === 0) return '#FFFFFF'
  if (diff === 1) return '#FF8A65'
  return '#EF5350'
}

export default class ScorecardScene extends Phaser.Scene {
  constructor() {
    super('ScorecardScene')
  }

  init(data) {
    this.scores = data.scores ?? []
  }

  create() {
    const { width, height } = this.scale

    // Fade out background music
    const bgMusic = this.sound.get('bgmusic')
    if (bgMusic && bgMusic.isPlaying) {
      this.tweens.add({
        targets: bgMusic,
        volume: 0,
        duration: 1500,
        onComplete: () => bgMusic.stop(),
      })
    }

    // Background
    this.add.rectangle(width / 2, height / 2, width, height, 0x1B5E20)

    // Title
    this.add.text(width / 2, 50, 'SCORECARD', {
      fontSize: '42px',
      fontFamily: 'system-ui, Arial, sans-serif',
      color: '#FFFFFF',
      fontStyle: 'bold',
      stroke: '#1B5E20',
      strokeThickness: 4,
    }).setOrigin(0.5)

    // Table header
    const tableX = width / 2 - 180
    const startY = 120
    const rowH = 48
    const colWidths = [100, 100, 100, 100]
    const headers = ['HOLE', 'PAR', 'STROKES', '+/-']
    const colX = [tableX, tableX + 100, tableX + 200, tableX + 310]

    // Header row background
    this.add.rectangle(width / 2, startY + 16, 420, 36, 0x2E7D32)

    headers.forEach((h, i) => {
      this.add.text(colX[i] + (i === 0 ? 40 : 50), startY + 16, h, {
        fontSize: '16px',
        fontFamily: 'system-ui, Arial, sans-serif',
        color: '#A5D6A7',
        fontStyle: 'bold',
      }).setOrigin(0.5)
    })

    // Score rows
    let totalStrokes = 0
    let totalPar = 0

    this.scores.forEach((score, idx) => {
      const y = startY + rowH + rowH * idx
      const rowBg = idx % 2 === 0 ? 0x2E7D32 : 0x388E3C
      this.add.rectangle(width / 2, y + 16, 420, rowH - 4, rowBg, 0.5)

      totalStrokes += score.strokes
      totalPar += score.par
      const rel = getRelative(score.strokes, score.par)
      const relColor = getRelativeColor(score.strokes, score.par)

      const cells = [`${idx + 1}`, `${score.par}`, `${score.strokes}`, rel]
      cells.forEach((cell, ci) => {
        this.add.text(colX[ci] + (ci === 0 ? 40 : 50), y + 16, cell, {
          fontSize: '22px',
          fontFamily: 'system-ui, Arial, sans-serif',
          color: ci === 3 ? relColor : '#FFFFFF',
          fontStyle: ci === 3 ? 'bold' : 'normal',
        }).setOrigin(0.5)
      })
    })

    // Totals row
    const totalY = startY + rowH + rowH * this.scores.length + 10
    this.add.rectangle(width / 2, totalY + 16, 420, rowH - 4, 0x1B5E20)
    this.add.rectangle(width / 2, totalY + 16, 420, rowH - 4, 0x4CAF50, 0.2)

    const totalRel = getRelative(totalStrokes, totalPar)
    const totalRelColor = getRelativeColor(totalStrokes, totalPar)

    const totalCells = ['TOTAL', `${totalPar}`, `${totalStrokes}`, totalRel]
    totalCells.forEach((cell, ci) => {
      this.add.text(colX[ci] + (ci === 0 ? 40 : 50), totalY + 16, cell, {
        fontSize: '22px',
        fontFamily: 'system-ui, Arial, sans-serif',
        color: ci === 3 ? totalRelColor : '#FFFFFF',
        fontStyle: 'bold',
      }).setOrigin(0.5)
    })

    // Final message
    const msgY = totalY + 70
    const diff = totalStrokes - totalPar
    let msg = diff < 0 ? `Under par by ${Math.abs(diff)}! Great round!` :
              diff === 0 ? 'Right on par! Well played!' :
              `${diff} over par. Keep practicing!`

    this.add.text(width / 2, msgY, msg, {
      fontSize: '22px',
      fontFamily: 'system-ui, Arial, sans-serif',
      color: totalRelColor,
      fontStyle: 'bold',
    }).setOrigin(0.5)

    // Play Again button
    const btnY = height - 70
    const btn = this.add.rectangle(width / 2, btnY, 220, 55, 0x4CAF50)
      .setInteractive({ cursor: 'pointer' })
    const btnText = this.add.text(width / 2, btnY, 'PLAY AGAIN', {
      fontSize: '28px',
      fontFamily: 'system-ui, Arial, sans-serif',
      color: '#FFFFFF',
      fontStyle: 'bold',
    }).setOrigin(0.5)

    btn.on('pointerover', () => {
      btn.setFillStyle(0x66BB6A)
      btnText.setScale(1.05)
    })
    btn.on('pointerout', () => {
      btn.setFillStyle(0x4CAF50)
      btnText.setScale(1)
    })
    btn.on('pointerdown', () => {
      this.cameras.main.fadeOut(200, 0, 0, 0)
      this.time.delayedCall(200, () => {
        this.scene.start('GameScene', { holeIndex: 0, scores: [] })
      })
    })

    this.cameras.main.fadeIn(400, 0, 0, 0)
  }
}

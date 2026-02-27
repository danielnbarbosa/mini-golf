const WALL_THICKNESS = 20
const CUP_VISUAL_RADIUS = 14

export function drawCourse(scene, levelData) {
  const { boundary, tee } = levelData
  const gfx = scene.add.graphics()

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

export function createBoundaryWalls(scene, levelData) {
  const { boundary } = levelData
  const n = boundary.length

  for (let i = 0; i < n; i++) {
    const [x1, y1] = boundary[i]
    const [x2, y2] = boundary[(i + 1) % n]

    const cx = (x1 + x2) / 2
    const cy = (y1 + y2) / 2
    const len = Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2)
    const angle = Math.atan2(y2 - y1, x2 - x1)

    scene.matter.add.rectangle(cx, cy, len, WALL_THICKNESS, {
      isStatic: true,
      angle,
      restitution: 0.95,
      friction: 0,
      frictionStatic: 0,
      label: 'wall',
    })
  }
}

export function createObstacles(scene, levelData) {
  const { obstacles } = levelData
  const gfx = scene.add.graphics().setDepth(1)

  for (const obs of obstacles) {
    if (obs.type === 'wall') {
      // Visual
      gfx.fillStyle(0x795548)
      gfx.fillRect(obs.x - obs.width / 2, obs.y - obs.height / 2, obs.width, obs.height)
      gfx.lineStyle(3, 0x4E342E, 1)
      gfx.strokeRect(obs.x - obs.width / 2, obs.y - obs.height / 2, obs.width, obs.height)

      // Physics
      scene.matter.add.rectangle(obs.x, obs.y, obs.width, obs.height, {
        isStatic: true,
        restitution: 0.95,
        friction: 0,
        frictionStatic: 0,
        label: 'obstacle',
      })
    } else if (obs.type === 'sand') {
      const sx = obs.x - obs.width / 2
      const sy = obs.y - obs.height / 2

      // Sandy fill
      gfx.fillStyle(0xC8A96E)
      gfx.fillRect(sx, sy, obs.width, obs.height)

      // Sand texture dots
      gfx.fillStyle(0xA07840, 0.75)
      for (let dx = 8; dx < obs.width - 4; dx += 13) {
        for (let dy = 8; dy < obs.height - 4; dy += 13) {
          const jx = ((dx * 7 + dy * 3) % 10) - 5
          const jy = ((dx * 3 + dy * 11) % 10) - 5
          gfx.fillCircle(sx + dx + jx, sy + dy + jy, 1.5)
        }
      }

      // Border
      gfx.lineStyle(2, 0x9E7B46, 1)
      gfx.strokeRect(sx, sy, obs.width, obs.height)

      // No physics body — ball passes through sand
    }
  }
}

export function drawCup(scene, levelData) {
  const { cup } = levelData
  const gfx = scene.add.graphics().setDepth(2)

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

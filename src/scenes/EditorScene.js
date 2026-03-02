import Phaser from 'phaser'

const GRID_SIZE = 20
const HANDLE_RADIUS = 7
const CLOSE_THRESHOLD = 16  // px from first vertex to close polygon
const WALL_DEFAULT = { width: 100, height: 20 }
const SAND_DEFAULT = { width: 80, height: 80 }
const STORAGE_KEY = 'minigolf-editor-draft'

export default class EditorScene extends Phaser.Scene {
  constructor() {
    super('EditorScene')
  }

  init() {
    this.draft = { boundary: [], tee: null, cup: null, obstacles: [] }
    this.mode = 'boundary'
    this.snapEnabled = true
    this.boundaryClosed = false
    this.selectedIdx = -1
    this.dragState = null
  }

  create() {
    this.loadFromStorage()

    // Camera: zoom to fit 900x700 editor grid in available viewport
    this.setupCamera(this.scale.width, this.scale.height)
    this.scale.on('resize', this._onResize, this)

    // Graphics layers
    this.courseGfx  = this.add.graphics().setDepth(0)
    this.gridGfx    = this.add.graphics().setDepth(1)
    this.overlayGfx = this.add.graphics().setDepth(2)

    this.drawGrid()
    this.redrawAll()

    // Pointer input
    this.input.on('pointerdown',  this.onPointerDown, this)
    this.input.on('pointermove',  this.onPointerMove,  this)
    this.input.on('pointerup',    this.onPointerUp,    this)

    // Keyboard input
    const kb = this.input.keyboard
    kb.on('keydown-DELETE',    (e) => { if (!isTyping(e)) this.deleteSelected() })
    kb.on('keydown-BACKSPACE', (e) => { if (!isTyping(e)) this.deleteSelected() })
    kb.on('keydown-Z',         (e) => { if (!isTyping(e) && (e.ctrlKey || e.metaKey)) this.undoBoundaryVertex() })
    kb.on('keydown-ESC',       (e) => { if (!isTyping(e)) this.handleEscape() })

    // Notify DOM toolbar
    window.dispatchEvent(new CustomEvent('editor-open', { detail: { scene: this } }))

    this.cameras.main.fadeIn(200, 0, 0, 0)
    this.events.on('shutdown', this.onShutdown, this)
  }

  setupCamera(w, h) {
    const zoom = Math.min(w / 900, h / 700)
    this.cameras.main.setZoom(zoom)
    this.cameras.main.centerOn(450, 350)
  }

  _onResize(gameSize) {
    this.setupCamera(gameSize.width, gameSize.height)
  }

  onShutdown() {
    this.scale.off('resize', this._onResize, this)
    this.input.off('pointerdown',  this.onPointerDown, this)
    this.input.off('pointermove',  this.onPointerMove,  this)
    this.input.off('pointerup',    this.onPointerUp,    this)
    window.dispatchEvent(new CustomEvent('editor-close'))
  }

  // ── Persistence ───────────────────────────────────────────────────────

  saveToStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        draft: this.draft,
        boundaryClosed: this.boundaryClosed,
      }))
    } catch (_) {}
  }

  loadFromStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const data = JSON.parse(raw)
      this.draft = data.draft ?? { boundary: [], tee: null, cup: null, obstacles: [] }
      this.boundaryClosed = data.boundaryClosed ?? false
    } catch (_) {}
  }

  // ── Grid ──────────────────────────────────────────────────────────────

  drawGrid() {
    this.gridGfx.clear()
    if (!this.snapEnabled) return
    this.gridGfx.fillStyle(0xFFFFFF, 0.18)
    for (let x = GRID_SIZE; x < 900; x += GRID_SIZE) {
      for (let y = GRID_SIZE; y < 700; y += GRID_SIZE) {
        this.gridGfx.fillCircle(x, y, 1)
      }
    }
  }

  snap(v)       { return this.snapEnabled ? Math.round(v / GRID_SIZE) * GRID_SIZE : v }
  snapPt(x, y)  { return { x: this.snap(x), y: this.snap(y) } }

  // ── Rendering ─────────────────────────────────────────────────────────

  redrawAll() {
    this.courseGfx.clear()
    this.overlayGfx.clear()

    if (this.boundaryClosed && this.draft.boundary.length >= 3) {
      this.drawFairway()
      this.drawObstacleVisuals()
      if (this.draft.cup) this.drawCupMarker()
      if (this.draft.tee) this.drawTeeMarker()
    } else {
      // Show tee/cup even while boundary is being drawn
      if (this.draft.tee) this.drawTeeMarker()
      if (this.draft.cup) this.drawCupMarker()
    }

    this.drawBoundaryOverlay()

    if (this.selectedIdx >= 0 && this.selectedIdx < this.draft.obstacles.length) {
      this.drawResizeHandles(this.draft.obstacles[this.selectedIdx])
    }
  }

  drawFairway() {
    const { boundary, tee } = this.draft
    const g = this.courseGfx

    g.fillStyle(0x4CAF50)
    g.beginPath()
    g.moveTo(boundary[0][0], boundary[0][1])
    for (let i = 1; i < boundary.length; i++) g.lineTo(boundary[i][0], boundary[i][1])
    g.closePath()
    g.fillPath()

    if (tee) {
      g.fillStyle(0x81C784)
      g.fillRect(tee.x - 44, tee.y - 44, 88, 88)
    }

    g.lineStyle(8, 0x2E7D32, 1)
    g.beginPath()
    g.moveTo(boundary[0][0], boundary[0][1])
    for (let i = 1; i < boundary.length; i++) g.lineTo(boundary[i][0], boundary[i][1])
    g.closePath()
    g.strokePath()
  }

  drawObstacleVisuals() {
    const g = this.courseGfx
    for (let i = 0; i < this.draft.obstacles.length; i++) {
      const obs = this.draft.obstacles[i]
      const sx = obs.x - obs.width / 2
      const sy = obs.y - obs.height / 2
      const sel = i === this.selectedIdx

      if (obs.type === 'wall') {
        g.fillStyle(sel ? 0x9C6B50 : 0x795548)
        g.fillRect(sx, sy, obs.width, obs.height)
        g.lineStyle(sel ? 3 : 2, sel ? 0xFFFF88 : 0x4E342E, 1)
        g.strokeRect(sx, sy, obs.width, obs.height)
      } else if (obs.type === 'sand') {
        g.fillStyle(sel ? 0xD4B87E : 0xC8A96E)
        g.fillRect(sx, sy, obs.width, obs.height)
        g.fillStyle(0xA07840, 0.75)
        for (let dx = 8; dx < obs.width - 4; dx += 13) {
          for (let dy = 8; dy < obs.height - 4; dy += 13) {
            const jx = ((dx * 7 + dy * 3) % 10) - 5
            const jy = ((dx * 3 + dy * 11) % 10) - 5
            g.fillCircle(sx + dx + jx, sy + dy + jy, 1.5)
          }
        }
        g.lineStyle(sel ? 3 : 2, sel ? 0xFFFF88 : 0x9E7B46, 1)
        g.strokeRect(sx, sy, obs.width, obs.height)
      }
    }
  }

  drawCupMarker() {
    const { cup } = this.draft
    const g = this.overlayGfx
    g.fillStyle(0x111111)
    g.fillCircle(cup.x, cup.y, 14)
    g.lineStyle(2, 0xEEEEEE)
    g.beginPath()
    g.moveTo(cup.x, cup.y - 12)
    g.lineTo(cup.x, cup.y - 44)
    g.strokePath()
    g.fillStyle(0xFF3333)
    g.fillTriangle(cup.x, cup.y - 44, cup.x + 16, cup.y - 36, cup.x, cup.y - 28)
  }

  drawTeeMarker() {
    const { tee } = this.draft
    const g = this.overlayGfx
    g.lineStyle(3, 0xFFFFFF, 0.9)
    g.strokeCircle(tee.x, tee.y, 16)
    g.lineStyle(2, 0xFFFFFF, 0.7)
    g.lineBetween(tee.x - 12, tee.y, tee.x + 12, tee.y)
    g.lineBetween(tee.x, tee.y - 12, tee.x, tee.y + 12)
  }

  drawBoundaryOverlay() {
    const g = this.overlayGfx
    const b = this.draft.boundary
    if (b.length === 0) return

    // Edges
    g.lineStyle(2, 0xFFFFFF, 0.7)
    g.beginPath()
    g.moveTo(b[0][0], b[0][1])
    for (let i = 1; i < b.length; i++) g.lineTo(b[i][0], b[i][1])
    if (this.boundaryClosed) g.closePath()
    g.strokePath()

    // Vertex handles
    for (let i = 0; i < b.length; i++) {
      const isFirst = i === 0 && !this.boundaryClosed
      g.fillStyle(isFirst ? 0xFF6B6B : 0x4FC3F7)
      g.fillCircle(b[i][0], b[i][1], HANDLE_RADIUS)
      g.lineStyle(2, 0xFFFFFF, 0.8)
      g.strokeCircle(b[i][0], b[i][1], HANDLE_RADIUS)
    }
  }

  drawResizeHandles(obs) {
    const g = this.overlayGfx
    const { x, y, width: w, height: h } = obs
    const hw = w / 2, hh = h / 2
    const handles = [
      { x: x - hw, y: y - hh }, { x, y: y - hh }, { x: x + hw, y: y - hh },
      { x: x + hw, y },
      { x: x + hw, y: y + hh }, { x, y: y + hh }, { x: x - hw, y: y + hh },
      { x: x - hw, y },
    ]
    g.fillStyle(0xFFFFFF, 0.95)
    g.lineStyle(1, 0x333333, 0.9)
    for (const hp of handles) {
      g.fillRect(hp.x - 4, hp.y - 4, 8, 8)
      g.strokeRect(hp.x - 4, hp.y - 4, 8, 8)
    }
  }

  // ── Input ─────────────────────────────────────────────────────────────

  onPointerDown(pointer) {
    const raw = { x: pointer.worldX, y: pointer.worldY }
    const pt  = this.snapPt(raw.x, raw.y)

    switch (this.mode) {
      case 'boundary': this.handleBoundaryDown(pt, raw); break
      case 'tee':      this.placeTee(pt);              break
      case 'cup':      this.placeCup(pt);              break
      case 'wall':     this.placeObstacle('wall', pt); break
      case 'sand':     this.placeObstacle('sand', pt); break
      case 'select':   this.handleSelectDown(raw);     break
    }
  }

  onPointerMove(pointer) {
    if (!this.dragState) return
    this.handleDrag(pointer)
  }

  onPointerUp() {
    if (this.dragState) {
      this.dragState = null
      this.saveToStorage()
    }
  }

  handleBoundaryDown(pt, raw) {
    if (this.boundaryClosed) {
      // Try to grab a vertex handle
      const b = this.draft.boundary
      for (let i = 0; i < b.length; i++) {
        if (Math.hypot(raw.x - b[i][0], raw.y - b[i][1]) < HANDLE_RADIUS + 5) {
          this.dragState = { type: 'vertex', idx: i }
          return
        }
      }
      return
    }

    const b = this.draft.boundary

    // Check if clicking near first vertex to close the polygon
    if (b.length >= 3) {
      const dist = Math.hypot(raw.x - b[0][0], raw.y - b[0][1])
      if (dist < CLOSE_THRESHOLD + 4) {
        this.boundaryClosed = true
        this.saveToStorage()
        this.redrawAll()
        return
      }
    }

    b.push([pt.x, pt.y])
    this.saveToStorage()
    this.redrawAll()
  }

  placeTee(pt) {
    this.draft.tee = { x: pt.x, y: pt.y }
    this.saveToStorage()
    this.redrawAll()
  }

  placeCup(pt) {
    this.draft.cup = { x: pt.x, y: pt.y }
    this.saveToStorage()
    this.redrawAll()
  }

  placeObstacle(type, pt) {
    const dims = type === 'wall' ? WALL_DEFAULT : SAND_DEFAULT
    this.draft.obstacles.push({ type, x: pt.x, y: pt.y, ...dims })
    this.selectedIdx = this.draft.obstacles.length - 1
    this.saveToStorage()
    this.redrawAll()
    this.setMode('select')
  }

  handleSelectDown(raw) {
    // Resize handles take priority over body drag
    if (this.selectedIdx >= 0) {
      const obs = this.draft.obstacles[this.selectedIdx]
      if (obs) {
        const hi = this.getHandleAt(obs, raw)
        if (hi >= 0) {
          this.dragState = { type: 'handle', obsIdx: this.selectedIdx, handleIdx: hi, startObs: { ...obs } }
          return
        }
      }
    }

    // Hit-test obstacles (last placed = top priority)
    for (let i = this.draft.obstacles.length - 1; i >= 0; i--) {
      if (this.pointInObs(raw, this.draft.obstacles[i])) {
        this.selectedIdx = i
        this.dragState = {
          type: 'obstacle',
          obsIdx: i,
          offsetX: raw.x - this.draft.obstacles[i].x,
          offsetY: raw.y - this.draft.obstacles[i].y,
        }
        this.redrawAll()
        return
      }
    }

    this.selectedIdx = -1
    this.redrawAll()
  }

  handleDrag(pointer) {
    const ds = this.dragState
    if (!ds) return

    if (ds.type === 'vertex') {
      const pt = this.snapPt(pointer.worldX, pointer.worldY)
      this.draft.boundary[ds.idx] = [pt.x, pt.y]
      this.redrawAll()
    } else if (ds.type === 'obstacle') {
      const pt = this.snapPt(pointer.worldX - ds.offsetX, pointer.worldY - ds.offsetY)
      this.draft.obstacles[ds.obsIdx].x = pt.x
      this.draft.obstacles[ds.obsIdx].y = pt.y
      this.redrawAll()
    } else if (ds.type === 'handle') {
      this.resizeObstacle(ds, pointer)
    }
  }

  resizeObstacle(ds, pointer) {
    const obs  = this.draft.obstacles[ds.obsIdx]
    const orig = ds.startObs
    const px   = this.snap(pointer.worldX)
    const py   = this.snap(pointer.worldY)

    const left   = orig.x - orig.width  / 2
    const right  = orig.x + orig.width  / 2
    const top    = orig.y - orig.height / 2
    const bottom = orig.y + orig.height / 2

    let nL = left, nR = right, nT = top, nB = bottom
    const hi = ds.handleIdx

    // Left handles: 0=TL, 7=ML, 6=BL
    if (hi === 0 || hi === 7 || hi === 6) nL = Math.min(px, right  - GRID_SIZE)
    // Right handles: 2=TR, 3=MR, 4=BR
    if (hi === 2 || hi === 3 || hi === 4) nR = Math.max(px, left   + GRID_SIZE)
    // Top handles: 0=TL, 1=TM, 2=TR
    if (hi === 0 || hi === 1 || hi === 2) nT = Math.min(py, bottom - GRID_SIZE)
    // Bottom handles: 4=BR, 5=BM, 6=BL
    if (hi === 4 || hi === 5 || hi === 6) nB = Math.max(py, top    + GRID_SIZE)

    obs.x      = (nL + nR) / 2
    obs.y      = (nT + nB) / 2
    obs.width  = nR - nL
    obs.height = nB - nT
    this.redrawAll()
  }

  getHandleAt(obs, pt) {
    const { x, y, width: w, height: h } = obs
    const hw = w / 2, hh = h / 2
    const handles = [
      { x: x - hw, y: y - hh }, { x, y: y - hh }, { x: x + hw, y: y - hh },
      { x: x + hw, y },
      { x: x + hw, y: y + hh }, { x, y: y + hh }, { x: x - hw, y: y + hh },
      { x: x - hw, y },
    ]
    for (let i = 0; i < handles.length; i++) {
      if (Math.hypot(pt.x - handles[i].x, pt.y - handles[i].y) < 8) return i
    }
    return -1
  }

  pointInObs(pt, obs) {
    return pt.x >= obs.x - obs.width  / 2 && pt.x <= obs.x + obs.width  / 2 &&
           pt.y >= obs.y - obs.height / 2 && pt.y <= obs.y + obs.height / 2
  }

  // ── Keyboard actions ──────────────────────────────────────────────────

  deleteSelected() {
    if (this.selectedIdx < 0 || this.selectedIdx >= this.draft.obstacles.length) return
    this.draft.obstacles.splice(this.selectedIdx, 1)
    this.selectedIdx = -1
    this.saveToStorage()
    this.redrawAll()
  }

  undoBoundaryVertex() {
    if (this.boundaryClosed) return
    if (this.draft.boundary.length > 0) {
      this.draft.boundary.pop()
      this.saveToStorage()
      this.redrawAll()
    }
  }

  handleEscape() {
    this.selectedIdx = -1
    this.dragState   = null
    this.redrawAll()
  }

  // ── Mode switching ────────────────────────────────────────────────────

  setMode(mode) {
    this.mode = mode
    if (mode !== 'select') this.selectedIdx = -1
    this.redrawAll()
    window.dispatchEvent(new CustomEvent('editor-mode-change', { detail: { mode } }))
  }

  // ── Reset ─────────────────────────────────────────────────────────────

  resetAll() {
    this.draft = { boundary: [], tee: null, cup: null, obstacles: [] }
    this.boundaryClosed = false
    this.selectedIdx    = -1
    this.dragState      = null
    localStorage.removeItem(STORAGE_KEY)
    this.setMode('boundary')
    this.redrawAll()
  }

  resetBoundary() {
    this.draft.boundary = []
    this.boundaryClosed = false
    this.selectedIdx    = -1
    this.saveToStorage()
    this.setMode('boundary')
    this.redrawAll()
  }

  // ── Snap toggle ───────────────────────────────────────────────────────

  toggleSnap() {
    this.snapEnabled = !this.snapEnabled
    this.drawGrid()
    window.dispatchEvent(new CustomEvent('editor-snap-change', { detail: { snapEnabled: this.snapEnabled } }))
  }

  // ── Test mode ─────────────────────────────────────────────────────────

  testLevel() {
    if (!this.canExport()) return
    this.cameras.main.fadeOut(200, 0, 0, 0)
    this.time.delayedCall(200, () => {
      this.scene.start('GameScene', {
        holeIndex:    0,
        scores:       [],
        levelData:    { ...this.draft, obstacles: [...this.draft.obstacles] },
        fromEditor:   true,
      })
    })
  }

  // ── Export / Load ─────────────────────────────────────────────────────

  canExport() {
    return this.boundaryClosed &&
           this.draft.boundary.length >= 3 &&
           this.draft.tee !== null &&
           this.draft.cup !== null
  }

  exportLevel(filename, par, maxStrokes) {
    const level = {
      par:        parseInt(par),
      maxStrokes: parseInt(maxStrokes),
      boundary:   this.draft.boundary,
      tee:        this.draft.tee,
      cup:        this.draft.cup,
      obstacles:  this.draft.obstacles,
    }
    const blob = new Blob([JSON.stringify(level, null, 2)], { type: 'application/json' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href     = url
    a.download = `${filename}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  loadFromFile(file) {
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result)
        this.draft = {
          boundary:  data.boundary  || [],
          tee:       data.tee       || null,
          cup:       data.cup       || null,
          obstacles: data.obstacles || [],
        }
        this.boundaryClosed = this.draft.boundary.length >= 3
        this.selectedIdx    = -1
        this.saveToStorage()
        this.redrawAll()
      } catch (err) {
        console.error('Failed to load level JSON:', err)
      }
    }
    reader.readAsText(file)
  }
}

// Helper: true if a keyboard event originates from a text input
function isTyping(e) {
  const t = e.target?.tagName
  return t === 'INPUT' || t === 'TEXTAREA'
}

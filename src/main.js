import Phaser from 'phaser'
import BootScene from './scenes/BootScene.js'
import MenuScene from './scenes/MenuScene.js'
import EditorScene from './scenes/EditorScene.js'
import GameScene from './scenes/GameScene.js'
import HoleCompleteScene from './scenes/HoleCompleteScene.js'
import ScorecardScene from './scenes/ScorecardScene.js'

const config = {
  type: Phaser.AUTO,
  backgroundColor: '#1B5E20',
  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'matter',
    matter: {
      gravity: { y: 0 },
      debug: false,
    },
  },
  scene: [BootScene, MenuScene, EditorScene, GameScene, HoleCompleteScene, ScorecardScene],
}

new Phaser.Game(config)

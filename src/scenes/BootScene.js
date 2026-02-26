import Phaser from 'phaser'

export default class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene')
  }

  preload() {
    this.load.audio('bgmusic',        'audio/background.mp3')
    this.load.audio('shot_fired',     'audio/shot_fired.mp3')
    this.load.audio('ball_wall',      'audio/ball_bouncing_off_wall.mp3')
    this.load.audio('ball_obstacle',  'audio/ball_bouncing_off_obstacle.mp3')
    this.load.audio('ball_rolling',   'audio/ball_rolling.mp3')
    this.load.audio('ball_sinking',   'audio/ball_sinking_in_cup.mp3')
    this.load.audio('hole_complete',  'audio/hole_complete.mp3')
  }

  create() {
    this.scene.start('MenuScene')
  }
}

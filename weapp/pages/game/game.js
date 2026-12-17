var engine = require('../../utils/engine.js');

Page({
  data: {
    tiles: [],
    score: 0,
    best: 0,
    over: false,
    won: false,
    keepPlaying: false,
    terminated: false,
    message: ''
  },

  onLoad() {
    this.state = engine.createGame();
    this.setData(engine.snapshot(this.state));
  },

  onTouchStart(e) {
    var t = e.touches[0];
    this.touchStartX = t.clientX;
    this.touchStartY = t.clientY;
  },

  onTouchEnd(e) {
    var t = e.changedTouches[0];
    var dx = t.clientX - this.touchStartX;
    var dy = t.clientY - this.touchStartY;
    var absDx = Math.abs(dx);
    var absDy = Math.abs(dy);
    if (Math.max(absDx, absDy) < 10) return;

    // 0 上 1 右 2 下 3 左
    var dir = absDx > absDy ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
    this.setData(engine.move(this.state, dir));
  },

  onRestart() {
    this.state = engine.restart();
    this.setData(engine.snapshot(this.state));
  },

  onKeepPlaying() {
    this.setData(engine.keepPlaying(this.state));
  }
});

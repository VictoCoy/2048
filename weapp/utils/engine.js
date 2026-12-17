// 2048 游戏引擎（由网页版移植，去除 DOM，存档改用 wx 本地缓存）

var BEST_KEY = 'bestScore';
var STATE_KEY = 'gameState';

// ---------- 方块 ----------
function Tile(position, value) {
  this.x = position.x;
  this.y = position.y;
  this.value = value || 2;
  this.previousPosition = null;
  this.mergedFrom = null;
}

Tile.prototype.savePosition = function () {
  this.previousPosition = { x: this.x, y: this.y };
};

Tile.prototype.updatePosition = function (position) {
  this.x = position.x;
  this.y = position.y;
};

Tile.prototype.serialize = function () {
  return {
    position: { x: this.x, y: this.y },
    value: this.value
  };
};

// ---------- 棋盘 ----------
function Grid(size, previousState) {
  this.size = size;
  this.cells = previousState ? this.fromState(previousState) : this.empty();
}

Grid.prototype.empty = function () {
  var cells = [];
  for (var x = 0; x < this.size; x++) {
    var row = cells[x] = [];
    for (var y = 0; y < this.size; y++) row.push(null);
  }
  return cells;
};

Grid.prototype.fromState = function (state) {
  var cells = [];
  for (var x = 0; x < this.size; x++) {
    var row = cells[x] = [];
    for (var y = 0; y < this.size; y++) {
      var tile = state[x][y];
      row.push(tile ? new Tile(tile.position, tile.value) : null);
    }
  }
  return cells;
};

Grid.prototype.randomAvailableCell = function () {
  var cells = this.availableCells();
  if (cells.length) return cells[Math.floor(Math.random() * cells.length)];
};

Grid.prototype.availableCells = function () {
  var cells = [];
  this.eachCell(function (x, y, tile) {
    if (!tile) cells.push({ x: x, y: y });
  });
  return cells;
};

Grid.prototype.eachCell = function (callback) {
  for (var x = 0; x < this.size; x++) {
    for (var y = 0; y < this.size; y++) callback(x, y, this.cells[x][y]);
  }
};

Grid.prototype.cellsAvailable = function () {
  return !!this.availableCells().length;
};

Grid.prototype.cellAvailable = function (cell) {
  return !this.cellOccupied(cell);
};

Grid.prototype.cellOccupied = function (cell) {
  return !!this.cellContent(cell);
};

Grid.prototype.cellContent = function (cell) {
  if (this.withinBounds(cell)) return this.cells[cell.x][cell.y];
  return null;
};

Grid.prototype.insertTile = function (tile) {
  this.cells[tile.x][tile.y] = tile;
};

Grid.prototype.removeTile = function (tile) {
  this.cells[tile.x][tile.y] = null;
};

Grid.prototype.withinBounds = function (position) {
  return position.x >= 0 && position.x < this.size &&
         position.y >= 0 && position.y < this.size;
};

Grid.prototype.serialize = function () {
  var cellState = [];
  for (var x = 0; x < this.size; x++) {
    var row = cellState[x] = [];
    for (var y = 0; y < this.size; y++) {
      row.push(this.cells[x][y] ? this.cells[x][y].serialize() : null);
    }
  }
  return { size: this.size, cells: cellState };
};

// ---------- 存档 ----------
function getBest() {
  var v = wx.getStorageSync(BEST_KEY);
  return v || 0;
}

function getState() {
  var s = wx.getStorageSync(STATE_KEY);
  return s || null;
}

function persist(state) {
  if (state.best < state.score) {
    state.best = state.score;
    wx.setStorageSync(BEST_KEY, state.best);
  }
  if (state.over) {
    wx.removeStorageSync(STATE_KEY);
  } else {
    wx.setStorageSync(STATE_KEY, serialize(state));
  }
}

function serialize(state) {
  return {
    grid: state.grid.serialize(),
    score: state.score,
    over: state.over,
    won: state.won,
    keepPlaying: state.keepPlaying
  };
}

// ---------- 游戏流程 ----------
function addStartTiles(state) {
  for (var i = 0; i < 2; i++) addRandomTile(state);
}

function addRandomTile(state) {
  if (state.grid.cellsAvailable()) {
    var value = Math.random() < 0.9 ? 2 : 4;
    var tile = new Tile(state.grid.randomAvailableCell(), value);
    state.grid.insertTile(tile);
  }
}

function isTerminated(state) {
  return state.over || (state.won && !state.keepPlaying);
}

function createGame() {
  var previous = getState();
  var state;
  if (previous) {
    state = {
      size: 4,
      grid: new Grid(previous.grid.size, previous.grid.cells),
      score: previous.score,
      over: previous.over,
      won: previous.won,
      keepPlaying: previous.keepPlaying,
      best: getBest()
    };
  } else {
    state = {
      size: 4,
      grid: new Grid(4),
      score: 0,
      over: false,
      won: false,
      keepPlaying: false,
      best: getBest()
    };
    addStartTiles(state);
  }
  return state;
}

function restart() {
  wx.removeStorageSync(STATE_KEY);
  var state = {
    size: 4,
    grid: new Grid(4),
    score: 0,
    over: false,
    won: false,
    keepPlaying: false,
    best: getBest()
  };
  addStartTiles(state);
  return state;
}

function getVector(direction) {
  var map = {
    0: { x: 0, y: -1 }, // 上
    1: { x: 1, y: 0 },  // 右
    2: { x: 0, y: 1 },  // 下
    3: { x: -1, y: 0 }  // 左
  };
  return map[direction];
}

function buildTraversals(vector) {
  var traversals = { x: [], y: [] };
  for (var pos = 0; pos < 4; pos++) {
    traversals.x.push(pos);
    traversals.y.push(pos);
  }
  if (vector.x === 1) traversals.x = traversals.x.reverse();
  if (vector.y === 1) traversals.y = traversals.y.reverse();
  return traversals;
}

function findFarthestPosition(grid, cell, vector) {
  var previous;
  do {
    previous = cell;
    cell = { x: previous.x + vector.x, y: previous.y + vector.y };
  } while (grid.withinBounds(cell) && grid.cellAvailable(cell));
  return { farthest: previous, next: cell };
}

function positionsEqual(a, b) {
  return a.x === b.x && a.y === b.y;
}

function tileMatchesAvailable(state) {
  var self = this;
  var tile;
  for (var x = 0; x < state.size; x++) {
    for (var y = 0; y < state.size; y++) {
      tile = state.grid.cellContent({ x: x, y: y });
      if (tile) {
        for (var dir = 0; dir < 4; dir++) {
          var vector = getVector(dir);
          var other = state.grid.cellContent({ x: x + vector.x, y: y + vector.y });
          if (other && other.value === tile.value) return true;
        }
      }
    }
  }
  return false;
}

function movesAvailable(state) {
  return state.grid.cellsAvailable() || tileMatchesAvailable(state);
}

function move(state, direction) {
  if (isTerminated(state)) return snapshot(state);

  var cell, tile;
  var vector = getVector(direction);
  var traversals = buildTraversals(vector);
  var moved = false;

  // 保存当前位置并清除合并信息
  state.grid.eachCell(function (x, y, t) {
    if (t) {
      t.mergedFrom = null;
      t.savePosition();
    }
  });

  traversals.x.forEach(function (x) {
    traversals.y.forEach(function (y) {
      cell = { x: x, y: y };
      tile = state.grid.cellContent(cell);
      if (tile) {
        var positions = findFarthestPosition(state.grid, cell, vector);
        var next = state.grid.cellContent(positions.next);

        if (next && next.value === tile.value && !next.mergedFrom) {
          var merged = new Tile(positions.next, tile.value * 2);
          merged.mergedFrom = [tile, next];
          state.grid.insertTile(merged);
          state.grid.removeTile(tile);
          tile.updatePosition(positions.next);

          state.score += merged.value;
          if (merged.value === 2048) state.won = true;
        } else {
          state.grid.cells[tile.x][tile.y] = null;
          state.grid.cells[positions.farthest.x][positions.farthest.y] = tile;
          tile.updatePosition(positions.farthest);
        }

        if (!positionsEqual(cell, tile)) moved = true;
      }
    });
  });

  if (moved) {
    addRandomTile(state);
    if (!movesAvailable(state)) state.over = true;
  }

  persist(state);
  return snapshot(state);
}

function keepPlaying(state) {
  state.keepPlaying = true;
  persist(state);
  return snapshot(state);
}

// ---------- 视图快照 ----------
function tileClass(value) {
  if (value > 2048) return 'tsuper';
  return 't' + value;
}

function snapshot(state) {
  var tiles = [];
  for (var y = 0; y < state.size; y++) {
    for (var x = 0; x < state.size; x++) {
      var t = state.grid.cells[x][y];
      tiles.push(t ? { value: t.value, cls: tileClass(t.value) } : { value: 0, cls: '' });
    }
  }
  var terminated = state.over || (state.won && !state.keepPlaying);
  var message = state.over ? '游戏结束！' : (state.won ? '你赢了！' : '');
  return {
    tiles: tiles,
    score: state.score,
    best: state.best,
    over: state.over,
    won: state.won,
    keepPlaying: state.keepPlaying,
    terminated: terminated,
    message: message
  };
}

module.exports = {
  createGame: createGame,
  restart: restart,
  move: move,
  keepPlaying: keepPlaying,
  snapshot: snapshot
};

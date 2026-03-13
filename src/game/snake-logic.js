export const BOARD_SIZE = 16;

export const DIRECTIONS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const OPPOSITES = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

function cloneSegment(segment) {
  return { x: segment.x, y: segment.y };
}

function sameCell(a, b) {
  return a.x === b.x && a.y === b.y;
}

function randomIndex(length, random) {
  return Math.floor(random() * length);
}

export function spawnFood(snake, boardSize = BOARD_SIZE, random = Math.random) {
  const occupied = new Set(snake.map((segment) => `${segment.x},${segment.y}`));
  const available = [];

  for (let y = 0; y < boardSize; y += 1) {
    for (let x = 0; x < boardSize; x += 1) {
      const key = `${x},${y}`;
      if (!occupied.has(key)) {
        available.push({ x, y });
      }
    }
  }

  if (available.length === 0) {
    return null;
  }

  return available[randomIndex(available.length, random)];
}

export function createGameState(options = {}) {
  const boardSize = options.boardSize ?? BOARD_SIZE;
  const random = options.random ?? Math.random;
  const mid = Math.floor(boardSize / 2);
  const snake = [
    { x: mid, y: mid },
    { x: mid - 1, y: mid },
    { x: mid - 2, y: mid },
  ];

  return {
    boardSize,
    snake,
    direction: "right",
    nextDirection: "right",
    food: spawnFood(snake, boardSize, random),
    score: 0,
    status: "ready",
    message: "按方向键、WASD 或屏幕按钮开始。",
  };
}

export function setDirection(state, direction) {
  if (!DIRECTIONS[direction] || state.status === "over") {
    return state;
  }

  const activeDirection =
    state.status === "running" ? state.nextDirection : state.direction;

  if (state.snake.length > 1 && OPPOSITES[activeDirection] === direction) {
    return state;
  }

  return {
    ...state,
    nextDirection: direction,
  };
}

export function togglePause(state) {
  if (state.status === "running") {
    return {
      ...state,
      status: "paused",
      message: "游戏已暂停。",
    };
  }

  if (state.status === "paused" || state.status === "ready") {
    return {
      ...state,
      status: "running",
      message: "进行中",
    };
  }

  return state;
}

export function restartGame(options = {}) {
  return createGameState(options);
}

export function stepGame(state, random = Math.random) {
  if (state.status !== "running") {
    return state;
  }

  const direction = state.nextDirection;
  const offset = DIRECTIONS[direction];
  const head = state.snake[0];
  const nextHead = {
    x: head.x + offset.x,
    y: head.y + offset.y,
  };

  const isOutOfBounds =
    nextHead.x < 0 ||
    nextHead.y < 0 ||
    nextHead.x >= state.boardSize ||
    nextHead.y >= state.boardSize;

  if (isOutOfBounds) {
    return {
      ...state,
      status: "over",
      direction,
      message: "撞墙了，游戏结束。",
    };
  }

  const willGrow = state.food ? sameCell(nextHead, state.food) : false;
  const bodyToCheck = willGrow ? state.snake : state.snake.slice(0, -1);
  const hitsSelf = bodyToCheck.some((segment) => sameCell(segment, nextHead));

  if (hitsSelf) {
    return {
      ...state,
      status: "over",
      direction,
      message: "撞到自己了，游戏结束。",
    };
  }

  const nextSnake = [nextHead, ...state.snake.map(cloneSegment)];
  if (!willGrow) {
    nextSnake.pop();
  }

  const nextFood = willGrow
    ? spawnFood(nextSnake, state.boardSize, random)
    : state.food;
  const filledBoard = willGrow && nextFood === null;

  return {
    ...state,
    snake: nextSnake,
    direction,
    food: nextFood,
    score: willGrow ? state.score + 1 : state.score,
    status: filledBoard ? "over" : "running",
    message: filledBoard ? "你占满了整个棋盘。" : "进行中",
  };
}

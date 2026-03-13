import {
  createGameState,
  setDirection,
  spawnFood,
  stepGame,
  togglePause,
} from "../src/game/snake-logic.js";

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function makeState(overrides = {}) {
  return {
    boardSize: 6,
    snake: [
      { x: 3, y: 2 },
      { x: 2, y: 2 },
      { x: 1, y: 2 },
    ],
    direction: "right",
    nextDirection: "right",
    food: { x: 5, y: 5 },
    score: 0,
    status: "running",
    message: "进行中",
    ...overrides,
  };
}

function sequenceRandom(values) {
  let index = 0;
  return () => {
    const value = values[index] ?? values[values.length - 1] ?? 0;
    index += 1;
    return value;
  };
}

export function runSnakeLogicTests() {
  const results = [];

  function test(name, callback) {
    try {
      callback();
      results.push({ name, status: "passed" });
    } catch (error) {
      results.push({
        name,
        status: "failed",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  test("createGameState 初始化为待开始状态", () => {
    const state = createGameState({ boardSize: 8, random: () => 0 });
    assert(state.status === "ready", "初始状态应为 ready");
    assert(state.snake.length === 3, "初始蛇长应为 3");
    assert(state.direction === "right", "初始方向应向右");
    assert(state.food !== null, "应生成初始食物");
  });

  test("stepGame 会按当前方向前进一步", () => {
    const state = makeState();
    const next = stepGame(state);
    assert(next.snake[0].x === 4 && next.snake[0].y === 2, "蛇头应向右移动");
    assert(next.snake.length === 3, "未吃到食物时长度不变");
  });

  test("setDirection 会阻止立即反向", () => {
    const state = makeState();
    const next = setDirection(state, "left");
    assert(next === state, "反向输入应被忽略");
  });

  test("吃到食物后会增长并加分", () => {
    const state = makeState({ food: { x: 4, y: 2 } });
    const next = stepGame(state, sequenceRandom([0]));
    assert(next.score === 1, "分数应加 1");
    assert(next.snake.length === 4, "蛇身应增长");
    assert(
      !(next.food.x === 4 && next.food.y === 2),
      "新食物不应留在蛇头位置",
    );
  });

  test("撞墙后进入结束状态", () => {
    const state = makeState({
      boardSize: 4,
      snake: [
        { x: 3, y: 1 },
        { x: 2, y: 1 },
        { x: 1, y: 1 },
      ],
    });
    const next = stepGame(state);
    assert(next.status === "over", "撞墙后应结束");
  });

  test("撞到自己后进入结束状态", () => {
    const state = makeState({
      snake: [
        { x: 3, y: 2 },
        { x: 3, y: 3 },
        { x: 2, y: 3 },
        { x: 2, y: 2 },
        { x: 2, y: 1 },
        { x: 3, y: 1 },
      ],
      direction: "up",
      nextDirection: "up",
    });
    const next = stepGame(state);
    assert(next.status === "over", "撞到自己后应结束");
  });

  test("spawnFood 在棋盘填满时返回 null", () => {
    const snake = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ];
    const food = spawnFood(snake, 2, () => 0);
    assert(food === null, "满盘时不应再生成食物");
  });

  test("togglePause 可在待开始和暂停之间切换运行", () => {
    const ready = createGameState({ random: () => 0 });
    const running = togglePause(ready);
    const paused = togglePause(running);
    assert(running.status === "running", "待开始点击后应进入运行");
    assert(paused.status === "paused", "运行中点击后应进入暂停");
  });

  return results;
}

import {
  createGameState,
  setDirection,
  spawnFood,
  stepGame,
  togglePause,
} from "../src/game/snake-logic.js";
import {
  deriveAudioStateChange,
  formatAudioStatus,
} from "../src/game/audio-events.js";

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

  test("从 ready 进入 running 时音乐切到 playing", () => {
    const prev = createGameState({ random: () => 0 });
    const next = togglePause(prev);
    const audio = deriveAudioStateChange(prev, next, "direction-input", {
      origin: "keyboard",
      audioUnlocked: false,
    });
    assert(audio.musicMode === "playing", "音乐应切到 playing");
    assert(audio.shouldUnlock === true, "首次键盘交互应解锁音频");
  });

  test("从 running 切到 paused 时音乐切回 idle", () => {
    const prev = makeState();
    const next = togglePause(prev);
    const audio = deriveAudioStateChange(prev, next, "pause-toggle", {
      origin: "keyboard",
      audioUnlocked: true,
    });
    assert(audio.musicMode === "idle", "暂停后音乐应切到 idle");
  });

  test("从 running 切到 over 时音乐切到 silent", () => {
    const prev = makeState({
      boardSize: 4,
      snake: [
        { x: 3, y: 1 },
        { x: 2, y: 1 },
        { x: 1, y: 1 },
      ],
    });
    const next = stepGame(prev);
    const audio = deriveAudioStateChange(prev, next, "tick", {
      origin: "system",
      audioUnlocked: true,
    });
    assert(audio.musicMode === "silent", "结束后音乐应静音");
  });

  test("吃到果子时产生 eat 音效", () => {
    const prev = makeState({ food: { x: 4, y: 2 } });
    const next = stepGame(prev, sequenceRandom([0]));
    const audio = deriveAudioStateChange(prev, next, "tick", {
      origin: "system",
      audioUnlocked: true,
    });
    assert(audio.effects.includes("eat"), "应产生 eat 音效");
  });

  test("撞墙时产生 wall 和 fail 音效", () => {
    const prev = makeState({
      boardSize: 4,
      snake: [
        { x: 3, y: 1 },
        { x: 2, y: 1 },
        { x: 1, y: 1 },
      ],
    });
    const next = stepGame(prev);
    const audio = deriveAudioStateChange(prev, next, "tick", {
      origin: "system",
      audioUnlocked: true,
    });
    assert(audio.effects[0] === "wall", "撞墙应先产生 wall 音效");
    assert(audio.effects[1] === "fail", "撞墙后应产生 fail 音效");
  });

  test("自撞时只产生 fail 音效", () => {
    const prev = makeState({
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
    const next = stepGame(prev);
    const audio = deriveAudioStateChange(prev, next, "tick", {
      origin: "system",
      audioUnlocked: true,
    });
    assert(audio.effects.length === 1, "自撞只应有一个音效");
    assert(audio.effects[0] === "fail", "自撞应产生 fail 音效");
  });

  test("按钮点击会产生 button 音效", () => {
    const state = makeState();
    const audio = deriveAudioStateChange(state, state, "control-click", {
      origin: "button",
      audioUnlocked: true,
    });
    assert(audio.effects.length === 1, "按钮点击应产生一个音效");
    assert(audio.effects[0] === "button", "按钮点击应产生 button 音效");
  });

  test("静音开关不改变音乐模式推导", () => {
    const prev = makeState();
    const next = togglePause(prev);
    const audio = deriveAudioStateChange(prev, next, "pause-toggle", {
      origin: "button",
      audioUnlocked: true,
    });
    assert(audio.musicMode === "idle", "静音开关不应影响状态到音乐模式的推导");
  });

  test("首次交互后不再重复要求解锁音频", () => {
    const prev = createGameState({ random: () => 0 });
    const next = togglePause(prev);
    const firstAudio = deriveAudioStateChange(prev, next, "direction-input", {
      origin: "keyboard",
      audioUnlocked: false,
    });
    const secondAudio = deriveAudioStateChange(next, next, "pause-toggle", {
      origin: "keyboard",
      audioUnlocked: true,
    });
    assert(firstAudio.shouldUnlock === true, "首次交互应要求解锁");
    assert(secondAudio.shouldUnlock === false, "已解锁后不应重复要求解锁");
  });

  test("音频状态文案在未交互时显示等待首次交互", () => {
    const text = formatAudioStatus({
      supported: true,
      lastError: "",
      isMuted: false,
      audioUnlocked: false,
      contextState: "suspended",
      musicMode: "idle",
    });
    assert(text === "声音状态：等待首次交互", "未交互时应提示等待首次交互");
  });

  test("音频状态文案在运行中显示游戏音乐播放中", () => {
    const text = formatAudioStatus({
      supported: true,
      lastError: "",
      isMuted: false,
      audioUnlocked: true,
      contextState: "running",
      musicMode: "playing",
    });
    assert(text === "声音状态：游戏音乐播放中", "运行中应显示游戏音乐播放中");
  });

  test("音频状态文案在暂停时显示待机音乐播放中", () => {
    const text = formatAudioStatus({
      supported: true,
      lastError: "",
      isMuted: false,
      audioUnlocked: true,
      contextState: "running",
      musicMode: "idle",
    });
    assert(text === "声音状态：待机音乐播放中", "暂停时应显示待机音乐播放中");
  });

  test("音频状态文案在静音时优先显示已静音", () => {
    const text = formatAudioStatus({
      supported: true,
      lastError: "",
      isMuted: true,
      audioUnlocked: true,
      contextState: "running",
      musicMode: "playing",
    });
    assert(text === "声音状态：已静音", "静音时应优先显示已静音");
  });

  test("音频状态文案在重开回 ready 时映射为待机音乐播放中", () => {
    const next = createGameState({ random: () => 0 });
    const audio = deriveAudioStateChange(makeState(), next, "restart", {
      origin: "button",
      audioUnlocked: true,
    });
    const text = formatAudioStatus({
      supported: true,
      lastError: "",
      isMuted: false,
      audioUnlocked: true,
      contextState: "running",
      musicMode: audio.musicMode,
    });
    assert(text === "声音状态：待机音乐播放中", "重开后应回到待机音乐文案");
  });

  return results;
}

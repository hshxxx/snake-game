import {
  createGameState,
  restartGame,
  setDirection,
  stepGame,
  togglePause,
} from "./snake-logic.js";
import { createAudioController } from "./audio-controller.js";
import {
  deriveAudioStateChange,
  formatAudioStatus,
  resolveMusicMode,
} from "./audio-events.js";

const TICK_MS = 160;

export function initSnakeGame(root = document) {
  const board = root.querySelector("#board");
  const scoreNode = root.querySelector("#score");
  const statusNode = root.querySelector("#status");
  const audioStatusNode = root.querySelector("#audio-status");
  const pauseButton = root.querySelector("#pause-button");
  const restartButton = root.querySelector("#restart-button");
  const soundButton = root.querySelector("#sound-button");
  const directionButtons = root.querySelectorAll("[data-direction]");

  let state = createGameState();
  let timerId = null;
  let isMuted = false;
  let audioUnlocked = false;
  const audio = createAudioController();

  function renderAudioStatus(nextMusicMode = resolveMusicMode(state.status)) {
    const debug = audio.getDebugState();
    audioStatusNode.textContent = formatAudioStatus({
      supported: debug.supported,
      lastError: debug.lastError,
      isMuted,
      audioUnlocked,
      contextState: debug.contextState,
      musicMode: nextMusicMode,
    });
  }

  function unlockAudioIfNeeded(shouldUnlock) {
    if (!shouldUnlock || audioUnlocked) {
      return;
    }

    audio.unlock();
    audioUnlocked = true;
  }

  function commitState(nextState, cause, options = {}) {
    const prevState = state;
    const audioState = deriveAudioStateChange(prevState, nextState, cause, {
      origin: options.origin,
      audioUnlocked,
    });

    unlockAudioIfNeeded(audioState.shouldUnlock);

    const immediateEffects = [];
    const deferredEffects = [];

    for (const effect of audioState.effects) {
      if (effect === "button") {
        immediateEffects.push(effect);
      } else {
        deferredEffects.push(effect);
      }
    }

    for (const effect of immediateEffects) {
      audio.playEffect(effect);
    }

    state = nextState;

    render();
    audio.syncMusic(audioState.musicMode);
    renderAudioStatus(audioState.musicMode);

    for (const effect of deferredEffects) {
      audio.playEffect(effect);
    }
  }

  function ensureRunningTimer() {
    if (timerId !== null) {
      return;
    }

    timerId = window.setInterval(() => {
      const nextState = stepGame(state);
      commitState(nextState, "tick");

      if (nextState.status !== "running") {
        stopTimer();
      }
    }, TICK_MS);
  }

  function stopTimer() {
    if (timerId === null) {
      return;
    }

    window.clearInterval(timerId);
    timerId = null;
  }

  function applyDirection(direction, origin) {
    const nextState = setDirection(state, direction);
    const acceptedInput = nextState !== state;

    let finalState = nextState;

    if (state.status === "ready" && acceptedInput) {
      finalState = togglePause(nextState);
    }

    commitState(finalState, "direction-input", { origin });

    if (finalState.status === "running") {
      ensureRunningTimer();
    }
  }

  function buildBoard() {
    const fragment = document.createDocumentFragment();
    const totalCells = state.boardSize * state.boardSize;

    for (let index = 0; index < totalCells; index += 1) {
      const cell = document.createElement("div");
      cell.className = "cell";
      fragment.appendChild(cell);
    }

    board.replaceChildren(fragment);
  }

  function render() {
    const cells = board.children;
    const snakeCells = new Set(
      state.snake.map((segment) => segment.y * state.boardSize + segment.x),
    );
    const head = state.snake[0];
    const headIndex = head.y * state.boardSize + head.x;
    const foodIndex = state.food
      ? state.food.y * state.boardSize + state.food.x
      : -1;

    for (let index = 0; index < cells.length; index += 1) {
      const cell = cells[index];
      cell.className = "cell";

      if (snakeCells.has(index)) {
        cell.classList.add("cell--snake");
      }

      if (index === headIndex) {
        cell.classList.add("cell--head");
      }

      if (index === foodIndex) {
        cell.classList.add("cell--food");
      }
    }

    scoreNode.textContent = String(state.score);
    statusNode.textContent = state.message;
    pauseButton.textContent =
      state.status === "ready"
        ? "开始"
        : state.status === "running"
          ? "暂停"
        : state.status === "paused"
          ? "继续"
          : "再来一局";
    soundButton.textContent = isMuted ? "声音：关" : "声音：开";
  }

  function handleKeydown(event) {
    const key = event.key.toLowerCase();
    const mapping = {
      arrowup: "up",
      w: "up",
      arrowdown: "down",
      s: "down",
      arrowleft: "left",
      a: "left",
      arrowright: "right",
      d: "right",
    };

    if (key === " ") {
      event.preventDefault();
      const nextState = togglePause(state);
      commitState(nextState, "pause-toggle", { origin: "keyboard" });

      if (nextState.status === "running") {
        ensureRunningTimer();
      } else {
        stopTimer();
      }
      return;
    }

    const direction = mapping[key];
    if (!direction) {
      return;
    }

    event.preventDefault();
    applyDirection(direction, "keyboard");
  }

  pauseButton.addEventListener("click", () => {
    if (state.status === "over") {
      stopTimer();
      commitState(restartGame(), "restart", { origin: "button" });
      return;
    }

    const nextState = togglePause(state);
    commitState(nextState, "pause-toggle", { origin: "button" });

    if (nextState.status === "running") {
      ensureRunningTimer();
    } else {
      stopTimer();
    }
  });

  restartButton.addEventListener("click", () => {
    stopTimer();
    commitState(restartGame(), "restart", { origin: "button" });
  });

  for (const button of directionButtons) {
    button.addEventListener("click", () => {
      const { direction } = button.dataset;
      applyDirection(direction, "button");
    });
  }

  soundButton.addEventListener("click", () => {
    const audioState = deriveAudioStateChange(state, state, "control-click", {
      origin: "button",
      audioUnlocked,
    });

    unlockAudioIfNeeded(audioState.shouldUnlock);

    if (!isMuted) {
      for (const effect of audioState.effects) {
        audio.playEffect(effect);
      }
    }

    isMuted = !isMuted;
    audio.setMuted(isMuted);

    if (!isMuted) {
      for (const effect of audioState.effects) {
        audio.playEffect(effect);
      }
    }

    audio.syncMusic(audioState.musicMode);
    render();
    renderAudioStatus(audioState.musicMode);
  });

  document.addEventListener("keydown", handleKeydown);
  window.addEventListener("beforeunload", () => {
    audio.dispose();
  });

  buildBoard();
  render();
  const initialMusicMode = resolveMusicMode(state.status);
  audio.syncMusic(initialMusicMode);
  renderAudioStatus(initialMusicMode);
}

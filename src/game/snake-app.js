import {
  createGameState,
  restartGame,
  setDirection,
  stepGame,
  togglePause,
} from "./snake-logic.js";

const TICK_MS = 160;

export function initSnakeGame(root = document) {
  const board = root.querySelector("#board");
  const scoreNode = root.querySelector("#score");
  const statusNode = root.querySelector("#status");
  const pauseButton = root.querySelector("#pause-button");
  const restartButton = root.querySelector("#restart-button");
  const directionButtons = root.querySelectorAll("[data-direction]");

  let state = createGameState();
  let timerId = null;

  function ensureRunningTimer() {
    if (timerId !== null) {
      return;
    }

    timerId = window.setInterval(() => {
      state = stepGame(state);
      render();

      if (state.status !== "running") {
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

  function applyDirection(direction) {
    const nextState = setDirection(state, direction);
    const acceptedInput = nextState !== state;

    state = nextState;

    if (state.status === "ready" && acceptedInput) {
      state = togglePause(state);
    }

    if (state.status === "running") {
      ensureRunningTimer();
    }

    render();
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
      state = togglePause(state);

      if (state.status === "running") {
        ensureRunningTimer();
      } else {
        stopTimer();
      }

      render();
      return;
    }

    const direction = mapping[key];
    if (!direction) {
      return;
    }

    event.preventDefault();
    applyDirection(direction);
  }

  pauseButton.addEventListener("click", () => {
    if (state.status === "over") {
      stopTimer();
      state = restartGame();
      render();
      return;
    }

    state = togglePause(state);

    if (state.status === "running") {
      ensureRunningTimer();
    } else {
      stopTimer();
    }

    render();
  });

  restartButton.addEventListener("click", () => {
    stopTimer();
    state = restartGame();
    render();
  });

  for (const button of directionButtons) {
    button.addEventListener("click", () => {
      const { direction } = button.dataset;
      applyDirection(direction);
    });
  }

  document.addEventListener("keydown", handleKeydown);

  buildBoard();
  render();
}

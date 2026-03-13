export function resolveMusicMode(status) {
  if (status === "running") {
    return "playing";
  }

  if (status === "ready" || status === "paused") {
    return "idle";
  }

  return "silent";
}

export function formatAudioStatus(options) {
  if (!options.supported) {
    return "声音状态：当前浏览器不支持 Web Audio";
  }

  if (options.lastError) {
    return `声音状态：${options.lastError}`;
  }

  if (options.isMuted) {
    return "声音状态：已静音";
  }

  if (!options.audioUnlocked) {
    return "声音状态：等待首次交互";
  }

  if (options.contextState !== "running") {
    return `声音状态：音频上下文 ${options.contextState}`;
  }

  if (options.musicMode === "playing") {
    return "声音状态：游戏音乐播放中";
  }

  if (options.musicMode === "idle") {
    return "声音状态：待机音乐播放中";
  }

  return "声音状态：音频已解锁";
}

export function deriveAudioStateChange(
  prevState,
  nextState,
  cause,
  options = {},
) {
  const origin = options.origin ?? "system";
  const audioUnlocked = options.audioUnlocked ?? false;
  const effects = [];

  if (origin === "button") {
    effects.push("button");
  }

  if (cause === "tick" && nextState.score > prevState.score) {
    effects.push("eat");
  }

  if (cause === "tick" && prevState.status === "running" && nextState.status === "over") {
    if (nextState.message.includes("撞墙")) {
      effects.push("wall");
    }

    effects.push("fail");
  }

  const shouldUnlock =
    !audioUnlocked && (origin === "button" || origin === "keyboard");

  return {
    shouldUnlock,
    musicMode: resolveMusicMode(nextState.status),
    effects,
  };
}

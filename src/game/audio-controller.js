const MASTER_VOLUME = 0.42;

function createTone(context, destination, options) {
  const startAt = options.startAt ?? context.currentTime + 0.015;
  const attack = options.attack ?? 0.01;
  const release = options.release ?? 0.06;
  const duration = options.duration ?? 0.12;
  const volume = options.volume ?? 0.04;
  const endAt = startAt + duration;

  const oscillator = context.createOscillator();
  const gain = context.createGain();

  oscillator.type = options.wave ?? "triangle";
  oscillator.frequency.setValueAtTime(options.frequency, startAt);

  if (options.slideTo) {
    oscillator.frequency.linearRampToValueAtTime(options.slideTo, endAt);
  }

  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.linearRampToValueAtTime(volume, startAt + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, endAt + release);

  oscillator.connect(gain);
  gain.connect(destination);

  oscillator.start(startAt);
  oscillator.stop(endAt + release);
}

function frequency(note) {
  return 440 * 2 ** ((note - 69) / 12);
}

export function createAudioController() {
  let audioContext = null;
  let masterGain = null;
  let muted = false;
  let musicMode = "silent";
  let musicTimerId = null;
  let musicStep = 0;
  let resumePromise = null;
  let lastError = "";

  function ensureContext() {
    if (audioContext) {
      return audioContext;
    }

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      lastError = "当前浏览器不支持 Web Audio。";
      return null;
    }

    audioContext = new AudioContextClass();
    masterGain = audioContext.createGain();
    masterGain.gain.value = 0;
    masterGain.connect(audioContext.destination);
    return audioContext;
  }

  function setMasterVolume() {
    if (!audioContext || !masterGain) {
      return;
    }

    const target = muted ? 0.0001 : MASTER_VOLUME;
    masterGain.gain.cancelScheduledValues(audioContext.currentTime);
    masterGain.gain.setTargetAtTime(target, audioContext.currentTime, 0.02);
  }

  function resumeContext() {
    const context = ensureContext();
    if (!context) {
      return Promise.resolve(null);
    }

    if (context.state === "running") {
      setMasterVolume();
      return Promise.resolve(context);
    }

    if (resumePromise) {
      return resumePromise;
    }

    resumePromise = context.resume()
      .catch((error) => {
        lastError = error instanceof Error ? error.message : String(error);
        return null;
      })
      .then(() => {
        resumePromise = null;
        setMasterVolume();

        if (context.state !== "running" && !lastError) {
          lastError = "AudioContext 未进入 running 状态。";
        }

        return context.state === "running" ? context : null;
      });

    return resumePromise;
  }

  function stopMusicLoop() {
    if (musicTimerId !== null) {
      window.clearInterval(musicTimerId);
      musicTimerId = null;
    }
  }

  function playPattern(mode) {
    if (
      !audioContext ||
      !masterGain ||
      muted ||
      audioContext.state !== "running"
    ) {
      return;
    }

    const patterns = {
      idle: {
        interval: 1100,
        notes: [
          [57, 0.18, "sine", 0.028],
          [60, 0.24, "triangle", 0.04],
          [64, 0.3, "triangle", 0.05],
        ],
      },
      playing: {
        interval: 620,
        notes: [
          [64, 0.14, "square", 0.05],
          [67, 0.14, "triangle", 0.06],
          [71, 0.14, "square", 0.05],
          [72, 0.18, "triangle", 0.07],
        ],
      },
    };

    const pattern = patterns[mode];
    if (!pattern) {
      return;
    }

    const note = pattern.notes[musicStep % pattern.notes.length];
    musicStep += 1;

    createTone(audioContext, masterGain, {
      frequency: frequency(note[0]),
      duration: note[1],
      wave: note[2],
      volume: note[3],
      attack: 0.01,
      release: 0.08,
    });
  }

  function startMusicLoop(mode) {
    if (
      !audioContext ||
      muted ||
      mode === "silent" ||
      audioContext.state !== "running"
    ) {
      return;
    }

    stopMusicLoop();
    musicStep = 0;

    const interval = mode === "playing" ? 620 : 1100;
    playPattern(mode);
    musicTimerId = window.setInterval(() => {
      playPattern(mode);
    }, interval);
  }

  function unlock() {
    void resumeContext().then((context) => {
      if (!context) {
        return;
      }

      if (musicMode !== "silent" && musicTimerId === null && !muted) {
        startMusicLoop(musicMode);
      }
    });
  }

  function setMuted(nextMuted) {
    muted = nextMuted;
    setMasterVolume();

    if (!audioContext) {
      return;
    }

    if (muted || musicMode === "silent") {
      stopMusicLoop();
      return;
    }

    if (musicTimerId === null) {
      startMusicLoop(musicMode);
    }
  }

  function syncMusic(nextMode) {
    musicMode = nextMode;

    if (!audioContext) {
      return;
    }

    if (musicMode === "silent" || muted) {
      stopMusicLoop();
      return;
    }

    if (audioContext.state === "running") {
      startMusicLoop(musicMode);
      return;
    }

    void resumeContext().then((context) => {
      if (!context || muted || musicMode === "silent") {
        return;
      }

      startMusicLoop(musicMode);
    });
  }

  function playEffect(type) {
    const context = ensureContext();

    if (!context || !masterGain || muted) {
      return;
    }

    const emit = () => {
      if (!audioContext || !masterGain || muted || audioContext.state !== "running") {
        return;
      }

      const now = audioContext.currentTime;

      if (type === "button") {
        createTone(audioContext, masterGain, {
          frequency: frequency(79),
          duration: 0.06,
          wave: "square",
          volume: 0.06,
          attack: 0.003,
          release: 0.035,
        });
        return;
      }

      if (type === "eat") {
        createTone(audioContext, masterGain, {
          frequency: frequency(72),
          duration: 0.1,
          wave: "triangle",
          volume: 0.08,
          attack: 0.004,
          release: 0.05,
        });
        createTone(audioContext, masterGain, {
          frequency: frequency(81),
          duration: 0.14,
          wave: "triangle",
          volume: 0.09,
          attack: 0.004,
          release: 0.06,
          startAt: now + 0.06,
        });
        return;
      }

      if (type === "wall") {
        createTone(audioContext, masterGain, {
          frequency: 140,
          slideTo: 70,
          duration: 0.18,
          wave: "square",
          volume: 0.1,
          attack: 0.002,
          release: 0.08,
        });
        return;
      }

      if (type === "fail") {
        createTone(audioContext, masterGain, {
          frequency: frequency(59),
          slideTo: frequency(53),
          duration: 0.2,
          wave: "sawtooth",
          volume: 0.08,
          attack: 0.01,
          release: 0.1,
        });
        createTone(audioContext, masterGain, {
          frequency: frequency(52),
          slideTo: frequency(45),
          duration: 0.28,
          wave: "triangle",
          volume: 0.1,
          attack: 0.01,
          release: 0.14,
          startAt: now + 0.1,
        });
      }
    };

    if (audioContext.state === "running") {
      emit();
      return;
    }

    void resumeContext().then((context) => {
      if (!context) {
        return;
      }

      emit();
    });
  }

  function dispose() {
    stopMusicLoop();

    if (!audioContext) {
      return;
    }

    void audioContext.close();
    audioContext = null;
    masterGain = null;
  }

  return {
    unlock,
    setMuted,
    syncMusic,
    playEffect,
    getDebugState() {
      return {
        supported: Boolean(window.AudioContext || window.webkitAudioContext),
        hasContext: Boolean(audioContext),
        contextState: audioContext?.state ?? "unavailable",
        muted,
        musicMode,
        lastError,
      };
    },
    dispose,
  };
}

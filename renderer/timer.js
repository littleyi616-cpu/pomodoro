// timer.js — Drift-free Pomodoro timer engine
const Timer = (() => {
  // Config
  let workDuration = 25 * 60;   // seconds
  let breakDuration = 5 * 60;   // seconds

  // State
  const State = { IDLE: 'idle', RUNNING: 'running', PAUSED: 'paused', BREAK: 'break' };
  let status = State.IDLE;
  let targetEndTime = null;     // timestamp (ms) when timer ends
  let remainingSeconds = 0;
  let totalDuration = 0;
  let intervalId = null;

  // Callbacks
  let tickCallbacks = [];
  let completeCallbacks = [];
  let phaseEndCallbacks = []; // fires when work phase ends (before break starts)

  function setDurations(workMin, breakMin) {
    workDuration = workMin * 60;
    breakDuration = breakMin * 60;
    if (status === State.IDLE) {
      remainingSeconds = workDuration;
      totalDuration = workDuration;
    }
  }

  function start() {
    if (status === State.RUNNING) return;

    if (status === State.PAUSED) {
      // Resume: recalculate target end time
      targetEndTime = Date.now() + remainingSeconds * 1000;
    } else {
      // Fresh start
      if (status === State.BREAK) {
        remainingSeconds = breakDuration;
        totalDuration = breakDuration;
      } else {
        remainingSeconds = workDuration;
        totalDuration = workDuration;
      }
      targetEndTime = Date.now() + remainingSeconds * 1000;
    }

    status = State.RUNNING;
    startInterval();
  }

  function pause() {
    if (status !== State.RUNNING) return;
    // Save remaining time precisely
    remainingSeconds = Math.max(0, Math.ceil((targetEndTime - Date.now()) / 1000));
    status = State.PAUSED;
    stopInterval();
    notifyTick();
  }

  function reset() {
    status = State.IDLE;
    targetEndTime = null;
    remainingSeconds = workDuration;
    totalDuration = workDuration;
    stopInterval();
    notifyTick();
  }

  function getState() {
    const secs = getRemainingSeconds();
    const elapsed = totalDuration - secs;
    const progress = totalDuration > 0 ? elapsed / totalDuration : 0;

    return {
      status,
      remainingSeconds: secs,
      totalDuration,
      progress: Math.min(1, Math.max(0, progress)),
      isWorkPhase: status !== State.BREAK || (status === State.IDLE),
    };
  }

  function getRemainingSeconds() {
    if (status === State.RUNNING && targetEndTime) {
      return Math.max(0, Math.ceil((targetEndTime - Date.now()) / 1000));
    }
    if (status === State.IDLE) {
      return workDuration;
    }
    return remainingSeconds;
  }

  function startInterval() {
    stopInterval();
    intervalId = setInterval(() => {
      const state = getState();
      notifyTick();

      if (state.remainingSeconds <= 0 && status === State.RUNNING) {
        // Timer finished!
        if (state.isWorkPhase) {
          // Work phase completed — notify before auto-switching to break
          notifyPhaseEnd();
          // Switch to break
          remainingSeconds = breakDuration;
          totalDuration = breakDuration;
          targetEndTime = Date.now() + remainingSeconds * 1000;
          status = State.BREAK;
          notifyComplete('work');
          notifyTick();
        } else {
          // Break finished — go back to idle
          status = State.IDLE;
          remainingSeconds = workDuration;
          totalDuration = workDuration;
          targetEndTime = null;
          stopInterval();
          notifyComplete('break');
          notifyTick();
        }
      }
    }, 200);
  }

  function stopInterval() {
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
  }

  // Callback registration
  function onTick(cb) { tickCallbacks.push(cb); }
  function onComplete(cb) { completeCallbacks.push(cb); }
  function onPhaseEnd(cb) { phaseEndCallbacks.push(cb); }

  function notifyTick() {
    const state = getState();
    tickCallbacks.forEach(cb => cb(state));
  }

  function notifyComplete(phase) {
    completeCallbacks.forEach(cb => cb(phase, getState()));
  }

  function notifyPhaseEnd() {
    phaseEndCallbacks.forEach(cb => cb());
  }

  // Returns minutes:seconds string
  function formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  return {
    State,
    start,
    pause,
    reset,
    getState,
    setDurations,
    onTick,
    onComplete,
    onPhaseEnd,
    formatTime,
  };
})();

// app.js — Main entry point, wires all modules together
document.addEventListener('DOMContentLoaded', () => {
  // ===== DOM refs =====
  const $time = document.getElementById('time');
  const $phaseLabel = document.getElementById('phase-label');
  const $progressCircle = document.getElementById('progress-circle');
  const $btnStart = document.getElementById('btn-start');
  const $btnPause = document.getElementById('btn-pause');
  const $btnReset = document.getElementById('btn-reset');
  const $workDuration = document.getElementById('work-duration');
  const $breakDuration = document.getElementById('break-duration');
  const $taskList = document.getElementById('task-list');
  const $newTaskInput = document.getElementById('new-task-input');
  const $btnAddTask = document.getElementById('btn-add-task');
  const $activeTaskInfo = document.getElementById('active-task-info');
  const $activeTaskName = document.getElementById('active-task-name');
  const $btnClearTask = document.getElementById('btn-clear-task');
  const $statPomodoros = document.getElementById('stat-pomodoros');
  const $statFocusTime = document.getElementById('stat-focus-time');

  // ===== Electron Store access =====
  // We access electron-store through IPC, but since we can't directly require it
  // in renderer, we use a simple localStorage-based approach.
  // Actually, let's use a regular object that persists via main process.
  // For simplicity, we'll use a Store abstraction backed by the preload API.
  // Since electron-store v11 uses ESM and we're in commonjs, let's use a simple
  // JSON-file store accessed via IPC.

  // We'll define a simple store interface using IPC + the main process
  // But wait — we didn't set up IPC for store operations.
  // Let's use localStorage for now, which works perfectly for this use case
  // and doesn't need any additional IPC setup.

  // ===== Simple localStorage-backed store =====
  const store = {
    get(key) {
      try {
        const raw = localStorage.getItem('pomodoro_' + key);
        return raw ? JSON.parse(raw) : undefined;
      } catch { return undefined; }
    },
    set(key, value) {
      try {
        localStorage.setItem('pomodoro_' + key, JSON.stringify(value));
      } catch { /* ignore quota errors */ }
    },
  };

  // ===== Init modules =====
  TaskManager.init(store);
  StatsManager.init(store);

  // ===== Load settings =====
  const savedWork = store.get('workDuration') || 25;
  const savedBreak = store.get('breakDuration') || 5;
  $workDuration.value = savedWork;
  $breakDuration.value = savedBreak;
  Timer.setDurations(savedWork, savedBreak);

  // ===== Helper: Update UI from timer state =====
  function updateTimerUI(state) {
    $time.textContent = Timer.formatTime(state.remainingSeconds);

    // Update progress ring
    const circumference = 2 * Math.PI * 85; // r=85
    const offset = circumference * (1 - state.progress);
    $progressCircle.setAttribute('stroke-dasharray', circumference);
    $progressCircle.setAttribute('stroke-dashoffset', offset);

    // Update phase label
    if (state.status === Timer.State.IDLE) {
      $phaseLabel.textContent = '准备开始';
      $phaseLabel.className = '';
    } else if (state.status === Timer.State.BREAK || (state.status === Timer.State.IDLE && !state.isWorkPhase)) {
      $phaseLabel.textContent = '休息中 ☕';
      $phaseLabel.className = 'break';
      $progressCircle.style.stroke = '#27ae60';
    } else {
      $phaseLabel.textContent = '工作中 🎯';
      $phaseLabel.className = 'working';
      $progressCircle.style.stroke = '#e74c3c';
    }

    // Update tray
    if (window.electronAPI) {
      const label = state.status === Timer.State.BREAK ? '☕' : '🍅';
      const tip = `${label} ${Timer.formatTime(state.remainingSeconds)} - ${$phaseLabel.textContent.replace(/[🎯☕]/g, '').trim()}`;
      window.electronAPI.updateTrayTime(tip);
    }
  }

  function updateButtonStates() {
    const state = Timer.getState();
    if (state.status === Timer.State.RUNNING) {
      $btnStart.disabled = true;
      $btnPause.disabled = false;
      $btnStart.textContent = '计时中...';
      $btnPause.textContent = '暂停';
    } else if (state.status === Timer.State.PAUSED) {
      $btnStart.disabled = false;
      $btnPause.disabled = true;
      $btnStart.textContent = '继续';
      $btnPause.textContent = '已暂停';
    } else {
      $btnStart.disabled = false;
      $btnPause.disabled = true;
      $btnStart.textContent = '开始';
      $btnPause.textContent = '暂停';
    }
  }

  // ===== Render task list =====
  function renderTasks() {
    const tasks = TaskManager.getTasks();
    const activeTask = TaskManager.getActiveTask();

    $taskList.innerHTML = '';
    tasks.forEach(task => {
      const li = document.createElement('li');
      if (activeTask && task.id === activeTask.id) {
        li.classList.add('active-task');
      }

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'task-checkbox';
      checkbox.checked = task.completed;
      checkbox.addEventListener('change', () => TaskManager.toggleTask(task.id, store));

      const span = document.createElement('span');
      span.className = 'task-text' + (task.completed ? ' done' : '');
      span.textContent = task.text;

      const pomos = document.createElement('span');
      pomos.className = 'task-pomos';
      pomos.textContent = task.pomodoros > 0 ? `🍅×${task.pomodoros}` : '';

      const delBtn = document.createElement('button');
      delBtn.className = 'task-delete';
      delBtn.innerHTML = '✕';
      delBtn.title = '删除任务';
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        TaskManager.deleteTask(task.id, store);
      });

      li.addEventListener('click', (e) => {
        if (e.target === checkbox || e.target === delBtn) return;
        if (!task.completed) {
          TaskManager.setActiveTask(task.id, store);
        }
      });

      li.appendChild(checkbox);
      li.appendChild(span);
      li.appendChild(pomos);
      li.appendChild(delBtn);
      $taskList.appendChild(li);
    });

    // Active task info
    if (activeTask) {
      $activeTaskInfo.classList.remove('hidden');
      $activeTaskName.textContent = activeTask.text;
    } else {
      $activeTaskInfo.classList.add('hidden');
    }
  }

  // ===== Render stats =====
  function renderStats() {
    const stats = StatsManager.getTodayStats();
    $statPomodoros.textContent = stats.pomodoros;
    $statFocusTime.textContent = StatsManager.formatFocusTime(stats.focusMinutes);
  }

  // ===== Event: Timer tick =====
  Timer.onTick((state) => {
    updateTimerUI(state);
    updateButtonStates();
  });

  // ===== Event: Timer phase ended (work completed) =====
  Timer.onPhaseEnd(() => {
    const workMin = parseInt($workDuration.value) || 25;
    StatsManager.recordPomodoro(workMin, store);
    TaskManager.incrementPomodoro(store);
    renderStats();
    renderTasks();

    // Desktop notification
    if (window.electronAPI) {
      window.electronAPI.sendNotification('🍅 番茄钟', '工作时间结束！休息一下吧~');
    }
  });

  // ===== Event: Timer complete (break finished) =====
  Timer.onComplete((phase) => {
    if (phase === 'break') {
      // Stop the timer, go back to idle
      updateButtonStates();
      Timer.reset();
      updateTimerUI(Timer.getState());
      $progressCircle.style.stroke = '#e74c3c';

      if (window.electronAPI) {
        window.electronAPI.sendNotification('☕ 休息结束', '休息时间到，开始新的番茄钟吧！');
        window.electronAPI.updateTrayTooltip('番茄钟 — 就绪');
      }
    }
  });

  // ===== Button events =====
  $btnStart.addEventListener('click', () => {
    const state = Timer.getState();
    if (state.status === Timer.State.PAUSED || state.status === Timer.State.IDLE || state.status === Timer.State.BREAK) {
      Timer.start();
    }
    updateButtonStates();
  });

  $btnPause.addEventListener('click', () => {
    Timer.pause();
    updateButtonStates();
  });

  $btnReset.addEventListener('click', () => {
    Timer.reset();
    updateTimerUI(Timer.getState());
    updateButtonStates();
    $progressCircle.style.stroke = '#e74c3c';
    if (window.electronAPI) {
      window.electronAPI.updateTrayTooltip('番茄钟 — 就绪');
    }
  });

  // ===== Settings events =====
  $workDuration.addEventListener('change', () => {
    const val = Math.max(1, Math.min(120, parseInt($workDuration.value) || 25));
    $workDuration.value = val;
    store.set('workDuration', val);
    Timer.setDurations(val, parseInt($breakDuration.value) || 5);
    Timer.reset();
    updateTimerUI(Timer.getState());
    updateButtonStates();
    if (window.electronAPI) {
      window.electronAPI.updateTrayTooltip('番茄钟 — 就绪');
    }
  });

  $breakDuration.addEventListener('change', () => {
    const val = Math.max(1, Math.min(60, parseInt($breakDuration.value) || 5));
    $breakDuration.value = val;
    store.set('breakDuration', val);
    Timer.setDurations(parseInt($workDuration.value) || 25, val);
    Timer.reset();
    updateTimerUI(Timer.getState());
    updateButtonStates();
    if (window.electronAPI) {
      window.electronAPI.updateTrayTooltip('番茄钟 — 就绪');
    }
  });

  // ===== Task events =====
  $btnAddTask.addEventListener('click', () => {
    const text = $newTaskInput.value.trim();
    if (text) {
      TaskManager.addTask(text, store);
      $newTaskInput.value = '';
      $newTaskInput.focus();
    }
  });

  $newTaskInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      $btnAddTask.click();
    }
  });

  $btnClearTask.addEventListener('click', () => {
    TaskManager.clearActiveTask(store);
  });

  // ===== Task/Stats change listeners =====
  TaskManager.onChange(() => renderTasks());
  StatsManager.onChange(() => renderStats());

  // ===== Initial render =====
  updateTimerUI(Timer.getState());
  updateButtonStates();
  renderTasks();
  renderStats();

  // ===== Initial tray =====
  if (window.electronAPI) {
    window.electronAPI.updateTrayTooltip('番茄钟 — 就绪');
  }

  console.log('🍅 番茄钟已就绪');
});

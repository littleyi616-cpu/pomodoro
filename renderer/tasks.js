// tasks.js — Task list management
const TaskManager = (() => {
  let tasks = [];
  let activeTaskId = null;
  let onTasksChangeCallback = null;

  function init(store) {
    // Load today's tasks from electron-store
    const today = getTodayKey();
    const saved = store.get('tasks') || {};
    tasks = saved[today] || [];
    activeTaskId = store.get('activeTaskId') || null;

    // Ensure active task still exists
    if (activeTaskId && !tasks.find(t => t.id === activeTaskId)) {
      activeTaskId = null;
    }
  }

  function save(store) {
    const today = getTodayKey();
    const saved = store.get('tasks') || {};
    saved[today] = tasks;
    store.set('tasks', saved);
    store.set('activeTaskId', activeTaskId);
    notifyChange();
  }

  function getTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function addTask(text, store) {
    const task = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      text,
      pomodoros: 0,
      completed: false,
    };
    tasks.push(task);

    // Auto-select if no active task
    if (!activeTaskId) {
      activeTaskId = task.id;
    }

    save(store);
    return task;
  }

  function deleteTask(id, store) {
    tasks = tasks.filter(t => t.id !== id);
    if (activeTaskId === id) {
      activeTaskId = tasks.length > 0 ? tasks[0].id : null;
    }
    save(store);
  }

  function toggleTask(id, store) {
    const task = tasks.find(t => t.id === id);
    if (task) {
      task.completed = !task.completed;
      save(store);
    }
  }

  function setActiveTask(id, store) {
    activeTaskId = id;
    save(store);
  }

  function clearActiveTask(store) {
    activeTaskId = null;
    save(store);
  }

  function incrementPomodoro(store) {
    if (activeTaskId) {
      const task = tasks.find(t => t.id === activeTaskId);
      if (task) {
        task.pomodoros++;
        save(store);
      }
    }
  }

  function getActiveTask() {
    if (!activeTaskId) return null;
    return tasks.find(t => t.id === activeTaskId) || null;
  }

  function getTasks() {
    return [...tasks];
  }

  function getTodayPomodoros() {
    return tasks.reduce((sum, t) => sum + t.pomodoros, 0);
  }

  function onChange(cb) {
    onTasksChangeCallback = cb;
  }

  function notifyChange() {
    if (onTasksChangeCallback) onTasksChangeCallback(getTasks(), getActiveTask());
  }

  return {
    init,
    save,
    addTask,
    deleteTask,
    toggleTask,
    setActiveTask,
    clearActiveTask,
    incrementPomodoro,
    getActiveTask,
    getTasks,
    getTodayPomodoros,
    onChange,
  };
})();

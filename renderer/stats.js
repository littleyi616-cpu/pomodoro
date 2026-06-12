// stats.js — Daily statistics tracking
const StatsManager = (() => {
  let todayStats = { pomodoros: 0, focusMinutes: 0 };
  let onStatsChangeCallback = null;

  function init(store) {
    const today = getTodayKey();
    const saved = store.get('stats') || {};
    todayStats = saved[today] || { pomodoros: 0, focusMinutes: 0 };
    notifyChange();
  }

  function getTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function recordPomodoro(workMinutes, store) {
    todayStats.pomodoros++;
    todayStats.focusMinutes += workMinutes;

    const today = getTodayKey();
    const saved = store.get('stats') || {};
    saved[today] = { ...todayStats };
    store.set('stats', saved);
    notifyChange();
  }

  function getTodayStats() {
    return { ...todayStats };
  }

  function formatFocusTime(minutes) {
    if (minutes < 60) return `${minutes}m`;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }

  function onChange(cb) {
    onStatsChangeCallback = cb;
  }

  function notifyChange() {
    if (onStatsChangeCallback) onStatsChangeCallback(getTodayStats());
  }

  return {
    init,
    recordPomodoro,
    getTodayStats,
    formatFocusTime,
    onChange,
  };
})();

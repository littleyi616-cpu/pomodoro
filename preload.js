const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Update tray tooltip with current timer display
  updateTrayTime: (timeStr) => ipcRenderer.send('update-tray-time', timeStr),

  // Update tray tooltip with custom text
  updateTrayTooltip: (tooltip) => ipcRenderer.send('update-tray-tooltip', tooltip),

  // Send desktop notification
  sendNotification: (title, body) => ipcRenderer.send('send-notification', { title, body }),

  // Show and focus the window
  showWindow: () => ipcRenderer.send('show-window'),

  // Listen for timer-end signal from main process (if needed)
  onTimerEnd: (callback) => {
    ipcRenderer.on('timer-end', () => callback());
  },
});

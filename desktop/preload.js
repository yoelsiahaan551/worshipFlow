const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('worshellDesktop', {
  isDesktop: true,
  getDisplays: () => ipcRenderer.invoke('worshell:get-displays'),
  openProjector: (options) => ipcRenderer.invoke('worshell:open-projector', options || {}),
  closeProjector: () => ipcRenderer.invoke('worshell:close-projector'),
  getProjectorStatus: () => ipcRenderer.invoke('worshell:projector-status'),
  sendStateToProjector: (state) => ipcRenderer.send('worshell:state-update', state),
  sendMediaBlobToProjector: (payload) => ipcRenderer.send('worshell:media-blob', payload),
  onStateFromOperator: (cb) => {
    const handler = (_event, state) => cb(state);
    ipcRenderer.on('worshell:projector-state', handler);
    return () => ipcRenderer.removeListener('worshell:projector-state', handler);
  },
  onMediaBlobFromOperator: (cb) => {
    const handler = (_event, payload) => cb(payload);
    ipcRenderer.on('worshell:projector-media-blob', handler);
    return () => ipcRenderer.removeListener('worshell:projector-media-blob', handler);
  },
  onDisplaysChanged: (cb) => {
    const handler = (_event, info) => cb(info);
    ipcRenderer.on('worshell:displays-changed', handler);
    return () => ipcRenderer.removeListener('worshell:displays-changed', handler);
  },
  onProjectorStatusChanged: (cb) => {
    const handler = (_event, status) => cb(status);
    ipcRenderer.on('worshell:projector-status-changed', handler);
    return () => ipcRenderer.removeListener('worshell:projector-status-changed', handler);
  },
});

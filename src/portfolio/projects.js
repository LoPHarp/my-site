// Названия, стек и описания: src/locales/<язык>/portfolio.json
const GH = 'https://github.com/LoPHarp'

export const commercial = [
  { id: 'novostroy', cover: 'novostroy/card', page: 'novostroy', site: 'https://novostroyconstruction.com.cy/', accent: '#e8cfa9' },
  { id: 'parser', cover: 'parser/card', page: 'telegram-parser', code: `${GH}/Telegram-parser`, accent: '#d9a05f' },
  { id: 'sender', cover: 'sender/card', page: 'telegram-sender', code: `${GH}/Telegram-broadcaster`, accent: '#9b87ff' },
  { id: 'daemon', cover: 'daemon/card', page: 'websocket-daemon', code: `${GH}/WebSocketDaemon`, accent: '#5b8cff' },
]

export const other = [
  { id: 'workspace', cover: 'workspace/card', page: 'workspace-manager', code: `${GH}/Ultimate-Workspace-Manager`, accent: '#ff4d8f' },
  { id: 'ciphersort', cover: 'ciphersort/teal-card', page: 'ciphersort', code: `${GH}/CipherSort`, accent: '#2ee6d0' },
  { id: 'esp', cover: 'esp/red-card', page: 'esp32-wifi-audit', code: `${GH}/ESP-Audit-Framework`, accent: '#ff4a5e' },
  { id: 'nexus', cover: 'nexus/card', page: 'nexus-grid', code: `${GH}/nexus-grid`, accent: '#22d3ee' },
  { id: 'vault', cover: 'vault/logo', page: 'password-vault', accent: '#4dff8a' },
  { id: 'neon', cover: 'neonfront/card', page: 'neon-front', calm: true, accent: '#c6ff3d' },
]

// Без своей страницы: карточка ведёт на код.
export const unfinished = [
  { id: 'routing', art: 'routing', code: `${GH}/NetworkRoutingSim`, accent: '#4fd8ff' },
  { id: 'neural', art: 'neural', code: `${GH}/Qt-AI-Processing-Toolkit`, accent: '#59e36b' },
]

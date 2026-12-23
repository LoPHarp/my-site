// Данные страницы WebSocket-демона, тексты лежат в src/locales/<язык>/websocket-daemon.json.
// Ролик нарисован по журналу настоящего прогона, имена выдуманы.
export const REPO = 'https://github.com/LoPHarp/WebSocketDaemon'

// Секунды, с которых идут шаги ролика gate-*.mp4.
export const steps = [0, 2.3, 4.6, 6.9, 9.2]

// Схемы. h: высота картинки при ширине 1600.
export const screens = [
  { id: 'recipients', h: 900 },
  { id: 'handshake', h: 900 },
  { id: 'online', h: 900 },
  { id: 'journal', h: 900 },
]

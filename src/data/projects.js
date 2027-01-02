// Единый список проектов. Название и подпись карточки лежат в src/locales/<язык>/<slug>.json (card), названия категорий в site.json.
export const categories = ['all', 'telegram', 'web', 'games', 'hardware', 'network', 'backend', 'security', 'automation']

export const projects = [
  {
    slug: 'telegram-parser',
    category: 'telegram',
    year: '2026',
    // У проекта своя страница: src/pages/TelegramParser.jsx
    stack: ['Python', 'Telethon', 'PySide6', 'SQLite', 'asyncio', 'Bot API'],
    accent: '#d9a05f',
    cover: 'parser/card', // живая обложка карточки, см. CardCover.jsx
  },
  {
    slug: 'telegram-sender',
    category: 'telegram',
    year: '2026',
    // У проекта своя страница: src/pages/TelegramSender.jsx
    stack: ['Python', 'Telethon', 'PySide6', 'Qt Quick', 'SQLite', 'asyncio'],
    accent: '#9b87ff',
    cover: 'sender/card',
  },
  {
    slug: 'novostroy',
    category: 'web',
    year: '2026',
    // У проекта своя страница: src/pages/Novostroy.jsx
    stack: ['HTML', 'CSS', 'JavaScript', 'GitHub Pages'],
    accent: '#e8cfa9',
    cover: 'novostroy/card',
  },
  {
    slug: 'password-vault',
    category: 'security',
    year: '2026',
    // У проекта своя страница: src/pages/PasswordVault.jsx
    stack: ['C++17', 'Qt 6', 'QML', 'libsodium', 'Argon2id', 'XChaCha20-Poly1305'],
    accent: '#4dff8a',
    cover: 'vault/logo',
  },
  {
    slug: 'nexus-grid',
    category: 'backend',
    year: '2026',
    // У проекта своя страница: src/pages/NexusGrid.jsx
    stack: ['Python', 'FastAPI', 'WebSocket', 'SQLite', 'asyncio', 'Docker', 'pywebview'],
    accent: '#22d3ee',
    cover: 'nexus/card',
  },
  {
    slug: 'esp32-wifi-audit',
    category: 'hardware',
    year: '2025',
    // У проекта своя страница: src/pages/EspAudit.jsx
    stack: ['ESP32', 'C++', 'PlatformIO', 'Qt 6', 'QML', 'Wi-Fi', 'Bluetooth'],
    accent: '#ff4a5e',
    cover: 'esp/red-card',
  },
  {
    slug: 'ciphersort',
    category: 'security',
    year: '2026',
    // У проекта своя страница: src/pages/CipherSort.jsx
    stack: ['C++17', 'Qt 6', 'QML', 'libsodium', 'Argon2id', 'XChaCha20-Poly1305'],
    accent: '#2ee6d0',
    cover: 'ciphersort/teal-card',
  },
  {
    slug: 'neon-front',
    category: 'games',
    year: '2026',
    // У проекта своя страница: src/pages/NeonFront.jsx. Сама игра: src/neonfront, открывается по /neonfront/.
    stack: ['JavaScript', 'Three.js', 'WebGL', 'GLSL', 'Web Audio', 'Vite'],
    accent: '#c6ff3d',
    cover: 'neonfront/card',
    coverCalm: true, // на телефоне нарисованная сцена, а не ролик при наведении
  },
  {
    slug: 'routing-simulator',
    category: 'network',
    year: '2027',
    // У проекта своя страница: src/pages/RoutingSimulator.jsx
    stack: ['C++17', 'Qt 6', 'Qt Quick', 'CMake', 'Dijkstra', 'OSPF', 'RIP'],
    accent: '#2de2e6',
    cover: 'routing/card',
    mainOnly: true, // на /portfolio/ этой страницы пока нет
  },
  {
    slug: 'websocket-daemon',
    category: 'backend',
    year: '2026',
    // У проекта своя страница: src/pages/WebSocketDaemon.jsx
    stack: ['C++17', 'Qt 6', 'WebSocket', 'TLS', 'JSON', 'PHP', 'systemd'],
    accent: '#5b8cff',
    cover: 'daemon/card',
  },
  {
    slug: 'workspace-manager',
    category: 'automation',
    year: '2026',
    // У проекта своя страница: src/pages/WorkspaceManager.jsx
    stack: ['C++20', 'Qt 6', 'QML', 'GLSL', 'libsodium', 'RNNoise', 'Tesseract'],
    accent: '#ff4d8f',
    cover: 'workspace/card',
  },
  {
    slug: 'telegram-multitool',
    category: 'telegram',
    year: '2027',
    // У проекта своя страница: src/pages/TelegramMultitool.jsx
    stack: ['Python', 'Telethon', 'PySide6', 'Qt Quick', 'SQLite', 'qasync', 'Claude Code'],
    accent: '#6b9bfa',
    featured: true, // в «Работах» стоит первой, с бегущей рамкой
    cover: 'multitool/card',
  },
  {
    slug: 'automations',
    category: 'automation',
    year: '2025',
    stack: ['Python', 'Cron', 'APIs'],
    accent: '#c6ff3d',
  },
]

export const getProject = (slug) => projects.find((p) => p.slug === slug)
export const nextProject = (slug, ready) => {
  const list = ready ? projects.filter((p) => p.cover && !p.mainOnly) : projects
  return list[(list.findIndex((p) => p.slug === slug) + 1) % list.length]
}

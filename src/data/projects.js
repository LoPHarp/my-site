// Единый список проектов. Тексты — заглушки, потом заменим на реальные.
export const categories = [
  { id: 'all', label: 'Все' },
  { id: 'telegram', label: 'Telegram' },
  { id: 'web', label: 'Сайты' },
  { id: 'hardware', label: 'Железо' },
  { id: 'backend', label: 'Бэкенд' },
  { id: 'security', label: 'Безопасность' },
  { id: 'automation', label: 'Автоматизации' },
]

export const projects = [
  {
    slug: 'telegram-parser',
    title: 'Telegram-парсер',
    category: 'telegram',
    year: '2026',
    short: 'Читает чаты, находит в них заказы и присылает карточкой в бот. Есть ролик и открытый код.',
    // У проекта своя страница: src/pages/TelegramParser.jsx
    stack: ['Python', 'Telethon', 'PySide6', 'SQLite', 'asyncio', 'Bot API'],
    accent: '#d9a05f',
    cover: 'parser/card', // живая обложка карточки, см. CardCover.jsx
  },
  {
    slug: 'novostroy',
    title: 'Сайт NOVOSTROY',
    category: 'web',
    year: '2026',
    short: 'Портфолио для компании NOVOSTROY CONSTRUCTIONS LTD.',
    // У проекта своя страница: src/pages/Novostroy.jsx
    stack: ['HTML', 'CSS', 'JavaScript', 'GitHub Pages'],
    accent: '#e8cfa9',
    cover: 'novostroy/card',
  },
  {
    slug: 'password-vault',
    title: 'Хранилище паролей',
    category: 'security',
    year: '2026',
    short: 'Пароли, логины и документы в одном зашифрованном файле, разложены по папкам.',
    // У проекта своя страница: src/pages/PasswordVault.jsx
    stack: ['C++17', 'Qt 6', 'QML', 'libsodium', 'Argon2id', 'XChaCha20-Poly1305'],
    accent: '#4dff8a',
    cover: 'vault/logo',
  },
  {
    slug: 'nexus-grid',
    title: 'Nexus Grid',
    category: 'backend',
    year: '2026',
    short: 'Сервер раздаёт тяжёлую задачу нескольким компьютерам. Один выключился, его часть доделывает другой.',
    // У проекта своя страница: src/pages/NexusGrid.jsx
    stack: ['Python', 'FastAPI', 'WebSocket', 'SQLite', 'asyncio', 'Docker', 'pywebview'],
    accent: '#22d3ee',
    cover: 'nexus/card',
  },
  {
    slug: 'websocket-daemon',
    title: 'WebSocket-демон',
    category: 'backend',
    year: '2026',
    short: 'Связывает операторов: кто в сети, кто печатает и какая заявка пришла. Всё сразу.',
    // У проекта своя страница: src/pages/WebSocketDaemon.jsx
    stack: ['C++17', 'Qt 6', 'WebSocket', 'TLS', 'JSON', 'PHP', 'systemd'],
    accent: '#5b8cff',
    cover: 'daemon/card',
  },
  {
    slug: 'telegram-sender',
    title: 'Telegram-рассыльщик',
    category: 'telegram',
    year: '2025',
    short: 'Массовые рассылки с аккаунтов с очередью, лимитами и отчётами.',
    task: 'Заглушка: какую задачу решал проект.',
    solution: 'Заглушка: как устроено решение.',
    result: 'Заглушка: что получилось в итоге.',
    stack: ['Python', 'Telethon', 'asyncio'],
    accent: '#7c5cff',
  },
  {
    slug: 'telegram-toolkit',
    title: 'Универсальный Telegram-инструмент',
    category: 'telegram',
    year: '2026',
    short: 'Парсер и рассыльщик, собранные в одно приложение.',
    task: 'Заглушка: какую задачу решал проект.',
    solution: 'Заглушка: как устроено решение.',
    result: 'Заглушка: что получилось в итоге.',
    stack: ['Python', 'Telethon', 'Desktop UI'],
    accent: '#ff6b4a',
  },
  {
    slug: 'esp32-wifi-audit',
    title: 'ESP32 Wi-Fi аудит-устройство',
    category: 'hardware',
    year: '2025',
    short: 'Карманное устройство для проверки безопасности собственных сетей.',
    task: 'Заглушка: какую задачу решал проект.',
    solution: 'Заглушка: как устроено решение.',
    result: 'Заглушка: что получилось в итоге.',
    stack: ['ESP32', 'C++', 'PlatformIO'],
    accent: '#c6ff3d',
  },
  {
    slug: 'automations',
    title: 'Автоматизации',
    category: 'automation',
    year: '2025',
    short: 'Скрипты и пайплайны, которые убирают рутину.',
    task: 'Заглушка: какую задачу решал проект.',
    solution: 'Заглушка: как устроено решение.',
    result: 'Заглушка: что получилось в итоге.',
    stack: ['Python', 'Cron', 'APIs'],
    accent: '#c6ff3d',
  },
]

export const getProject = (slug) => projects.find((p) => p.slug === slug)

// Данные страницы Telegram-парсера, одинаковые для всех языков. Тексты: src/locales/<язык>/telegram-parser.json.
// Имена, сообщения и цифры выдуманные: они из демо-режима программы.
export const REPO = 'https://github.com/LoPHarp/Telegram-parser'

// Этапы отбора. at: секунда ролика sieve-*.mp4, с которой идёт этап.
export const stages = [{ count: 502, at: 0 }, { count: 251, at: 4.65 }, { count: 38, at: 8.05 }, { count: 17, at: 11.05 }]

// Экраны программы. h: высота картинки при ширине 1600.
export const screens = [
  { id: 'home', h: 949 },
  { id: 'filters', h: 1031 },
  { id: 'blocks', h: 1220 },
  { id: 'models', h: 1031 },
  { id: 'try', h: 1031 },
  { id: 'card', h: 1220 },
  { id: 'journal', h: 1031 },
  { id: 'stats', h: 1708 },
]

// Модели блоков в примере цепочки, те же, что на снимке blocks.
export const chainModels = ['Gemini 3.5 Flash Lite', 'DeepSeek Flash', 'GPT-6.1 Terra', 'Gemini 3.8 Flash']

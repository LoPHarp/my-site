// Данные страницы Telegram Мультитула, одинаковые для всех языков. Тексты: src/locales/<язык>/telegram-multitool.json.
// Файлы лежат в public/multitool/. Снимки и ролики на каждом языке свои (папки uk, en, el; русские в корне). Люди и чаты в кадрах выдуманные.

// Шаги роликов path-*.mp4 и ads-*.mp4 вместе с секундами лежат в переводах: у каждого языка ролик своей длины.

// Разделы функций. У каждой картинка <id>-900.webp и <id>-1600.webp.
export const sections = [
  { id: 'parser', shots: ['parser-feed', 'parser-dropped', 'parser-chats', 'parser-filters', 'parser-models', 'parser-block', 'parser-card', 'parser-bot', 'parser-stats', 'parser-schemes', 'parser-money', 'parser-extra'] },
  { id: 'reply', shots: ['reply-draft', 'reply-talks', 'reply-listen', 'reply-about', 'reply-examples', 'reply-models', 'reply-pauses', 'reply-sending', 'reply-trial', 'reply-bots', 'reply-limits'] },
  { id: 'sender', shots: ['sender-chats', 'sender-post', 'sender-words', 'sender-topics', 'sender-schedule', 'sender-spread', 'sender-calendar', 'sender-queue', 'sender-guard', 'sender-check', 'sender-history', 'sender-stats'] },
  { id: 'helper', shots: ['helper-connect', 'helper-collect', 'helper-consent', 'helper-answers'] },
  { id: 'common', shots: ['app-output', 'app-search', 'set-accounts', 'set-keys', 'set-prices', 'set-blacklist', 'set-computer'] },
 ]

// Виды окна.
export const looks = ['look-wide', 'look-work', 'look-large', 'look-half', 'look-half-talk']

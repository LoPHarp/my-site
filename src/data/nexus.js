// Данные страницы Nexus Grid, тексты лежат в src/locales/<язык>/nexus-grid.json. Ролик и снимки сделаны с настоящей программы.
export const REPO = 'https://github.com/LoPHarp/nexus-grid'
export const LIVE = 'https://nexus-grid-2ivy.onrender.com'

// Шаги ролика relay-*.mp4. at: секунда, с которой идёт шаг.
export const steps = [{ at: 0 }, { at: 1.5 }, { at: 5.75, tone: 'bad' }, { at: 7.35, tone: 'warn' }]

// Экраны программы. h: высота картинки при ширине 1600.
export const screens = [{ id: 'grid', h: 900 }, { id: 'fail', h: 900 }, { id: 'worker', h: 953 }, { id: 'ask', h: 900 }]

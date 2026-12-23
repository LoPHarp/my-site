// Данные страницы Telegram-рассыльщика, одинаковые для всех языков. Тексты: src/locales/<язык>/telegram-sender.json.
// Чаты, объявления и цифры выдуманные: они из демо-режима программы.
export const REPO = 'https://github.com/LoPHarp/Telegram-broadcaster'

// Шаги ролика path-*.mp4. at: секунда, с которой идёт шаг.
export const steps = [{ at: 0 }, { at: 4.5 }, { at: 9.2 }, { at: 14.1 }]

// Экраны программы. h: высота картинки при ширине 1600.
export const screens = ['classic', 'calendar', 'ad', 'spread', 'journal', 'stats', 'settings'].map((id) => ({ id, h: 1000 }))

// Виды окна, снимки лежат рядом с экранами.
export const looks = ['pult', 'planner', 'messenger', 'light']

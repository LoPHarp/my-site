// Данные страницы ESP32 Wi-Fi аудит-устройства, тексты лежат в src/locales/<язык>/esp32-wifi-audit.json.
// Читать прошивку или программу из репозитория для этой страницы не нужно: описание держим на общем уровне.
export const REPO = 'https://github.com/LoPHarp/ESP-Audit-Framework'

// Шаги под роликом. at: секунда, с которой шаг начинается (ролик 12 с: запрос, проверка, отчёт).
export const stages = [{ at: 0 }, { at: 2.8 }, { at: 8.2 }]

// Две версии устройства, картинки public/esp/v1-*.webp и v2-*.webp.
export const versions = ['v1', 'v2']

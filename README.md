# my-site

Портфолио: Vite + React, GSAP (ScrollTrigger, SplitText), Lenis.

- `npm install && npm run dev`: разработка
- `npm run build`: сборка в `dist/`
- Деплой: GitHub Actions на GitHub Pages при пуше в `main` (Settings → Pages → Source: GitHub Actions)
- Роутинг на HashRouter (`/my-site/#/works`), поэтому обновление страницы работает на Pages
- Игра NEON FRONT: `src/neonfront/`, отдельная страница `/my-site/neonfront/`
- Данные: `src/data/projects.js`, `src/data/services.js`
- Языки: русский, украинский, английский, греческий. Ссылка сразу на нужный: `/my-site/en/`, `/my-site/uk/`, `/my-site/el/`, `/my-site/ru/`
  - тексты: `src/locales/<язык>/<раздел>.json`, для проекта раздел называется как его адрес (`telegram-parser.json`)
  - ролики и картинки: `public/<папка>/<язык>/<то же имя файла>`
  - нет перевода или файла: показывается английский, потом русский
  - `npm run i18n` показывает, чего не хватает

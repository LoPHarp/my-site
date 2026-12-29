import { useSyncExternalStore } from 'react'

const BASE = import.meta.env.BASE_URL
const KEY = 'lang'

export const LANGS = [
  { id: 'ru', code: 'RU', name: 'Русский' },
  { id: 'uk', code: 'UA', name: 'Українська' },
  { id: 'en', code: 'EN', name: 'English' },
  { id: 'el', code: 'EL', name: 'Ελληνικά' },
]

// Тексты каждого языка лежат отдельным файлом, скачивается только выбранный. Собирает их i18n.plugin.js.
const loaders = {
  ru: () => import('virtual:locale/ru'),
  uk: () => import('virtual:locale/uk'),
  en: () => import('virtual:locale/en'),
  el: () => import('virtual:locale/el'),
}

let current = { lang: 'ru', texts: {}, files: {} }
const listeners = new Set()
const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn) }

const known = (id) => (Object.hasOwn(loaders, id) ? id : undefined)
const saved = () => { try { return known(localStorage.getItem(KEY)) } catch { return undefined } }

// Адрес /my-site/en/ (или ?lang=en), потом прошлый выбор, потом язык браузера, иначе английский.
function detect() {
  const fromPath = known(window.location.pathname.slice(BASE.length).split('/')[0])
  const fromQuery = known(new URLSearchParams(window.location.search).get('lang'))
  const fromBrowser = (navigator.languages || [navigator.language]).map((l) => known(String(l).toLowerCase().split('-')[0])).find(Boolean)
  return fromPath || fromQuery || saved() || fromBrowser || 'en'
}

export async function loadLang(lang) {
  const { default: data } = await loaders[lang]()
  return { lang, ...data }
}

export function applyLang(next) {
  current = next
  document.documentElement.lang = next.lang
  listeners.forEach((fn) => fn())
}

export async function initLang() {
  applyLang(await loadLang(detect()))
}

// Запоминаем только то, что человек выбрал сам. Язык остаётся и в адресе, чтобы ссылку можно было отправить.
export function rememberLang(lang) {
  if (urls.store) try { localStorage.setItem(KEY, lang) } catch { /* хранилище закрыто: язык останется в адресе */ }
  window.history.replaceState(window.history.state, '', langUrl(lang))
}
const urls = { store: true, make: (lang) => `${BASE}${lang}/${window.location.hash}` }
export const langUrl = (lang) => urls.make(lang)
// У /portfolio/ свои адреса, и выбор языка там не переносится на основной сайт.
export const setLangUrl = (make) => Object.assign(urls, { make, store: false })

export const useLang = () => useSyncExternalStore(subscribe, () => current.lang)

// Тексты раздела: useText('site') это src/locales/<язык>/site.json. Без имени возвращает все разделы.
export function useText(section) {
  const texts = useSyncExternalStore(subscribe, () => current.texts)
  return section ? texts[section] : texts
}

// Адрес файла на текущем языке: parser/demo-720.mp4 -> parser/en/demo-720.mp4, если такой есть, иначе основной.
export function media(url) {
  const file = url.startsWith(BASE) ? url.slice(BASE.length) : url
  return BASE + (current.files[file] || file)
}

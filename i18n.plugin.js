import fs from 'node:fs'
import path from 'node:path'

// Переводы сайта. Тексты: src/locales/<язык>/<раздел>.json. Файлы: public/<папка>/<язык>/<файл> рядом с основным public/<папка>/<файл>.
// При сборке для каждого языка получается один кусок, где пропуски уже заполнены запасным языком. Телефон качает только свой язык.
export const LANGS = ['ru', 'uk', 'en', 'el']
// Откуда брать, если перевода нет. Последним всегда идёт русский: он основной.
const CHAIN = { ru: ['ru'], uk: ['uk', 'en', 'ru'], en: ['en', 'ru'], el: ['el', 'en', 'ru'] }

const TEXTS = path.resolve('src/locales')
const FILES = path.resolve('public')
const VIRTUAL = 'virtual:locale/'

const isObject = (v) => v && typeof v === 'object' && !Array.isArray(v)

// Списки берутся целиком, если длина совпала: иначе строки из разных языков перемешались бы не по порядку.
export function merge(own, spare) {
  if (own === undefined || own === '') return spare
  if (spare === undefined) return own
  if (Array.isArray(own) && Array.isArray(spare)) return own.length === spare.length ? own.map((v, i) => merge(v, spare[i])) : own
  if (isObject(own) && isObject(spare)) return Object.fromEntries([...new Set([...Object.keys(spare), ...Object.keys(own)])].map((k) => [k, merge(own[k], spare[k])]))
  return own
}

export function readTexts(lang) {
  const dir = path.join(TEXTS, lang)
  if (!fs.existsSync(dir)) return {}
  return Object.fromEntries(fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => {
    try { return [f.slice(0, -5), JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))] }
    catch (e) { throw new Error(`Ошибка в src/locales/${lang}/${f}: ${e.message}`) }
  }))
}

// { 'parser/demo-720.mp4': 'parser/en/demo-720.mp4' }
export function readFiles(lang, dir = '') {
  const out = {}
  for (const e of fs.readdirSync(path.join(FILES, dir), { withFileTypes: true })) {
    if (!e.isDirectory()) continue
    const sub = dir ? `${dir}/${e.name}` : e.name
    if (e.name === lang) for (const f of fs.readdirSync(path.join(FILES, sub))) out[dir ? `${dir}/${f}` : f] = `${sub}/${f}`
    else if (!LANGS.includes(e.name)) Object.assign(out, readFiles(lang, sub))
  }
  return out
}

export function localeData(lang) {
  const texts = CHAIN[lang].map(readTexts).reduce((own, spare) => merge(own, spare))
  const files = Object.assign({}, ...CHAIN[lang].map((l) => readFiles(l)).reverse())
  return { texts, files }
}

export default function i18n() {
  let base
  // Описание и заголовок в самой странице видят поисковики и мессенджеры, когда показывают ссылку.
  const page = (html, lang) => {
    const { meta } = localeData(lang).texts.site
    return html
      .replace(/<html lang="[^"]*"/, `<html lang="${lang}"`)
      .replace(/<title>[^<]*/, `<title>${meta.title}`)
      .replace(/(name="description" content=")[^"]*/, `$1${meta.description}`)
  }
  return {
    name: 'site-i18n',
    configResolved(c) { base = c.base },
    resolveId: (id) => (id.startsWith(VIRTUAL) ? `\0${id}` : undefined),
    load(id) {
      if (!id.startsWith(`\0${VIRTUAL}`)) return
      const lang = id.slice(VIRTUAL.length + 1)
      for (const l of CHAIN[lang]) for (const n of Object.keys(readTexts(l))) this.addWatchFile(path.join(TEXTS, l, `${n}.json`))
      return `export default JSON.parse(${JSON.stringify(JSON.stringify(localeData(lang)))})`
    },
    // Отдельная страница на каждый язык: /my-site/en/, /my-site/el/ и так далее. Общий адрес без языка описан по-английски.
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const html = bundle['index.html']
        if (!html) return
        const source = String(html.source)
        const links = LANGS.map((l) => `    <link rel="alternate" hreflang="${l}" href="https://lopharp.github.io${base}${l}/" />\n`).join('')
        const withLinks = source.replace('  </head>', `${links}  </head>`)
        html.source = page(withLinks, 'en')
        for (const l of LANGS) this.emitFile({ type: 'asset', fileName: `${l}/index.html`, source: page(withLinks, l) })
      },
    },
  }
}

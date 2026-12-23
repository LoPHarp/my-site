// npm run i18n: чего не хватает в переводах. Сайт работает и с пропусками: вместо них показан запасной язык.
import fs from 'node:fs'
import { LANGS, readFiles, readTexts } from './i18n.plugin.js'

const flat = (v, at = '') => (v === undefined ? [] : v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => flat(x, at ? `${at}.${k}` : k)) : v === '' ? [] : [at])
const base = readTexts('ru')
const pages = fs.readdirSync('public', { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)

for (const lang of LANGS.slice(1)) {
  const own = readTexts(lang)
  console.log(`\n${lang}`)
  for (const name of new Set([...Object.keys(base), ...Object.keys(own)])) {
    const need = flat(base[name]), have = flat(own[name])
    const missing = need.filter((k) => !have.includes(k)), extra = have.filter((k) => !need.includes(k))
    if (missing.length) console.log(`  ${name}: нет перевода (${missing.length} из ${need.length}): ${missing.slice(0, 5).join(', ')}${missing.length > 5 ? '…' : ''}`)
    if (extra.length) console.log(`  ${name}: лишнее, нет в русском: ${extra.join(', ')}`)
  }
  const files = Object.keys(readFiles(lang))
  for (const page of pages) {
    const all = fs.readdirSync(`public/${page}`, { withFileTypes: true }).filter((f) => f.isFile()).map((f) => `${page}/${f.name}`)
    const done = all.filter((f) => files.includes(f))
    const stray = files.filter((f) => f.startsWith(`${page}/`) && !all.includes(f))
    console.log(`  public/${page}: свои файлы ${done.length} из ${all.length}`)
    if (stray.length) console.log(`    имя не совпало ни с одним основным файлом: ${stray.join(', ')}`)
  }
}

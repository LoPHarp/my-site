// Страница игры: /my-site/neonfront/. Отдельно от сайта, чтобы стили и управление не мешали друг другу.
import { mount } from './main.js'

const known = (id) => (['ru', 'uk', 'en', 'el'].includes(id) ? id : undefined)
const saved = () => { try { return known(localStorage.getItem('lang')) } catch { return undefined } }
// Язык из ссылки, иначе тот, что выбран на сайте.
const lang = known(new URLSearchParams(location.search).get('lang')) || saved()
const back = `${import.meta.env.BASE_URL}${lang ? `${lang}/` : ''}#/works/neon-front`

window.__neonFront = mount(document.getElementById('game'), { lang, onExit: () => location.assign(back) })

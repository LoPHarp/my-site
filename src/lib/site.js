import { createContext } from 'react'

// Отличия страницы /portfolio/ от основного сайта. Значения по умолчанию: основной сайт.
export const SiteContext = createContext({ portfolio: false, hidden: [] })

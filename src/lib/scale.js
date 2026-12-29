// Масштаб интерфейса по ширине окна (база 1920): при масштабе браузера от 60% до 200% сайт выглядит
// одинаково по размеру. Ниже 200% включается компактная раскладка, выше 3200px (меньше 60%) сайт уменьшается.
// На сенсорных устройствах масштаб не применяется.
export function startScale(min = 0) {
  const fine = window.matchMedia('(pointer: fine)')
  const setScale = () => {
    const w = window.innerWidth
    const s = fine.matches && w >= 960 ? Math.max(min, Math.min(w / 1920, 3200 / 1920)) : 1
    document.documentElement.style.setProperty('--s', s.toFixed(4))
  }
  setScale()
  window.addEventListener('resize', setScale)
}

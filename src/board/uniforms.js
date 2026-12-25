import { Color, Vector2, Vector3, Vector4 } from 'three'

// Общие переменные всех шейдеров: один объект, значения меняются сразу везде.
export const makeUniforms = () => ({
  uTime: { value: 0 },
  uPower: { value: 0 }, // радиус, до которого дошёл ток от процессора
  uCursor: { value: new Vector3(0, 0, 0) }, // x, z и сила света под курсором
  uRipple: { value: [new Vector4(0, 0, -99, 0), new Vector4(0, 0, -99, 0), new Vector4(0, 0, -99, 0)] },
  uFog: { value: 0.0085 },
  uDirect: { value: 0 }, // 1: без постобработки, шейдер сам приводит цвет к экрану
  uRes: { value: new Vector2(1, 1) },
  uKey: { value: new Vector3(-0.45, 0.8, 0.42).normalize() }, // главный свет, всегда из-за плеча камеры
  uYaw: { value: new Vector2(0, -1) }, // куда смотрит камера в плане
  uSlot: { value: 0 }, // насколько «занято» свободное место
})

export const col = (hex) => new Color(hex)

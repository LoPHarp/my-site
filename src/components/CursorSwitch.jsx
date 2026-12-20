import { CURSOR_MODES } from './Cursor.jsx'

export default function CursorSwitch({ mode, setMode }) {
  return (
    <div className="cursor-switch" data-cursor>
      <span>Курсор</span>
      {CURSOR_MODES.map((m, i) => (
        <button key={m.id} className={mode === m.id ? 'is-on' : ''} onClick={() => setMode(m.id)} title={m.label}>
          {i + 1}
        </button>
      ))}
    </div>
  )
}

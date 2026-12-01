import { useEffect, useRef, useState } from 'react'
import { Icon } from './components'
import { useLang } from './i18n'

const MIN_SCALE = 1
const MAX_SCALE = 5
const STEP = 1.5
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const FIT = { scale: 1, x: 0, y: 0 }

// Full-screen photo. Zoom: mouse wheel, pinch, the +/- buttons or double-click. Drag to move around.
export default function PhotoViewer({ src, onClose }) {
  const { t } = useLang()
  const stage = useRef(null)
  const pointers = useRef(new Map()) // pointerId -> { x, y }
  const [view, setView] = useState(FIT)
  const [dragging, setDragging] = useState(false)

  // Esc closes only the viewer, not the submission details underneath. Page scroll is locked while open.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      onClose()
    }
    window.addEventListener('keydown', onKey, true)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey, true)
      document.body.style.overflow = overflow
    }
  }, [onClose])

  // Screen point -> position relative to the centre of the stage (where the photo is centred).
  const fromCentre = (clientX, clientY) => {
    const r = stage.current.getBoundingClientRect()
    return [clientX - (r.left + r.width / 2), clientY - (r.top + r.height / 2)]
  }

  // Zoom by `factor`, keeping the point (cx, cy) still on screen.
  const zoom = (factor, cx = 0, cy = 0) =>
    setView((v) => {
      const scale = clamp(v.scale * factor, MIN_SCALE, MAX_SCALE)
      if (scale === MIN_SCALE) return FIT
      const k = scale / v.scale
      return { scale, x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k }
    })

  // Wheel (and trackpad pinch, which arrives as a wheel event) zooms the photo, not the page.
  // Added by hand because React's onWheel can't call preventDefault.
  useEffect(() => {
    const el = stage.current
    const onWheel = (e) => {
      e.preventDefault()
      zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, ...fromCentre(e.clientX, e.clientY))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  function onPointerDown(e) {
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    setDragging(true)
  }

  function onPointerMove(e) {
    const all = pointers.current
    const prev = all.get(e.pointerId)
    if (!prev) return
    const next = { x: e.clientX, y: e.clientY }

    if (all.size === 1) {
      // Drag: only useful when zoomed in.
      setView((v) => (v.scale === 1 ? v : { ...v, x: v.x + next.x - prev.x, y: v.y + next.y - prev.y }))
    } else if (all.size === 2) {
      // Pinch: zoom by how much the distance between the two fingers changed, around their midpoint.
      const other = [...all.entries()].find(([id]) => id !== e.pointerId)[1]
      const before = Math.hypot(prev.x - other.x, prev.y - other.y)
      const after = Math.hypot(next.x - other.x, next.y - other.y)
      if (before > 0) zoom(after / before, ...fromCentre((next.x + other.x) / 2, (next.y + other.y) / 2))
    }
    all.set(e.pointerId, next)
  }

  function onPointerUp(e) {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size === 0) setDragging(false)
  }

  const zoomed = view.scale > 1

  return (
    <div className="viewer" role="dialog" aria-modal="true" aria-label={t('photo')}>
      <div ref={stage}
        className={`viewer-stage ${zoomed ? 'zoomed' : ''} ${dragging ? 'dragging' : ''}`}
        onDoubleClick={(e) => (zoomed ? setView(FIT) : zoom(2.5, ...fromCentre(e.clientX, e.clientY)))}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove}
        onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
        <img src={src} alt="" draggable={false}
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }} />
      </div>

      <div className="viewer-tools">
        <button type="button" onClick={() => zoom(1 / STEP)} disabled={!zoomed} aria-label={t('zoomOut')}>
          <Icon name="zoomOut" />
        </button>
        <span>{Math.round(view.scale * 100)}%</span>
        <button type="button" onClick={() => zoom(STEP)} disabled={view.scale >= MAX_SCALE} aria-label={t('zoomIn')}>
          <Icon name="zoomIn" />
        </button>
      </div>

      <button type="button" className="viewer-close" onClick={onClose} aria-label={t('close')}>
        <Icon name="close" size={22} />
      </button>
    </div>
  )
}

// Shared pieces for the officer's paged lists (submissions, households).
import { useEffect, useRef, useState } from 'react'
import { Icon } from './components'
import { useLang } from './i18n'

export const PAGE_SIZES = [10, 25, 50, 100]
const PHONE = '(max-width: 640px)'
const MENU_ROW = 40 // px, keep in sync with .size-menu button height

export function useDebounced(value, ms = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(id)
  }, [value, ms])
  return debounced
}

export function useIsPhone() {
  const [phone, setPhone] = useState(() => window.matchMedia(PHONE).matches)
  useEffect(() => {
    const query = window.matchMedia(PHONE)
    const onChange = () => setPhone(query.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])
  return phone
}

// Fill a translated template, making the values bold: '{from}–{to} of {total}'
export function rich(template, vars) {
  return template.split(/(\{\w+\})/).map((part, i) => {
    const key = part.match(/^\{(\w+)\}$/)?.[1]
    return key ? <strong key={i}>{vars[key]}</strong> : part
  })
}

export const formatTime = (iso, withDate) =>
  new Date(iso).toLocaleString('en-IN', {
    ...(withDate && { day: 'numeric', month: 'short' }),
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  })

export const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })

// Older rows may hold "+91 …"; show every number the same way.
export const formatMobile = (mobile) => `+91 ${mobile.replace(/\D/g, '').slice(-10)}`


// « ‹ ›
export function PageButtons({ page, totalPages, onChange }) {
  const { t } = useLang()
  return (
    <nav className="pager-pages" aria-label={t('pagination')}>
      <button className="page-btn" disabled={page === 1} onClick={() => onChange(1)} aria-label={t('firstPage')}>
        <Icon name="first" size={18} />
      </button>
      <button className="page-btn" disabled={page === 1} onClick={() => onChange(page - 1)} aria-label={t('prev')}>
        <Icon name="left" size={18} />
      </button>
      <button className="page-btn" disabled={page >= totalPages} onClick={() => onChange(page + 1)} aria-label={t('next')}>
        <Icon name="right" size={18} />
      </button>
    </nav>
  )
}

// "Rows per page (10 v)". The menu opens with the current choice sitting over the button.
export function PageSizePicker({ value, onChange }) {
  const { t } = useLang()
  const [open, setOpen] = useState(false)
  const box = useRef(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e) => box.current && !box.current.contains(e.target) && setOpen(false)
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const top = -(7 + PAGE_SIZES.indexOf(value) * MENU_ROW)

  return (
    <div className="pager-size">
      <span>{t('rowsPerPage')}</span>
      <div className="size-select" ref={box}>
        <button type="button" className="size-btn" aria-haspopup="listbox" aria-expanded={open}
          onClick={() => setOpen(!open)}>
          {value}<Icon name="chevron" size={18} />
        </button>
        {open && (
          <div className="size-menu" role="listbox" aria-label={t('rowsPerPage')} style={{ top }}>
            {PAGE_SIZES.map((n) => (
              <button key={n} type="button" role="option" aria-selected={n === value}
                className={n === value ? 'on' : ''} onClick={() => { onChange(n); setOpen(false) }}>
                {n}
                {n === value && <Icon name="check" size={18} />}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

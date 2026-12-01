import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, AuthError } from '../api'
import { Icon, Notice, OfficerTabs } from '../components'
import { useLang } from '../i18n'
import {
  formatDate, formatMobile, formatTime, PageButtons, PageSizePicker, PAGE_SIZES, rich, useDebounced, useIsPhone,
} from '../listing'

// /officer/households, opened from the "Registered households" card: every household, newest first.
export default function Households({ onAuthed, onLoggedOut }) {
  const { t } = useLang()
  const phone = useIsPhone()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(PAGE_SIZES[0])
  const [list, setList] = useState(null)
  const [error, setError] = useState(false)
  const query = useDebounced(search.trim())

  useEffect(() => {
    let cancelled = false
    api('/list_households', { search: query || null, page, limit })
      .then((res) => {
        if (cancelled) return
        setError(res.status !== 'success')
        if (res.status === 'success') {
          setList(res)
          onAuthed()
        }
      })
      .catch((e) => {
        if (e instanceof AuthError) onLoggedOut()
      })
    return () => {
      cancelled = true
    }
  }, [query, page, limit])

  const rows = list?.bodyContent || []
  const from = list && list.total ? (list.page - 1) * limit + 1 : 0
  const to = from ? from + rows.length - 1 : 0
  const totalPages = list ? Math.max(1, Math.ceil(list.total / limit)) : 1

  return (
    <div className="dashboard">
      <OfficerTabs />

      <section className="card submissions">
        <div className="table-head">
          <h2>
            <Link to="/officer" className="icon-btn" aria-label={t('back')}><Icon name="left" /></Link>
            {t('households')}{list && <span className="count-badge">{list.total}</span>}
          </h2>
          <div className="table-tools">
            <label className="search">
              <Icon name="search" size={18} />
              <input type="search" placeholder={t('searchHouseholds')} value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1) }} />
            </label>
          </div>
        </div>

        {error && <Notice>{t('genericError')}</Notice>}

        {!list ? (
          <p className="muted">{t('loading')}</p>
        ) : rows.length === 0 ? (
          <p className="muted empty">{t(query ? 'noHouseholdsMatch' : 'noHouseholds')}</p>
        ) : phone ? (
          <ul className="sub-list">
            {rows.map((h) => (
              <li key={h.id} className="sub-item">
                <span className="sub-main">
                  <strong>{h.name}</strong>
                  <span>{h.meter_no} · {h.street}</span>
                  <span>{formatMobile(h.mobile)}</span>
                </span>
                <span className="sub-side">
                  <span className="sub-time">{t('familyShort', { n: h.family_size ?? '—' })}</span>
                  <span className="sub-time">{t('submissionsCount', { n: h.submissions })}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="table-wrap">
            <table className="households-table">
              <thead>
                <tr>
                  <th>{t('col_name')}</th>
                  <th>{t('mobile')}</th>
                  <th>{t('col_meter_no')}</th>
                  <th className="num">{t('familySize')}</th>
                  <th>{t('col_street')}</th>
                  <th>{t('address')}</th>
                  <th>{t('registeredOn')}</th>
                  <th className="num">{t('submissions')}</th>
                  <th>{t('lastSubmission')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((h) => (
                  <tr key={h.id}>
                    <td>{h.name}</td>
                    <td>{formatMobile(h.mobile)}</td>
                    <td>{h.meter_no}</td>
                    <td className="num">{h.family_size ?? '—'}</td>
                    <td className="wrap">{h.street}</td>
                    <td className="wrap">{h.address}</td>
                    <td>{formatDate(h.created_at)}</td>
                    <td className="num">{h.submissions}</td>
                    <td>{h.last_submission ? formatTime(h.last_submission, true) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {list && list.total > 0 && (
          <div className="pager">
            <span className="pager-showing">{rich(t('showing'), { from, to, total: list.total })}</span>
            {!phone && <PageSizePicker value={limit} onChange={(n) => { setLimit(n); setPage(1) }} />}
            <PageButtons page={page} totalPages={totalPages} onChange={setPage} />
          </div>
        )}
      </section>
    </div>
  )
}

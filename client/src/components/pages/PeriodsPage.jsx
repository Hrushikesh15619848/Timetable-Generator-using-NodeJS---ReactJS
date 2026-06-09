import { useState, useEffect } from 'react'
import { useAppData } from '../../context/AppContext'
import { useToast } from '../../hooks/useToast'

function getOrdinal(n) {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return s[(v - 20) % 10] || s[v] || s[0]
}

function buildDefaults(count, existing) {
  const rows = []
  const defaults = [
    { name: '1st Period',  start: '08:00', end: '08:30', brk: false },
    { name: '2nd Period',  start: '08:30', end: '09:00', brk: false },
    { name: 'Short Break', start: '09:00', end: '09:15', brk: true  },
    { name: '3rd Period',  start: '09:15', end: '09:45', brk: false },
    { name: '4th Period',  start: '09:45', end: '10:15', brk: false },
    { name: 'Interval',    start: '10:15', end: '10:45', brk: true  },
    { name: '5th Period',  start: '10:45', end: '11:15', brk: false },
    { name: '6th Period',  start: '11:15', end: '11:45', brk: false },
    { name: '7th Period',  start: '11:45', end: '12:15', brk: false },
    { name: '8th Period',  start: '12:15', end: '12:45', brk: false },
  ]

  for (let i = 0; i < count; i++) {
    const ex = existing[i]
    const def = defaults[i] || { name: `${i + 1}${getOrdinal(i + 1)} Period`, start: '', end: '', brk: false }
    rows.push({
      id: ex?.id || `p${i + 1}`,
      name: ex?.name ?? def.name,
      startTime: ex?.startTime ?? def.start,
      endTime: ex?.endTime ?? def.end,
      isBreak: ex?.isBreak ?? def.brk,
    })
  }
  return rows
}

export default function PeriodsPage({ onNext }) {
  const { data, refresh } = useAppData()
  const { show, ToastContainer } = useToast()

  const [count, setCount] = useState(data.periods.length || 10)
  const [rows, setRows] = useState(() => buildDefaults(data.periods.length || 10, data.periods))
  const [saving, setSaving] = useState(false)

  // Sync rows when global data changes (e.g. on first load)
  useEffect(() => {
    if (data.periods.length > 0) {
      setCount(data.periods.length)
      setRows(buildDefaults(data.periods.length, data.periods))
    }
  }, [data.periods])

  function applyCount() {
    const n = parseInt(count, 10)
    if (isNaN(n) || n < 2 || n > 15) {
      show('Invalid count', 'Period count must be between 2 and 15.', 'error')
      return
    }
    setRows(buildDefaults(n, data.periods))
    show('Rows applied', `Generated ${n} period rows.`)
  }

  function updateRow(i, field, value) {
    setRows(prev => prev.map((r, idx) => idx === i ? { ...r, [field]: value } : r))
  }

  async function handleSave(e) {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await fetch('/api/periods', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ periods: rows }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      show('Periods saved', 'Schedule blocks saved successfully.')
      await refresh()
      onNext?.()
    } catch (err) {
      show('Save failed', err.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <ToastContainer />
      <div className="glass-panel form-card">
        <h3><i className="fa-solid fa-sliders" /> Initialize Timetable Periods</h3>
        <p className="form-subtitle">Choose the total number of blocks in a day, set timings, and mark breaks.</p>

        <div className="form-group mb-6">
          <label htmlFor="period-count">Number of Periods (including breaks)</label>
          <div className="flex-row">
            <input
              id="period-count"
              type="number"
              className="form-input w-half"
              min={2} max={15}
              value={count}
              onChange={e => setCount(e.target.value)}
            />
            <button type="button" className="btn btn-secondary" onClick={applyCount}>
              Apply Rows
            </button>
          </div>
        </div>

        <form onSubmit={handleSave}>
          <div className="periods-table-wrap">
            <table className="periods-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Period Name / Label</th>
                  <th>Start Time</th>
                  <th>End Time</th>
                  <th>Break?</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={i}>
                    <td><span className="seq-num">{i + 1}</span></td>
                    <td>
                      <input
                        type="text"
                        className="form-input"
                        value={row.name}
                        onChange={e => updateRow(i, 'name', e.target.value)}
                        required
                      />
                    </td>
                    <td>
                      <input
                        type="time"
                        className="form-input"
                        value={row.startTime}
                        onChange={e => updateRow(i, 'startTime', e.target.value)}
                        required
                      />
                    </td>
                    <td>
                      <input
                        type="time"
                        className="form-input"
                        value={row.endTime}
                        onChange={e => updateRow(i, 'endTime', e.target.value)}
                        required
                      />
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        className="break-checkbox"
                        checked={row.isBreak}
                        onChange={e => updateRow(i, 'isBreak', e.target.checked)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving
                ? <><i className="fa-solid fa-spinner spinner" /> Saving…</>
                : <><i className="fa-solid fa-save" /> Save Period Configuration</>
              }
            </button>
          </div>
        </form>
      </div>
    </>
  )
}

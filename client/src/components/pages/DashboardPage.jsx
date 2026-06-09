import { useState } from 'react'
import { useAppData } from '../../context/AppContext'
import { useToast } from '../../hooks/useToast'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export default function DashboardPage() {
  const { data, refresh } = useAppData()
  const { show, ToastContainer } = useToast()

  const [filterType, setFilterType] = useState('class')
  const [filterVal, setFilterVal] = useState('')
  const [generating, setGenerating] = useState(false)
  const [report, setReport] = useState(null) // { count, list }

  const activePeriods = data.periods.filter(p => !p.isBreak)
  const canGenerate = activePeriods.length > 0

  // Sync filterVal when filter type changes
  function handleFilterTypeChange(val) {
    setFilterType(val)
    setFilterVal('')
  }

  const filterOptions = filterType === 'class'
    ? data.classes.map(c => ({ value: c.id, label: `${c.name} - Sec ${c.section}` }))
    : data.teachers.map(t => ({ value: t.id, label: t.name }))

  async function generate() {
    setGenerating(true)
    setReport(null)
    try {
      const res = await fetch('/api/generate', { method: 'POST' })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      show('Timetable generated', 'Clash-free weekly schedule built successfully!')
      if (json.unscheduledCount > 0) {
        setReport({ count: json.unscheduledCount, list: json.unscheduledList })
      }
      await refresh()
    } catch (err) {
      show('Generation failed', err.message, 'error')
    } finally {
      setGenerating(false)
    }
  }

  // Build the filtered schedule
  const filtered = data.timetable.filter(slot => {
    if (!filterVal) return false
    return filterType === 'class' ? slot.classId === filterVal : slot.teacherId === filterVal
  })

  function getTeacherName(id) {
    return data.teachers.find(t => t.id === id)?.name || '—'
  }

  function getClassName(id) {
    const c = data.classes.find(x => x.id === id)
    return c ? `${c.name}-${c.section}` : '—'
  }

  return (
    <>
      <ToastContainer />

      {/* Generator Card */}
      <div className="glass-panel generator-panel">
        <div>
          <h3><i className="fa-solid fa-wand-magic-sparkles" /> Automatic Timetable Generator</h3>
          <p>Runs a constraint-satisfaction algorithm across your periods, classes, and allotments.</p>
          {!canGenerate && (
            <div className="alert alert-warning" style={{ marginTop: 12 }}>
              {data.periods.length === 0
                ? 'Configure your periods first (Step 1) before generating the timetable.'
                : 'Add at least one non-break period before generating the timetable.'}
            </div>
          )}
        </div>
        <button className="btn btn-primary btn-lg" onClick={generate} disabled={generating || !canGenerate}>
          {generating
            ? <><i className="fa-solid fa-spinner spinner" /> Generating…</>
            : <><i className="fa-solid fa-gears" /> Generate Timetable</>
          }
        </button>
      </div>

      {/* Warning Report */}
      {report && (
        <div className="glass-panel report-card">
          <h4><i className="fa-solid fa-triangle-exclamation" /> Generation Report</h4>
          <p>
            {report.count} allotment{report.count !== 1 ? 's' : ''} could not be fully scheduled
            due to slot constraints:
          </p>
          <div className="warning-list">
            {report.list.map((item, i) => (
              <div key={i} className="warning-item">
                <i className="fa-solid fa-circle-xmark" />
                <span>
                  <strong>{item.teacher}</strong> teaching <strong>{item.subject}</strong> for class{' '}
                  <strong>{item.class}</strong> — no available slots.
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="glass-panel filter-panel">
        <div className="filter-group">
          <label>Filter Grid By</label>
          <select className="form-input" value={filterType} onChange={e => handleFilterTypeChange(e.target.value)}>
            <option value="class">Class &amp; Section</option>
            <option value="teacher">Teacher Schedule</option>
          </select>
        </div>
        <div className="filter-group flex-grow">
          <label>{filterType === 'class' ? 'Choose Class' : 'Choose Teacher'}</label>
          <select className="form-input" value={filterVal} onChange={e => setFilterVal(e.target.value)}>
            <option value="">-- Select --</option>
            {filterOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      </div>

      {/* Timetable Grid */}
      <div className="glass-panel table-wrap">
        <table className="tt-grid">
          <thead>
            <tr>
              <th className="time-col">Period Timing</th>
              {DAYS.map(d => <th key={d}>{d}</th>)}
            </tr>
          </thead>
          <tbody>
            {data.periods.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '48px 0', height: '180px' }}>
                  <i className="fa-solid fa-hourglass-empty" style={{ fontSize: '2.5rem', display: 'block', marginBottom: '12px' }} />
                  Configure your periods first (Step 1).
                </td>
              </tr>
            ) : !filterVal ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '48px 0', height: '180px' }}>
                  <i className="fa-solid fa-circle-info" style={{ fontSize: '2.5rem', display: 'block', marginBottom: '12px' }} />
                  Select a class or teacher above to view their schedule.
                </td>
              </tr>
            ) : (
              data.periods.map(period => (
                <tr key={period.id}>
                  {/* Time label column */}
                  <td>
                    <div className="time-cell">
                      <span className="time-name">{period.name}</span>
                      <span className="time-range">{period.startTime} – {period.endTime}</span>
                    </div>
                  </td>

                  {period.isBreak ? (
                    /* Break spans all 6 day columns */
                    <td colSpan={6} className="break-cell">
                      <i className="fa-solid fa-mug-hot" style={{ marginRight: 8 }} />
                      Break — {period.name} ({period.startTime} – {period.endTime})
                    </td>
                  ) : (
                    /* Render Mon–Sat */
                    DAYS.map((_, dayIdx) => {
                      const day = dayIdx + 1
                      const slot = filtered.find(s => s.day === day && s.periodId === period.id)
                      return (
                        <td key={day}>
                          {slot ? (
                            <div className="session-card">
                              <span className="session-subject">{slot.subject}</span>
                              <div className="session-meta">
                                <span className="session-teacher">
                                  <i className="fa-solid fa-user-tie" style={{ marginRight: 4 }} />
                                  {getTeacherName(slot.teacherId)}
                                </span>
                                <span className="session-class">{getClassName(slot.classId)}</span>
                              </div>
                            </div>
                          ) : (
                            <div className="free-cell">FREE</div>
                          )}
                        </td>
                      )
                    })
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}

import { useState } from 'react'
import { useAppData } from '../../context/AppContext'
import { useToast } from '../../hooks/useToast'

export default function AllotmentsPage() {
  const { data, refresh } = useAppData()
  const { show, ToastContainer } = useToast()

  const [teacherId, setTeacherId] = useState('')
  const [classId, setClassId] = useState('')
  const [subject, setSubject] = useState('')
  const [periods, setPeriods] = useState(4)
  const [saving, setSaving] = useState(false)

  async function handleAdd(e) {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await fetch('/api/allotments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teacherId, classId, subject, periodsPerWeek: periods }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      show('Allotment saved', `${subject} workload assigned successfully.`)
      setSubject(''); setPeriods(4)
      await refresh()
    } catch (err) {
      show('Failed', err.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id) {
    if (!confirm('Remove this allotment?')) return
    try {
      const res = await fetch(`/api/allotments/${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Delete failed')
      show('Deleted', 'Allotment removed.')
      await refresh()
    } catch (err) {
      show('Error', err.message, 'error')
    }
  }

  const getTeacherName = id => data.teachers.find(t => t.id === id)?.name || 'Unknown'
  const getClassName = id => {
    const c = data.classes.find(x => x.id === id)
    return c ? `${c.name} - Sec ${c.section}` : 'Unknown'
  }

  return (
    <>
      <ToastContainer />
      <div className="management-split">
        {/* Form */}
        <div className="glass-panel form-card">
          <h3><i className="fa-solid fa-clipboard-list" /> Allocate Subject Load</h3>
          <p className="form-subtitle">Assign a teacher to a class/subject with weekly period targets.</p>
          <form onSubmit={handleAdd} className="form-stack">
            <div className="form-group">
              <label>Select Teacher</label>
              <select className="form-input" value={teacherId} onChange={e => setTeacherId(e.target.value)} required>
                <option value="">-- Choose Teacher --</option>
                {data.teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Target Class &amp; Section</label>
              <select className="form-input" value={classId} onChange={e => setClassId(e.target.value)} required>
                <option value="">-- Choose Class --</option>
                {data.classes.map(c => (
                  <option key={c.id} value={c.id}>{c.name} - Sec {c.section}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Subject</label>
              <select className="form-input" value={subject} onChange={e => setSubject(e.target.value)} required>
                <option value="">-- Select Subject --</option>
                {data.subjects && data.subjects.map(s => (
                  <option key={s.id} value={s.name}>{s.name}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="allot-ppw">Weekly Periods</label>
              <input id="allot-ppw" type="number" className="form-input" min={1} max={15}
                value={periods} onChange={e => setPeriods(Number(e.target.value))} required />
            </div>
            <button type="submit" className="btn btn-primary w-full" disabled={saving}>
              {saving ? <i className="fa-solid fa-spinner spinner" /> : <i className="fa-solid fa-calendar-check" />}
              {' '}Assign Allotment
            </button>
          </form>
        </div>

        {/* Table */}
        <div className="glass-panel list-card">
          <h3>Workload Registry</h3>
          <div className="allot-table-wrap">
            <table className="allot-table">
              <thead>
                <tr>
                  <th>Teacher</th>
                  <th>Class</th>
                  <th>Subject</th>
                  <th>Periods/Wk</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.allotments.length === 0 ? (
                  <tr><td colSpan={5} className="empty-state">No allotments yet.</td></tr>
                ) : data.allotments.map(a => (
                  <tr key={a.id}>
                    <td><strong>{getTeacherName(a.teacherId)}</strong></td>
                    <td>{getClassName(a.classId)}</td>
                    <td>{a.subject}</td>
                    <td><span className="allot-badge">{a.periodsPerWeek} periods</span></td>
                    <td>
                      <button className="btn-delete" onClick={() => handleDelete(a.id)}>
                        <i className="fa-solid fa-trash-can" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  )
}

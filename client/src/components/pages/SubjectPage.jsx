import { useState } from 'react'
import { useAppData } from '../../context/AppContext'
import { useToast } from '../../hooks/useToast'

const SUBJECT_COLORS = [
  '#6366f1', '#06b6d4', '#10b981', '#f59e0b',
  '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6',
  '#f97316', '#3b82f6', '#84cc16', '#a855f7',
]

function colorFor(name) {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
  return SUBJECT_COLORS[Math.abs(hash) % SUBJECT_COLORS.length]
}

export default function SubjectPage() {
  const { data, refresh } = useAppData()
  const { show, ToastContainer } = useToast()
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleAdd(e) {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await fetch('/api/subjects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      show('Subject saved', `"${json.name}" added to master list.`)
      setName('')
      await refresh()
    } catch (err) {
      show('Failed', err.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id, subjectName) {
    if (!confirm(`Remove subject "${subjectName}"?`)) return
    try {
      const res = await fetch(`/api/subjects/${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Delete failed')
      show('Deleted', `Subject removed.`)
      await refresh()
    } catch (err) {
      show('Error', err.message, 'error')
    }
  }

  return (
    <>
      <ToastContainer />
      <div className="management-split">

        {/* Add Subject Form */}
        <div className="glass-panel form-card">
          <h3><i className="fa-solid fa-book-open" /> Add Subject</h3>
          <p className="form-subtitle">Define the subjects taught in the school. These will be available in allotments.</p>
          <form onSubmit={handleAdd} className="form-stack">
            <div className="form-group">
              <label htmlFor="sub-name">Subject Name</label>
              <input
                id="sub-name"
                type="text"
                className="form-input"
                placeholder="e.g. Mathematics, Physics, History…"
                value={name}
                onChange={e => setName(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary w-full" disabled={saving}>
              {saving ? <i className="fa-solid fa-spinner spinner" /> : <i className="fa-solid fa-plus" />}
              {' '}Save Subject
            </button>
          </form>
        </div>

        {/* Subjects Grid */}
        <div className="glass-panel list-card">
          <h3>Subject Catalogue — {data.subjects.length} registered</h3>
          {data.subjects.length === 0 ? (
            <p className="empty-state">No subjects yet. Add your first subject above.</p>
          ) : (
            <div className="subject-grid">
              {data.subjects.map(s => {
                const color = colorFor(s.name)
                return (
                  <div key={s.id} className="subject-card" style={{ '--sub-color': color }}>
                    <div className="subject-icon" style={{ background: color + '22', color }}>
                      <i className="fa-solid fa-book" />
                    </div>
                    <div className="subject-info">
                      <span className="subject-name">{s.name}</span>
                    </div>
                    <button className="btn-delete" onClick={() => handleDelete(s.id, s.name)} title="Remove">
                      <i className="fa-solid fa-trash-can" />
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </>
  )
}

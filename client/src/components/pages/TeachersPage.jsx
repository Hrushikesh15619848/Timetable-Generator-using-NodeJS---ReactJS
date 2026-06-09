import { useState } from 'react'
import { useAppData } from '../../context/AppContext'
import { useToast } from '../../hooks/useToast'

export default function TeachersPage() {
  const { data, refresh } = useAppData()
  const { show, ToastContainer } = useToast()
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleAdd(e) {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await fetch('/api/teachers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      show('Teacher saved', `${name} added to the roster.`)
      setName('')
      await refresh()
    } catch (err) {
      show('Failed', err.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id) {
    if (!confirm('Remove this teacher? All linked allotments and slots will be deleted.')) return
    try {
      const res = await fetch(`/api/teachers/${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Delete failed')
      show('Deleted', 'Teacher removed.')
      await refresh()
    } catch (err) {
      show('Error', err.message, 'error')
    }
  }

  return (
    <>
      <ToastContainer />
      <div className="management-split">
        {/* Form */}
        <div className="glass-panel form-card">
          <h3><i className="fa-solid fa-user-tie" /> Add Teacher Profile</h3>
          <p className="form-subtitle">Register faculty members in the school master database.</p>
          <form onSubmit={handleAdd} className="form-stack">
            <div className="form-group">
              <label htmlFor="tchr-name">Full Name</label>
              <input id="tchr-name" type="text" className="form-input" placeholder="e.g. Mrs. Clara Jones"
                value={name} onChange={e => setName(e.target.value)} required />
            </div>
            <button type="submit" className="btn btn-primary w-full" disabled={saving}>
              {saving ? <i className="fa-solid fa-spinner spinner" /> : <i className="fa-solid fa-plus" />}
              {' '}Save Teacher
            </button>
          </form>
        </div>

        {/* List */}
        <div className="glass-panel list-card">
          <h3>Teaching Staff</h3>
          {data.teachers.length === 0
            ? <p className="empty-state">No teachers yet. Add faculty above.</p>
            : (
              <div className="entity-list-grid">
                {data.teachers.map(t => (
                  <div key={t.id} className="entity-card">
                    <div>
                      <h4>{t.name}</h4>
                      <span>Faculty member</span>
                    </div>
                    <button className="btn-delete" onClick={() => handleDelete(t.id)} title="Remove">
                      <i className="fa-solid fa-trash-can" />
                    </button>
                  </div>
                ))}
              </div>
            )
          }
        </div>
      </div>
    </>
  )
}

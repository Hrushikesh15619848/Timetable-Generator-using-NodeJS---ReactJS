import { useState } from 'react'
import { useAppData } from '../../context/AppContext'
import { useToast } from '../../hooks/useToast'

export default function ClassesPage() {
  const { data, refresh } = useAppData()
  const { show, ToastContainer } = useToast()

  // Panel 1 — Section form
  const [secName, setSecName] = useState('')
  const [savingSec, setSavingSec] = useState(false)

  // Panel 2 — Class form
  const [className, setClassName] = useState('')
  const [selectedSecs, setSelectedSecs] = useState([])
  const [savingClass, setSavingClass] = useState(false)

  /* ── Section handlers ── */
  async function handleAddSection(e) {
    e.preventDefault()
    setSavingSec(true)
    try {
      const res = await fetch('/api/sections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: secName }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      show('Section saved', `Section "${json.name}" added.`)
      setSecName('')
      await refresh()
    } catch (err) {
      show('Failed', err.message, 'error')
    } finally {
      setSavingSec(false)
    }
  }

  async function handleDeleteSection(id) {
    if (!confirm('Delete this section? Classes using it will also be removed.')) return
    try {
      const res = await fetch(`/api/sections/${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Delete failed')
      show('Deleted', 'Section and its classes removed.')
      await refresh()
    } catch (err) {
      show('Error', err.message, 'error')
    }
  }

  /* ── Class handlers ── */
  function toggleSection(name) {
    setSelectedSecs(prev =>
      prev.includes(name) ? prev.filter(s => s !== name) : [...prev, name]
    )
  }

  async function handleAddClass(e) {
    e.preventDefault()
    if (selectedSecs.length === 0) {
      show('No sections', 'Please check at least one section.', 'error')
      return
    }
    setSavingClass(true)
    try {
      const res = await fetch('/api/classes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: className, sections: selectedSecs }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      const msg = json.created.length > 0
        ? `Added ${json.created.length} class-section(s).`
        : 'All selected sections already exist for this class.'
      show('Done', msg, json.created.length > 0 ? 'success' : 'error')
      setClassName(''); setSelectedSecs([])
      await refresh()
    } catch (err) {
      show('Failed', err.message, 'error')
    } finally {
      setSavingClass(false)
    }
  }

  async function handleDeleteClass(id) {
    if (!confirm('Remove this class-section entry?')) return
    try {
      const res = await fetch(`/api/classes/${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Delete failed')
      show('Deleted', 'Class removed.')
      await refresh()
    } catch (err) {
      show('Error', err.message, 'error')
    }
  }

  return (
    <>
      <ToastContainer />
      <div className="three-panel-grid">

        {/* ── Panel 1: Section Master ── */}
        <div className="glass-panel form-card">
          <h3><i className="fa-solid fa-layer-group" /> Section Master</h3>
          <p className="form-subtitle">Define school sections (e.g. A, B, C).</p>

          <form onSubmit={handleAddSection} className="form-stack">
            <div className="form-group">
              <label htmlFor="sec-name">Section Label</label>
              <input
                id="sec-name"
                type="text"
                className="form-input"
                placeholder="e.g. A"
                maxLength={6}
                value={secName}
                onChange={e => setSecName(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary w-full" disabled={savingSec}>
              {savingSec ? <i className="fa-solid fa-spinner spinner" /> : <i className="fa-solid fa-plus" />}
              {' '}Save Section
            </button>
          </form>

          {/* Saved sections list */}
          {data.sections.length > 0 && (
            <div className="sec-chip-list">
              {data.sections.map(s => (
                <div key={s.id} className="sec-chip">
                  <span>{s.name}</span>
                  <button className="btn-delete" onClick={() => handleDeleteSection(s.id)}>
                    <i className="fa-solid fa-xmark" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── Panel 2: Class Master ── */}
        <div className="glass-panel form-card">
          <h3><i className="fa-solid fa-graduation-cap" /> Class Master</h3>
          <p className="form-subtitle">Enter class name and pick its sections.</p>

          <form onSubmit={handleAddClass} className="form-stack">
            <div className="form-group">
              <label htmlFor="cls-name">Class / Grade Name</label>
              <input
                id="cls-name"
                type="text"
                className="form-input"
                placeholder="e.g. Class 9 or Grade 10"
                value={className}
                onChange={e => setClassName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label>Select Section(s)</label>
              {data.sections.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                  Add sections first (Panel 1).
                </p>
              ) : (
                <div className="sec-checkbox-grid">
                  {data.sections.map(s => (
                    <label key={s.id} className={`sec-check-label ${selectedSecs.includes(s.name) ? 'checked' : ''}`}>
                      <input
                        type="checkbox"
                        checked={selectedSecs.includes(s.name)}
                        onChange={() => toggleSection(s.name)}
                      />
                      Section {s.name}
                    </label>
                  ))}
                </div>
              )}
            </div>

            <button type="submit" className="btn btn-primary w-full" disabled={savingClass || data.sections.length === 0}>
              {savingClass ? <i className="fa-solid fa-spinner spinner" /> : <i className="fa-solid fa-floppy-disk" />}
              {' '}Save Class
            </button>
          </form>
        </div>

        {/* ── Panel 3: Registered Classes List ── */}
        <div className="glass-panel list-card">
          <h3><i className="fa-solid fa-list-check" /> Registered Classes</h3>
          {data.classes.length === 0 ? (
            <p className="empty-state">No classes yet. Use the form to add them.</p>
          ) : (
            <div className="entity-list-grid">
              {data.classes.map(c => (
                <div key={c.id} className="entity-card">
                  <div>
                    <h4>{c.name}</h4>
                    <span>Section {c.section}</span>
                  </div>
                  <button className="btn-delete" onClick={() => handleDeleteClass(c.id)} title="Remove">
                    <i className="fa-solid fa-trash-can" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </>
  )
}

import { useAppData } from '../context/AppContext'

const PAGE_META = {
  periods:    { title: 'Periods Setup',        desc: 'Define school periods count, timings, and breaks.' },
  classes:    { title: 'Class & Section Master', desc: 'Create sections first, then assign them to classes.' },
  subjects:   { title: 'Subject Master',       desc: 'Define all subjects taught in the school.' },
  teachers:   { title: 'Teachers Registry',    desc: 'Add faculty members to the master database.' },
  allotments: { title: 'Subject Allotment',    desc: 'Assign subjects and weekly period loads to teachers.' },
  dashboard:  { title: 'Timetable Dashboard',  desc: 'Generate and inspect the auto-scheduled timetable grid.' },
}

export default function Header({ activePage }) {
  const { data } = useAppData()
  const meta = PAGE_META[activePage] || PAGE_META.periods

  return (
    <header className="content-header">
      <div className="welcome-text">
        <h2>{meta.title}</h2>
        <p>{meta.desc}</p>
      </div>
      <div className="quick-stats">
        <div className="stat-badge">
          <span className="stat-label">Periods</span>
          <span className="stat-val">{data.periods.length}</span>
        </div>
        <div className="stat-badge">
          <span className="stat-label">Classes</span>
          <span className="stat-val">{data.classes.length}</span>
        </div>
        <div className="stat-badge">
          <span className="stat-label">Teachers</span>
          <span className="stat-val">{data.teachers.length}</span>
        </div>
      </div>
    </header>
  )
}

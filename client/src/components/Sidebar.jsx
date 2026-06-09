export default function Sidebar({ activePage, setPage, theme, setTheme }) {
  const navItems = [
    { id: 'periods',    icon: 'fa-clock',            label: '1. Periods Config' },
    { id: 'classes',    icon: 'fa-graduation-cap',   label: '2. Class Master' },
    { id: 'subjects',   icon: 'fa-book-open',        label: '3. Subject Master' },
    { id: 'teachers',   icon: 'fa-user-tie',         label: '4. Teachers Master' },
    { id: 'allotments', icon: 'fa-clipboard-list',   label: '5. Class Allotments' },
    { id: 'dashboard',  icon: 'fa-table-cells-large',label: '6. View Timetable' },
  ]

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="logo-icon">
          <i className="fa-solid fa-network-wired" />
        </div>
        <div className="brand-text">
          <h1>ChronosClass</h1>
          <span>Timetable System</span>
        </div>
      </div>

      <nav className="nav-menu">
        {navItems.map(item => (
          <button
            key={item.id}
            className={`nav-item ${activePage === item.id ? 'active' : ''}`}
            onClick={() => setPage(item.id)}
          >
            <i className={`fa-solid ${item.icon}`} />
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar-footer">
        <button className="theme-btn" onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')}>
          <i className={`fa-solid ${theme === 'dark' ? 'fa-sun' : 'fa-moon'}`} />
          <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
        </button>
      </div>
    </aside>
  )
}

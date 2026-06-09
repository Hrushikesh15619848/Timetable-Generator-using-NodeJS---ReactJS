import { useState, useEffect } from 'react'
import { AppProvider } from './context/AppContext'
import Sidebar from './components/Sidebar'
import Header from './components/Header'
import PeriodsPage from './components/pages/PeriodsPage'
import ClassesPage from './components/pages/ClassesPage'
import SubjectPage from './components/pages/SubjectPage'
import TeachersPage from './components/pages/TeachersPage'
import AllotmentsPage from './components/pages/AllotmentsPage'
import DashboardPage from './components/pages/DashboardPage'

function AppShell() {
  const [page, setPage] = useState('periods')
  const [theme, setTheme] = useState(() => localStorage.getItem('cc-theme') || 'dark')

  useEffect(() => {
    document.body.classList.toggle('light', theme === 'light')
    localStorage.setItem('cc-theme', theme)
  }, [theme])

  const pages = {
    periods:    <PeriodsPage onNext={() => setPage('classes')} />,
    classes:    <ClassesPage onNext={() => setPage('subjects')} />,
    subjects:   <SubjectPage onNext={() => setPage('teachers')} />,
    teachers:   <TeachersPage onNext={() => setPage('allotments')} />,
    allotments: <AllotmentsPage onNext={() => setPage('dashboard')} />,
    dashboard:  <DashboardPage />,
  }

  return (
    <div className="app-layout">
      <Sidebar activePage={page} setPage={setPage} theme={theme} setTheme={setTheme} />
      <main className="main-content">
        <Header activePage={page} />
        {pages[page]}
      </main>
    </div>
  )
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  )
}

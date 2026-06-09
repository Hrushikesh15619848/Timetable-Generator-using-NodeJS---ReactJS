import { createContext, useContext, useState, useEffect, useCallback } from 'react'

export const AppContext = createContext(null)

export function AppProvider({ children }) {
  const [data, setData] = useState({
    periods: [], sections: [], classes: [], subjects: [], teachers: [], allotments: [], timetable: []
  })
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/data')
      const json = await res.json()
      setData(json)
    } catch (e) {
      console.error('Failed to load data', e)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { refresh() }, [refresh])

  return (
    <AppContext.Provider value={{ data, refresh, loading }}>
      {children}
    </AppContext.Provider>
  )
}

export function useAppData() {
  return useContext(AppContext)
}

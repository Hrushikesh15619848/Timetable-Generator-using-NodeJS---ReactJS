import { useState, useCallback } from 'react'
import { createPortal } from 'react-dom'

let toastId = 0

export function useToast() {
  const [toasts, setToasts] = useState([])

  const show = useCallback((title, message, type = 'success') => {
    const id = ++toastId
    setToasts(prev => [...prev, { id, title, message, type }])
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id))
    }, 4200)
  }, [])

  const ToastContainer = () => createPortal(
    <div className="toast-container">
      {toasts.map(t => (
        <div key={t.id} className={`toast ${t.type}`}>
          <div className="toast-icon">
            <i className={`fa-solid ${t.type === 'error' ? 'fa-triangle-exclamation' : 'fa-circle-check'}`} />
          </div>
          <div className="toast-body">
            <h5>{t.title}</h5>
            <p>{t.message}</p>
          </div>
        </div>
      ))}
    </div>,
    document.body
  )

  return { show, ToastContainer }
}

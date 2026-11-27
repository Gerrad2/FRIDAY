import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// Deliberately no StrictMode: its double-invoked effects would open the
// microphone and arm the wake-word engine twice, and the second subscription
// steals the audio stream from the first.
createRoot(document.getElementById('root')!).render(<App />)

const localApp = ['localhost', '127.0.0.1'].includes(window.location.hostname)
if ('serviceWorker' in navigator && (import.meta.env.PROD || localApp)) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}service-worker.js`, { scope: import.meta.env.BASE_URL }).catch((error) => {
      console.warn('[jarvis] app installation support could not start:', error)
    })
  })
}

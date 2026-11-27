import { Component, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

class AppErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  render() {
    if (this.state.error) {
      return <main className="app-crash-screen" role="alert">
        <section className="app-crash-card">
          <span className="app-crash-mark">!</span>
          <p className="app-crash-eyebrow">RUANG AMAN</p>
          <h1>Halaman gagal dimuat</h1>
          <p>Aplikasi mengalami kendala saat menampilkan halaman ini.</p>
          <pre>{this.state.error.message}</pre>
          <button type="button" onClick={() => window.location.reload()}>Muat ulang aplikasi</button>
        </section>
      </main>
    }
    return this.props.children
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppErrorBoundary><App /></AppErrorBoundary>
  </StrictMode>,
)

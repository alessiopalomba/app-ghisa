import { Component, type ErrorInfo, type ReactNode } from 'react'

/** Catches a crash while drawing a page, so the screen is not left white: the rest of the app (the bar, the theme) keeps working. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Page crashed', error, info.componentStack)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <section className="panel notice" role="alert">
        <h2>Qualcosa è andato storto</h2>
        <p className="mute">Questa pagina non si è aperta. I tuoi dati non sono toccati.</p>
        <div className="form-actions">
          <button className="btn" type="button" onClick={() => this.setState({ failed: false })}>
            Riprova
          </button>
          <a className="btn btn-ghost" href="/">
            Torna a Oggi
          </a>
        </div>
      </section>
    )
  }
}

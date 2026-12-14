import { Component, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { useLoader } from '@react-three/fiber'
import App from './App.jsx'
import { GLB_URL, SceneLoader } from './sceneLoader.js'
import './styles.css'

// Canvas forwards errors from the Three tree here, including failures after
// the first geometry has arrived but while the textures are still streaming.
class GameBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  retry = () => {
    // Suspense caches rejected requests as well as successful scenes.
    useLoader.clear(SceneLoader, GLB_URL)
    delete window.__finderProgress
    delete window.__finder
    this.setState({ failed: false })
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="intro scene-error">
        <div className="intro-col">
          <img className="intro-logo" src="ui/intro_logo.webp" alt="Новогодняя охота на слонов" />
          <h1 className="intro-status" role="alert">Не удалось загрузить комнату</h1>
          <p>Проверьте подключение к интернету и попробуйте ещё раз.</p>
          <button type="button" className="intro-start" autoFocus onClick={this.retry}>Попробовать снова</button>
        </div>
      </main>
    )
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <GameBoundary><App /></GameBoundary>
  </StrictMode>,
)

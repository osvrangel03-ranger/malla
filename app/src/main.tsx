import { Component, StrictMode } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import './styles.css';

if (import.meta.env.PROD) {
  registerSW({ immediate: true });
}

const root = document.getElementById('root');
if (!root) throw new Error('No se encontró #root.');

/** Si una pantalla falla, se dice y se puede volver al inicio en vez de quedar en blanco. */
class Safety extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="app">
        <div className="view boot-view" role="alert">
          <h1>Algo falló.</h1>
          <p className="muted">No perdiste nada de lo que ya publicaste.</p>
          <button
            type="button"
            className="button button-primary"
            onClick={() => {
              window.location.hash = '#/';
              window.location.reload();
            }}
          >
            Volver al inicio
          </button>
        </div>
      </div>
    );
  }
}

createRoot(root).render(
  <StrictMode>
    <Safety>
      <App />
    </Safety>
  </StrictMode>,
);

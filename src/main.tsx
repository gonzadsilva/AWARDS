import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/unbounded';
import '@fontsource-variable/manrope';
import './index.css';
import App from './App';
import ErrorBoundary, { reloadOnceForNewVersion } from './components/ErrorBoundary';

// Si se publicó una versión nueva y falla la descarga de una parte del sitio, se recarga sola (una vez).
window.addEventListener('vite:preloadError', (e) => {
  if (reloadOnceForNewVersion()) e.preventDefault();
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
);

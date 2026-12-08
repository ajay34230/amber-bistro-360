import '@fontsource-variable/unbounded/wght.css';
import '@fontsource-variable/hanken-grotesk/wght.css';
import './styles.css';
import './theme.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

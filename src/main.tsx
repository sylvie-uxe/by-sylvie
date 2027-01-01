import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/raleway/wght.css';
import { App } from './App';
import './styles/global.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

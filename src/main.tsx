import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/400-italic.css';
import '@fontsource-variable/inter/index.css';
import '@fontsource-variable/jetbrains-mono/index.css';
import App from './App';
import './styles.css';

// Track the visible viewport so the writing line stays above mobile keyboards.
const vv = window.visualViewport;
const setVh = () => {
  const h = vv ? vv.height : window.innerHeight;
  document.documentElement.style.setProperty('--vvh', `${h}px`);
  // A much shorter visual viewport means an on-screen keyboard is up.
  document.documentElement.classList.toggle('kb-open', h < screen.height * 0.6 && 'ontouchstart' in window);
};
setVh();
vv?.addEventListener('resize', setVh);
window.addEventListener('resize', setVh);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

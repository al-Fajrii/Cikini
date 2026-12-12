import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import './index.css';

// Daftarkan Service Worker PWA secara otomatis (autoUpdate) untuk mode Offline-First
registerSW({
  immediate: true,
  onOfflineReady() {
    console.info('[PANDU PWA] Cache offline siap digunakan pada area blank spot.');
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

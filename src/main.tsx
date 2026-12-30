import React from 'react';
import { createRoot } from 'react-dom/client';
import '../styles.css';
import './components/navigation.css';
import '../supabase-config.js';
import '../app.js';
import '../platform.js';
import App from './App';

const rootElement = document.querySelector<HTMLDivElement>('#react-root');

if (!rootElement) {
  throw new Error('Le point de montage React est introuvable.');
}

createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

import React from 'react';
import { createRoot } from 'react-dom/client';
import Lia from './components/Lia';

const rootElement = document.getElementById('lia-root');
if (rootElement) {
  createRoot(rootElement).render(
      React.createElement(React.StrictMode, null, React.createElement(Lia))
  );
}

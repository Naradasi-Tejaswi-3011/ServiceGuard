import React from 'react';
import ReactDOM from 'react-dom/client';
import { Toaster } from 'react-hot-toast';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
    <Toaster
      position="top-right"
      toastOptions={{
        duration: 3500,
        style: {
          background: '#ffffff',
          color: '#0f172a',
          border: '1px solid #e2e8f0',
          fontSize: '13px',
          fontWeight: 500,
          boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
        },
      }}
    />
  </React.StrictMode>
);

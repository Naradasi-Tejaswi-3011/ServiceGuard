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
          color: '#15252b',
          border: '1px solid #dfe8e6',
          fontSize: '13px',
          fontWeight: 500,
          boxShadow: '0 8px 24px rgba(21, 37, 43, 0.08)',
        },
      }}
    />
  </React.StrictMode>
);

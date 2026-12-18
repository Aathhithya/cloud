import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: '#111114',
              color: '#F4F4F5',
              border: '1px solid #27272A',
              fontSize: '13px',
            },
            success: {
              iconTheme: {
                primary: '#10B981',
                secondary: '#111114',
              },
            },
            error: {
              iconTheme: {
                primary: '#F43F5E',
                secondary: '#111114',
              },
            },
          }}
        />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);

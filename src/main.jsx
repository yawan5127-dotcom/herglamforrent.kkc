
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from '../App.jsx';
import '../style.css';

// ลงทะเบียน Service Worker สำหรับ Push Notification
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register(
        '/service-worker.js'
      );

      console.log('Service Worker พร้อมใช้งาน:', registration.scope);
    } catch (error) {
      console.error('Service Worker registration failed:', error);
    }
  });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

import React from 'react';
import { createRoot } from 'react-dom/client';
import '@/styles/globals.css';
import { OwnerApp } from './owner/OwnerApp.jsx';

createRoot(document.getElementById('owner-root')).render(
  <React.StrictMode>
    <OwnerApp />
  </React.StrictMode>
);

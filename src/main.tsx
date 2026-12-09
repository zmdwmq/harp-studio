import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { runSettingsMigrations } from './core/storageMigration';
import { installGlobalErrorCapture } from './core/diagnostics';

runSettingsMigrations();
installGlobalErrorCapture();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

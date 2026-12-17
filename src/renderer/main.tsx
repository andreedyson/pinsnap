import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { CaptureOverlay } from './components/CaptureOverlay';
import { QuickBar } from './components/QuickBar';
import { ScreenshotToast } from './components/ScreenshotToast';
import { installTauriBridge } from './lib/tauriBridge';
import './index.css';

installTauriBridge();

function RootRouter() {
  const hash = window.location.hash.replace(/^#/, '');
  if (hash === 'capture') return <CaptureOverlay />;
  if (hash === 'toast') return <ScreenshotToast />;
  if (hash === 'quickbar') return <QuickBar />;
  return <App />;
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RootRouter />
  </React.StrictMode>,
);

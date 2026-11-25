import '@fontsource/architects-daughter/400.css';
import '@fontsource/patrick-hand/400.css';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if (__ENABLE_DEVTOOLS__) {
  void import('@devtools/debugDump/debugDump').then((mod) => {
    mod.installDebugConsoleTracker();
  });
}

createRoot(document.getElementById('root')!).render(<App />);

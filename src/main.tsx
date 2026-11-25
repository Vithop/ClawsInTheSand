import '@fontsource/architects-daughter/400.css';
import '@fontsource/patrick-hand/400.css';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { installDebugConsoleTracker } from './game/debugDump';
import './index.css';

installDebugConsoleTracker();

createRoot(document.getElementById('root')!).render(<App />);

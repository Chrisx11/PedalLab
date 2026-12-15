import { createRoot } from 'react-dom/client';
import '@fontsource-variable/archivo/standard.css';
import '@fontsource/yellowtail';
import '@fontsource/michroma';
import '@fontsource-variable/doto/wght.css';
import './art/fonts';
import './style.css';
import App from './App';

createRoot(document.getElementById('root')!).render(<App />);

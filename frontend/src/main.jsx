import { createRoot } from 'react-dom/client';
import 'bootstrap/dist/css/bootstrap.min.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import './styles/global.css';
import './i18n/index.js';
import App from './app/App.jsx';

createRoot(document.getElementById('root')).render(<App />);

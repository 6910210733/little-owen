import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { watchScreen } from './screen';
import './styles.css';

watchScreen();

if (import.meta.env.MODE === 'e2e') void import('./testing').then((m) => m.expose());
// Fonts are drawn into the shop signs, so they load before the 3D world does.
const fonts = Promise.all(['700 40px Mali', '400 16px Mitr', '500 16px Mitr'].map((f) => document.fonts.load(f, 'Aก'))).catch(() => undefined);
void Promise.race([fonts, new Promise((r) => setTimeout(r, 2500))]).then(() => createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>));

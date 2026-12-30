// Works the sounds out beside the page, so that neither this page nor any other stutters meanwhile.
import { make } from './voices.js';
self.onmessage = (e) => { const [key, voice, pitch] = e.data, { x, rate } = make(voice, pitch); self.postMessage([key, x, rate], [x.buffer]); };

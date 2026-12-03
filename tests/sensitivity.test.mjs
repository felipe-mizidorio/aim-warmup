import { convertSens, cmPer360, degreesPerCount } from '../js/sensitivity.js';
const a=(c,m)=>{if(!c)throw new Error(m);console.log('ok',m)};
a(Math.abs(convertSens('cs2','valorant',1.5)-0.4714)<1e-3,'cs2 1.5 -> val 0.471');
a(Math.abs(convertSens('valorant','cs2',0.4)-1.2727)<1e-3,'val 0.4 -> cs2 1.273');
a(Math.abs(cmPer360('cs2',1,400)-103.9)<0.1,'cs2 sens1 400dpi = 103.9cm');
a(degreesPerCount('cs2',2)===0.044,'deg/count');

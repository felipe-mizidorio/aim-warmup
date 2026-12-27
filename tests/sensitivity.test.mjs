import { GAMES, convertSens, cmPer360, degreesPerCount, verticalFov } from '../js/sensitivity.js';
const a=(c,m)=>{if(!c)throw new Error(m);console.log('ok',m)};
a(Math.abs(convertSens('cs2','valorant',1.5)-0.4714)<1e-3,'cs2 1.5 -> val 0.471');
a(Math.abs(convertSens('valorant','cs2',0.4)-1.2727)<1e-3,'val 0.4 -> cs2 1.273');
a(Math.abs(cmPer360('cs2',1,400)-103.9)<0.1,'cs2 sens1 400dpi = 103.9cm');
a(degreesPerCount('cs2',2)===0.044,'deg/count');
// Rainbow Six Siege: valores conferidos com conversores independentes (aimhub.gg, senscalc.org).
a(Math.abs(convertSens('cs2','r6',2)-7.68)<0.01,'cs2 2 -> r6 7.68');
a(Math.abs(convertSens('valorant','r6',0.5)-6.11)<0.01,'val 0.5 -> r6 6.11');
a(Math.abs(convertSens('r6','cs2',8)-2.084)<1e-3,'r6 8 -> cs2 2.084');
a(Math.abs(cmPer360('r6',8,800)-24.9)<0.1,'r6 sens8 800dpi = 24.9cm');
a(verticalFov('cs2',60)===GAMES.cs2.verticalFov&&verticalFov('valorant',60)===GAMES.valorant.verticalFov,'cs2 e valorant ignoram o FOV do r6');
a(verticalFov('r6',75)===75,'r6 usa o FOV escolhido');
a(verticalFov('r6',20)===60&&verticalFov('r6',120)===90,'r6 limita o FOV a 60-90');
a(verticalFov('r6',NaN)===GAMES.r6.verticalFov&&verticalFov('r6',undefined)===GAMES.r6.verticalFov,'r6 sem FOV usa o padrão');

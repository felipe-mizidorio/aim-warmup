// Teste no navegador dos modos de movimento (Playwright + serve.py).
// Uso: node tests/movement.browser.mjs
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PORT = 8765;

const a = (c, m) => { if (!c) throw new Error('FALHOU: ' + m); console.log('ok', m); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = spawn('python3', ['serve.py', String(PORT), '--no-browser'], { cwd: ROOT, stdio: 'ignore' });
await sleep(800);
const browser = await chromium.launch();

/** Abre o jogo, escolhe a aba e o modo, e começa. */
async function open(initScript, query = '') {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  if (initScript) await page.addInitScript(initScript);
  await page.goto(`http://localhost:${PORT}/${query}`);
  await page.waitForFunction(() => window.__aim);
  await page.evaluate(() => window.__aim.enableTestMode());
  return { page, errors };
}

async function choose(page, tab, value) {
  await page.click(`[data-tab=${tab}]`);
  await page.check(`input[name=mode][value=${value}]`);
}

try {
  // ---------- Counter-strafe ----------
  {
    const { page, errors } = await open();
    await choose(page, 'move', 'counterstrafe');
    await page.evaluate(() => window.__aim.startSession());
    await page.evaluate(() => window.__aim.pressKey('KeyD'));
    await sleep(1000);
    const x = await page.evaluate(() => window.__aim.player.body.pos.x);
    a(x > 3, `counter-strafe: segurando D o jogador anda (${x.toFixed(2)} m)`);
    await page.evaluate(() => { window.__aim.releaseKey('KeyD'); window.__aim.pressKey('KeyA'); });
    await sleep(100);
    await page.evaluate(() => window.__aim.releaseKey('KeyA'));
    await sleep(100);
    a(await page.evaluate(() => window.__aim.player.shotInfo().accurate), 'counter-strafe: depois de A, o tiro fica preciso');
    await page.evaluate(() => { window.__aim.shoot(); window.__aim.endStep(); });
    const metrics = await page.evaluate(() => window.__aim.done[0].metrics);
    a(typeof metrics.shots === 'number' && 'accuratePct' in metrics, 'counter-strafe: resultado salvo com as métricas');

    await page.click('#btn-menu');
    await choose(page, 'aim', 'flick');
    await page.evaluate(() => window.__aim.startSession());
    const cam = await page.evaluate(() => window.__aim.camera.position.toArray());
    a(cam.every((v) => v === 0), 'modo de mira depois do movimento: câmera volta para a origem');
    a(errors.length === 0, `sem erros na página (${errors.join(' | ')})`);
    await page.close();
  }

  // ---------- Sem trava de teclado: aviso e tecla C ----------
  {
    const { page, errors } = await open(() => { Object.defineProperty(navigator, 'keyboard', { value: undefined }); });
    await choose(page, 'move', 'counterstrafe');
    await page.evaluate(() => window.__aim.startSession());
    await sleep(300);
    a(await page.isVisible('#key-warning'), 'sem trava de teclado e agachar no Ctrl: aviso do Ctrl+W aparece');
    await page.evaluate(() => window.__aim.endStep());
    await page.click('#btn-menu');
    await choose(page, 'move', 'counterstrafe');
    await page.selectOption('#cfg-crouch', 'KeyC');
    await page.evaluate(() => window.__aim.startSession());
    await sleep(300);
    a(!(await page.isVisible('#key-warning')), 'agachando no C: aviso não aparece');
    await page.evaluate(() => window.__aim.pressKey('KeyC'));
    await sleep(300);
    a(await page.evaluate(() => window.__aim.player.body.crouch) === 1, 'tecla C agacha quando escolhida');
    a(errors.length === 0, `sem erros na página (${errors.join(' | ')})`);
    await page.close();
  }
  // ---------- Exercícios de peek ----------
  {
    const { page, errors } = await open();
    const expected = {
      peek: ['rounds', 'cleanKills', 'deaths', 'movingShots', 'avgTimeToKillMs'],
      widepeek: ['rounds', 'cleanKills', 'deaths', 'movingShots', 'avgTimeToKillMs'],
      crouchpeek: ['rounds', 'cleanKills', 'deaths', 'movingShots', 'avgTimeToKillMs'],
      jiggle: ['peeks', 'safePeeks', 'safePct', 'avgExposedMs'],
    };
    for (const [key, fields] of Object.entries(expected)) {
      await choose(page, 'move', key);
      await page.evaluate(() => window.__aim.startSession());
      await sleep(1000);
      await page.evaluate(() => window.__aim.endStep());
      const m = await page.evaluate(() => window.__aim.done[0].metrics);
      a(fields.every((f) => f in m), `${key}: roda e salva as métricas (${fields.join(', ')})`);
      await page.click('#btn-menu');
    }
    a(errors.length === 0, `sem erros na página (${errors.join(' | ')})`);
    await page.close();
  }
  // ---------- Bunny hop ----------
  {
    const { page, errors } = await open();
    await choose(page, 'move', 'bhop');
    await page.evaluate(() => window.__aim.startSession());
    await sleep(300);
    await page.evaluate(() => {
      const f = window.__aim.mode.finish;
      Object.assign(window.__aim.player.body.pos, { x: (f.min.x + f.max.x) / 2, z: (f.min.z + f.max.z) / 2 });
    });
    await sleep(300);
    const runs = await page.evaluate(() => window.__aim.mode.runs);
    a(runs === 1, 'bunny hop: entrar na chegada conta um percurso');
    const back = await page.evaluate(() => window.__aim.player.body.pos.x);
    a(back < -15, 'bunny hop: depois da chegada volta para a largada');
    await page.evaluate(() => window.__aim.endStep());
    const m = await page.evaluate(() => window.__aim.done[0].metrics);
    a(['runs', 'bestRunS', 'avgRunS', 'topSpeed'].every((k) => k in m), 'bunny hop: métricas salvas');
    a(errors.length === 0, `sem erros na página (${errors.join(' | ')})`);
    await page.close();
  }
  // ---------- Aquecimento de movimento, pior técnica e Progresso por jogo ----------
  {
    const { page, errors } = await open(() => {
      localStorage.setItem('aim-warmup:history', JSON.stringify([
        { date: '2026-12-01T10:00:00Z', game: 'cs2', kind: 'peek', steps: [{ key: 'peek', name: 'Peek e atire', seconds: 60, metrics: { cleanKills: 20 } }] },
        { date: '2026-12-01T10:00:00Z', game: 'valorant', kind: 'peek', steps: [{ key: 'peek', name: 'Peek e atire', seconds: 60, metrics: { cleanKills: 5 } }] },
      ]));
    });
    await page.selectOption('#cfg-game', 'cs2');
    await choose(page, 'move', 'moveroutine');
    await page.evaluate(() => window.__aim.startSession());
    for (let i = 0; i < 6; i++) {
      await page.evaluate(() => { window.__aim.skipInterlude(); });
      await sleep(150);
      await page.evaluate(() => window.__aim.endStep());
    }
    const keys = await page.evaluate(() => window.__aim.done.map((d) => d.key));
    a(keys.join(',') === 'counterstrafe,peek,jiggle,widepeek,crouchpeek,bhop', `aquecimento de movimento: os 6 em ordem (${keys})`);
    const text = await page.textContent('#results-list');
    a(text.includes('Pior técnica hoje') && text.includes('Peek e atire'), 'resultado destaca a pior técnica do dia');
    await page.click('#btn-results-progress');
    await page.selectOption('#progress-mode', 'peek');
    const title = await page.textContent('#progress-metric');
    a(title.includes('CS2'), `Progresso de movimento mostra o jogo (${title})`);
    const count = await page.textContent('#progress-count');
    a(count === '2', `Progresso de movimento conta só sessões do CS2 (${count})`);
    a(errors.length === 0, `sem erros na página (${errors.join(' | ')})`);
    await page.close();
  }
  // ---------- Painel de ajuste (?ajuste) ----------
  {
    const { page, errors } = await open(null, '?ajuste');
    await page.selectOption('#cfg-game', 'cs2');
    const run = await page.inputValue('#tuning input[data-key=runSpeed]');
    a(Math.round(Number(run)) === 215, `painel de ajuste: mostra a corrida do CS2 em u/s (${run})`);
    await page.fill('#tuning input[data-key=runSpeed]', '250');
    await choose(page, 'move', 'counterstrafe');
    await page.evaluate(() => window.__aim.startSession());
    await page.evaluate(() => window.__aim.pressKey('KeyD'));
    await sleep(1200);
    const speed = await page.evaluate(() => window.__aim.player.shotInfo().speed);
    a(speed > 240, `painel de ajuste: mudar a corrida muda o jogo na hora (${speed.toFixed(0)} u/s)`);
    a(errors.length === 0, `sem erros na página (${errors.join(' | ')})`);
    const plain = await browser.newPage();
    await plain.goto(`http://localhost:${PORT}/`);
    await plain.waitForFunction(() => window.__aim);
    a(await plain.$('#tuning') === null, 'sem ?ajuste o painel não aparece');
    await plain.close();
    await page.close();
  }
  // ---------- Correções da revisão ----------
  {
    // Clique de verdade em Começar (sem modo de teste): tela cheia E mouse travado.
    const page = await browser.newPage();
    await page.goto(`http://localhost:${PORT}/`);
    await page.waitForFunction(() => window.__aim);
    await choose(page, 'move', 'counterstrafe');
    await page.click('#btn-start');
    await sleep(600);
    const st = await page.evaluate(() => ({ fs: Boolean(document.fullscreenElement), pl: Boolean(document.pointerLockElement) }));
    a(st.pl, `clique em Começar num modo de movimento trava o mouse (tela cheia: ${st.fs})`);
    // Saiu da tela cheia, pausou e voltou: tela cheia e mouse de novo.
    await page.evaluate(async () => { document.exitPointerLock(); await document.exitFullscreen().catch(() => {}); });
    await sleep(400);
    await page.click('#btn-resume');
    await sleep(600);
    const st2 = await page.evaluate(() => ({ fs: Boolean(document.fullscreenElement), pl: Boolean(document.pointerLockElement) }));
    a(st2.fs && st2.pl, `Continuar volta para tela cheia com o mouse travado (${JSON.stringify(st2)})`);
    await page.close();
  }
  {
    // Peek: depois do abate, o próximo inimigo só aparece quando você volta para trás da parede.
    const { page, errors } = await open();
    await choose(page, 'move', 'peek');
    await page.evaluate(() => window.__aim.startSession());
    await sleep(1200);
    await page.evaluate(() => {
      Object.assign(window.__aim.player.body.pos, { x: 4, z: -1 });
      window.__aim.mode.endRound(window.__aim.ctx, false);
    });
    await sleep(1500);
    a(await page.evaluate(() => window.__aim.mode.enemy === null), 'peek: parado no aberto, o próximo inimigo não aparece');
    await page.evaluate(() => Object.assign(window.__aim.player.body.pos, { x: -1.5, z: 1.5 }));
    await sleep(1200);
    a(await page.evaluate(() => window.__aim.mode.enemy !== null), 'peek: de volta atrás da parede, o próximo inimigo aparece');
    // Counter-strafe: o alvo aparece num momento aleatório, não sempre no mesmo atraso.
    await page.evaluate(() => window.__aim.endStep());
    await page.click('#btn-menu');
    await choose(page, 'move', 'counterstrafe');
    await page.evaluate(() => window.__aim.startSession());
    const delays = await page.evaluate(() => Array.from({ length: 30 }, () => window.__aim.mode.randomDelay()));
    a(Math.max(...delays) - Math.min(...delays) > 0.3, 'counter-strafe: atraso do alvo varia');
    a(errors.length === 0, `sem erros na página (${errors.join(' | ')})`);
    await page.close();
  }
  // ---------- Mouse não travou ao começar (Chrome no Windows): um clique trava ----------
  {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    // Simula o Chrome recusando o travamento logo depois da tela cheia (o clique já foi "gasto").
    await page.addInitScript(() => {
      const real = Element.prototype.requestPointerLock;
      let refuse = 2; // as duas tentativas do Começar (com e sem unadjustedMovement)
      Element.prototype.requestPointerLock = function (...args) {
        if (refuse > 0) { refuse--; return Promise.reject(new DOMException('A user gesture is required', 'NotAllowedError')); }
        return real.apply(this, args);
      };
    });
    await page.goto(`http://localhost:${PORT}/`);
    await page.waitForFunction(() => window.__aim);
    await choose(page, 'move', 'counterstrafe');
    await page.click('#btn-start');
    await sleep(600);
    a(!(await page.evaluate(() => document.pointerLockElement)), 'simulação: o mouse não travou ao começar');
    const msg = await page.textContent('#center-msg');
    a(msg.includes('Clique para travar o mouse'), `aviso para clicar e travar o mouse (${msg})`);
    await page.mouse.click(640, 360);
    await sleep(400);
    a(await page.evaluate(() => Boolean(document.pointerLockElement)), 'um clique na tela trava o mouse');
    a(await page.evaluate(() => window.__aim.mode.shots === 0), 'esse clique não conta como tiro');
    a(errors.length === 0, `sem erros na página (${errors.join(' | ')})`);
    await page.close();
  }
  console.log('movement.browser: tudo ok');
} finally {
  await browser.close();
  server.kill();
}

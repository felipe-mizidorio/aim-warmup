import { pct, ms, avg } from '../base.js';
import { PeekMode } from './peek.js';
import { playerSawEnemy } from '../../movement/enemy.js';

// Jiggle peek: um inimigo de longe (estilo AWP, mira rápida) segura a quina.
// Não precisa atirar: saia só o bastante para vê-lo e volte antes do tiro.
// Um peek só conta se você viu o inimigo. A cada 3 peeks seguros, ele troca de lugar.

const PEEKS_PER_ENEMY = 3;

export class JiggleMode extends PeekMode {
  constructor() {
    super('jiggle', { reactionMs: 250, swingDegPerS: 720 });
    this.name = 'Jiggle peek';
    this.peeks = 0;
    this.safePeeks = 0;
    this.exposures = [];
    this.exposed = null; // { ms, saw } durante uma saída
  }

  start(scene, ctx) {
    super.start(scene, ctx);
    ctx.message('Mostre-se rápido, veja o inimigo e volte');
  }

  get limitRounds() { return false; }

  onEnemyState(state, dt, ctx) {
    if (state !== 'idle') {
      if (!this.exposed) this.exposed = { ms: 0, saw: false };
      this.exposed.ms += dt * 1000;
      const eye = ctx.player.eyePosition;
      if (playerSawEnemy(eye, this.enemy, this.boxes)) this.exposed.saw = true;
      if (state === 'fired') this.finishPeek(false);
      return;
    }
    if (this.exposed) {
      this.finishPeek(true);
      if (this.safeWithThisEnemy >= PEEKS_PER_ENEMY) { ctx.flash('Trocou de lugar', 'ok'); this.endRound(ctx, false); }
    }
  }

  finishPeek(safe) {
    const e = this.exposed;
    this.exposed = null;
    if (!e.saw) return; // saiu sem ver o inimigo: não conta
    this.peeks++;
    this.exposures.push(e.ms);
    if (safe) { this.safePeeks++; this.safeWithThisEnemy++; }
  }

  newEnemy(spot) {
    super.newEnemy(spot);
    this.safeWithThisEnemy = 0;
  }

  shoot(raycaster, ctx) { this.moveShot(ctx); return false; }

  get score() { return this.safePeeks * 100; }
  get safePct() { return this.peeks ? this.safePeeks / this.peeks : null; }

  results() {
    return {
      'Peeks seguros': pct(this.safePct),
      Peeks: this.peeks,
      'Levou tiro': this.deaths,
      'Tempo exposto médio': ms(avg(this.exposures)),
    };
  }

  metrics() {
    return {
      score: this.score, peeks: this.peeks, safePeeks: this.safePeeks, safePct: this.safePct,
      avgExposedMs: avg(this.exposures), deaths: this.deaths,
    };
  }
}

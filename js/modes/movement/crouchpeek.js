import { PeekMode } from './peek.js';

// Crouch peek: a mira do inimigo está na altura da cabeça de alguém em pé.
// Saia agachado (ele precisa ajustar para baixo). O abate só vale agachado.
export class CrouchPeekMode extends PeekMode {
  constructor() {
    super('crouch');
    this.name = 'Crouch peek';
  }

  start(scene, ctx) {
    super.start(scene, ctx);
    ctx.message('Saia agachado e atire');
  }

  shotAllowed(ctx) {
    if (ctx.player.body.crouch >= 1) return true;
    ctx.flash('Atire agachado', 'bad');
    return false;
  }
}

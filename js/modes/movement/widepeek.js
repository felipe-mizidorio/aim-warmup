import { PeekMode } from './peek.js';

// Wide peek: o inimigo está perto, com a mira colada na quina. Saia largo e
// rápido (longe da mira dele), pare e mate antes de ele ajustar.
export class WidePeekMode extends PeekMode {
  constructor() {
    super('wide');
    this.name = 'Wide peek';
  }

  start(scene, ctx) {
    super.start(scene, ctx);
    ctx.message('Saia largo, pare e atire');
  }
}

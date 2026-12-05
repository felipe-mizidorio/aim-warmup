import { PROFILES } from './profiles.js';

// Painel de ajuste do movimento (só com ?ajuste na URL), para Felipe calibrar
// a sensação comparando com o CS2 e o Valorant. Mudanças valem na hora.
// No CS2, distâncias e velocidades aparecem em unidades do jogo (u, u/s).

const U = 0.0254;
const CS2_LENGTHS = new Set(['runSpeed', 'accurateSpeed', 'stopSpeed', 'airSpeedCap', 'gravity', 'jumpSpeed',
  'halfWidth', 'standHeight', 'crouchHeight', 'eyeStand', 'eyeCrouch']);

const editable = (profile) => Object.keys(profile).filter((k) => typeof profile[k] === 'number');

/**
 * Mostra o painel para `profile` (objeto editado no lugar). `onChange()` é
 * chamado depois de cada mudança. Retorna o elemento do painel.
 */
export function openTuningPanel(profile, onChange = () => {}) {
  let el = document.getElementById('tuning');
  if (!el) {
    el = document.createElement('aside');
    el.id = 'tuning';
    document.body.appendChild(el);
  }
  const toShown = (k, v) => (profile.id === 'cs2' && CS2_LENGTHS.has(k) ? v / U : v);
  const fromShown = (k, v) => (profile.id === 'cs2' && CS2_LENGTHS.has(k) ? v * U : v);
  const fmt = (v) => String(Math.round(v * 10000) / 10000);

  el.innerHTML = `<h3>Ajuste do movimento · ${profile.id === 'cs2' ? 'CS2' : 'Valorant'}</h3>` +
    editable(profile).map((k) =>
      `<label>${k}<input type="number" step="any" data-key="${k}" value="${fmt(toShown(k, profile[k]))}" /></label>`).join('') +
    '<button type="button" data-act="copy">Copiar valores</button>' +
    '<button type="button" class="secondary" data-act="reset">Voltar ao padrão</button>' +
    '<p class="hint" data-msg></p>';

  el.querySelectorAll('input[data-key]').forEach((input) => input.addEventListener('input', () => {
    const v = parseFloat(input.value);
    if (!Number.isFinite(v)) return;
    profile[input.dataset.key] = fromShown(input.dataset.key, v);
    onChange();
  }));
  el.querySelector('[data-act=copy]').addEventListener('click', async () => {
    const shown = Object.fromEntries(editable(profile).map((k) => [k, Number(fmt(toShown(k, profile[k])))]));
    const text = JSON.stringify({ game: profile.id, ...shown }, null, 2);
    try { await navigator.clipboard.writeText(text); el.querySelector('[data-msg]').textContent = 'Copiado. Cole na conversa.'; }
    catch { el.querySelector('[data-msg]').textContent = text; }
  });
  el.querySelector('[data-act=reset]').addEventListener('click', () => {
    Object.assign(profile, structuredClone(PROFILES[profile.id]));
    onChange();
    openTuningPanel(profile, onChange);
  });
  return el;
}

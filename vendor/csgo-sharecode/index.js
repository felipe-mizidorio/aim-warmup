import { isCs2Crosshair } from './crosshair-format.js';
import { decodeCs2CrosshairShareCode, encodeCs2Crosshair, isCs2ShareCode, cs2CrosshairToConVars, } from './crosshair.js';
import { decodeLegacyCrosshairShareCode, encodeLegacyCrosshair, legacyCrosshairToConVars, } from './legacy-crosshair.js';
export { encodeMatch, decodeMatchShareCode } from './match.js';
export { InvalidShareCode, InvalidCrosshairShareCode } from './share-code.js';
export function decodeCrosshairShareCode(shareCode) {
    return isCs2ShareCode(shareCode) ? decodeCs2CrosshairShareCode(shareCode) : decodeLegacyCrosshairShareCode(shareCode);
}
export function encodeCrosshair(crosshair) {
    return isCs2Crosshair(crosshair) ? encodeCs2Crosshair(crosshair) : encodeLegacyCrosshair(crosshair);
}
export function crosshairToConVars(crosshair) {
    return isCs2Crosshair(crosshair) ? cs2CrosshairToConVars(crosshair) : legacyCrosshairToConVars(crosshair);
}

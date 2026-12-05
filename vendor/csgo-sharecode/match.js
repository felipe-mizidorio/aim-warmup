import { bytesToBigInt, bytesToShareCode, int16ToBytes, shareCodeToBytes, stringToBytes } from './share-code.js';
export function encodeMatch({ matchId, reservationId, tvPort }) {
    const matchBytes = stringToBytes(matchId.toString(16)).reverse();
    const reservationBytes = stringToBytes(reservationId.toString(16)).reverse();
    const tvBytes = int16ToBytes(tvPort).reverse();
    const bytes = [...matchBytes, ...reservationBytes, ...tvBytes];
    const shareCode = bytesToShareCode(bytes);
    return shareCode;
}
export function decodeMatchShareCode(shareCode) {
    const bytes = shareCodeToBytes(shareCode);
    return {
        matchId: bytesToBigInt(bytes.slice(0, 8).reverse()),
        reservationId: bytesToBigInt(bytes.slice(8, 16).reverse()),
        tvPort: Number(bytesToBigInt(bytes.slice(16, 18).reverse())),
    };
}

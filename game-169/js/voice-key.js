// The file name of a recorded line: speaker plus a short hash of its text. Shared by the game and dev/audio.
export function voiceKey(who, text) {
    let h = 5381;
    for (let i = 0; i < text.length; i++) h = (Math.imul(h, 33) ^ text.charCodeAt(i)) >>> 0;
    return `${who}-${h.toString(36)}`;
}

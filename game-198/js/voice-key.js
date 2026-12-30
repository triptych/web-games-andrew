// What a voiced line's file is called: the speaker and a hash of the exact script text. Edit a line and it loses its
// clip instead of saying the old words. Pure; the game, the tests and dev/audio share it.

export function voiceKey(who, text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return `${who}-${(h >>> 0).toString(36)}`;
}

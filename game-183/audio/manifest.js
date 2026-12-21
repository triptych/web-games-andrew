// ElevenLabs Music (see dev/audio/README.md). Effects remain synthesized.
//
// music:  { lab, battle, victory }: file names in this folder (looping <audio>)
// sfx:    { <event name>: [file, ...] }   hit, crit, pop, zap, harvest, stitch, level, quest, scrap, lose, win
// voice:  { '<who>-<line id>': file }     optional spoken lines for Ivy and the Doctor
export const AUDIO = {
    music: { lab: 'waltz.mp3', battle: 'battle.mp3', victory: 'victory.mp3' },
    sfx: {}, voice: {},
};

// Run with Node 22+: node dev/test-navigator-learn.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import games from '../js/gamedata.js';
import { lessons } from '../navigator/js/lessons.js';
import { analyze, checkpoints, coreFile, courseFiles, keyRoutine } from '../navigator/js/walkthrough.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const { dirs } = JSON.parse(read('navigator/files.json'));
const files = dirs.flatMap(([dir, entries]) => entries.map(([name]) => ({
    owner: dir.split('/')[0], path: dir + '/' + name, name,
    kind: /\.(html?|[cm]?js|css|ts|glsl|frag|vert|py|sh|sql)$/i.test(name) ? 'code' : 'other',
})));
const paths = new Set();
let traced = 0;
for (const game of games) {
    const chapters = courseFiles(files, game.id);
    assert.match(chapters[0]?.path || '', /\/(index|shell)\.html$/, game.id);
    const core = coreFile(chapters);
    for (const file of chapters) {
        paths.add(file.path);
        const lines = read(file.path).split(/\r?\n/);
        const { notes, routines } = analyze(lines);
        for (const note of notes) assert.ok(lines[note.at].trim());
        if (file === core && routines[keyRoutine(routines)]) traced++;
    }
}
assert.equal(traced, games.length, 'Every game needs a traceable core routine');
for (const [path, anchor, , title] of lessons) {
    assert.ok(paths.has(path), title);
    assert.ok(read(path).includes(anchor), title);
}
assert.deepEqual(checkpoints(['if (lost) return;', 'g.hp -= damage;', 'if (g.hp === 0) reset();']),
    ['If lost is true, this call ends here. Later steps are skipped.', 'g.hp decreases by damage.']);
assert.deepEqual(analyze(['if (ready) {', 'function move(dt) {', 'const step = () => {}']).routines,
    [{ name: 'move', at: 1 }, { name: 'step', at: 2 }]);
console.log(`${lessons.length} lessons, ${games.length} games, ${paths.size} chapters, ${traced} core files with function traces`);

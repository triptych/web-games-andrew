// Reading order is deliberately independent of the alphabetical file tree.
const chapters = [
    [/^(index|shell)\.html$/, 'Build the page', 'Find the stage and the script that starts the game. Which elements exist before the first move?'],
    [/^(main|app|boot|index)\./, 'Start the game', 'Follow initialization into the first screen. Identify what runs once and what waits for an event.'],
    [/config|constant|state|data|level|settings|\.json$/, 'Model the world', 'Pick one value and follow it into a rule. Separate fixed tuning values from progress that must reset on a new run.'],
    [/input|control|keyboard|touch|parser|events/, 'Handle actions', 'Follow one gesture or command to the action it requests. Which conditions can block it?'],
    [/save|storage|cloud|persist/, 'Keep progress', 'Compare the saved fields with a fresh game. What should happen when an older save lacks a field?'],
    [/audio|sound|music|sfx/, 'Give audio feedback', 'Trace a cue to its trigger. Check whether repeating the action can leave sounds playing over one another.'],
    [/render|draw|view|scene|art\.|ui\.|hud|style|\.css$|shader|effect/, 'Show the result', 'Connect a visible change to the value behind it. Try changing its appearance without changing the rule.'],
    [/./, 'Run the rules', 'Trace a single action through the functions below. Note what they read, what they change and what they return to the caller.'],
];

export function courseFiles(files, id) {
    const mine = files.filter(f => f.owner === id && (f.kind === 'code' || /^(sprites|atlas)\.json$/.test(f.name)));
    const hasSource = mine.some(f => f.path.includes('/dev/src/'));
    return mine.filter(f => {
        if (/\/(dev|tests?|image_prompts)\//.test(f.path)) return f.path.includes('/dev/src/');
        return !(hasSource && f.name === 'index.html') && !/\.min\.js$/.test(f.name);
    }).map(f => {
        const rank = chapters.findIndex(([pattern]) => pattern.test(f.name.toLowerCase()));
        const [, title, prompt] = chapters[rank];
        return { ...f, title, prompt, rank: rank === chapters.length - 1 ? 3.5 : rank };
    }).sort((a, b) => a.rank - b.rank || a.path.localeCompare(b.path));
}

// Prefer the rules over the page controller when both exist.
export function coreFile(files) {
    for (const pattern of [/\/sim\/game\.js$/, /\/(sim|game|GameScene)\.js$/i,
        /\/sim\/(combat|board)\.js$/, /\/(rules|world|board)\.js$/i, /\/(main|app)\.js$/i]) {
        const match = files.find(f => pattern.test(f.path));
        if (match) return match;
    }
    return files[0];
}

export function introduction(lines) {
    const comments = [];
    for (const line of lines.slice(0, 18)) {
        if (!line.trim() && !comments.length) continue;
        const match = line.match(/^\s*(?:\/\/|\/\*+|\*)\s?(.*)/);
        if (!match || match[1].startsWith('?debug')) break;
        comments.push(match[1].replace(/\*\/$/, ''));
        if (line.includes('*/')) break;
    }
    return comments.join(' ').trim().replace(/\s+\/$/, '');
}

export function keyRoutine(routines) {
    for (const pattern of [/^(step|gameLoop|resolveMove|update|tick|act|updateGame)$/i,
        /^(move|attack|play|advance|start|handle|resolve|update|process|generate|create|find)/i]) {
        const index = routines.findIndex(r => pattern.test(r.name));
        if (index >= 0) return index;
    }
    return 0;
}

// Explain simple statements verbatim rather than guessing what a game-specific variable means.
export function checkpoints(lines) {
    const points = [];
    for (const line of lines) {
        const guard = line.match(/^\s*if\s*\(([^;{}]+?)\)\s*return\b/);
        const write = line.match(/^\s*([\w$]+(?:\.[\w$]+)+)\s*(\+=|-=|\*=|=(?!=|>))\s*([^;]{1,90});/);
        const event = line.match(/\.events\.push\(\{\s*type:\s*['"]([^'"]+)['"]/);
        if (guard) points.push('If ' + guard[1] + ' is true, this call ends here. Later steps are skipped.');
        else if (event) points.push('The game queues “' + event[1] + '”. Look for the code that consumes that event to see how the game responds.');
        else if (write) {
            const [, field, op, value] = write;
            const explanation = { '=': 'is set to', '+=': 'adds or appends', '-=': 'decreases by', '*=': 'is multiplied by' };
            points.push(field + ' ' + explanation[op] + ' ' + value + '.');
        }
        if (points.length === 4) break;
    }
    return points;
}

// Match idioms, not game titles. Each note is attached to the line that prompted it.
const techniques = [
    [/<canvas\b/i, 'Drawing surface', 'The canvas is a bitmap. Locate getContext or the renderer that writes its pixels. CSS size and drawing resolution can differ.'],
    [/<script\b.*\bsrc=/i, 'Entry point', 'The browser loads this script from the page. A module can import its own dependencies; a classic script may instead install a global. Follow the local links below.'],
    [/\bimport\s.*from\s*['"]/, 'Module boundaries', 'The names on the left come from the file on the right. Follow one name to its first use to see which responsibility is delegated.'],
    [/\baddEventListener\s*\(|\.onKeyPress\(/, 'Event handling', 'Registration happens now; the callback runs later. Find the event name and predict which state changes if it fires twice.'],
    [/requestAnimationFrame\s*\(/, 'Frame scheduling', 'This queues one callback before a repaint. Find the next scheduling call and the condition that stops play. Count updates separately from draws.'],
    [/while\s*\([^)]*>=\s*(?:STEP|FIXED_DT|DT)\b/, 'Fixed time steps', 'The loop spends accumulated time in equal slices. A late frame can run several updates before drawing. Check what limits the backlog after a tab has been hidden.'],
    [/\.events\.push\(/, 'Separate rules from feedback', 'The simulation records what happened instead of drawing or playing a sound here. Find where the event list is drained. What would repeat if the consumer forgot to clear it?'],
    [/\b(?:makeRng|seedrandom|mulberry32)\(/, 'Repeatable worlds', 'A seed starts a sequence of choices. Replay the same inputs with the same seed, then consider how one extra random draw could change every later choice.'],
    [/\b(?:Math\.atan2)\(/, 'Aim in any direction', 'atan2 takes the vertical difference first, then the horizontal one. Unlike dividing them, this preserves the quadrant and handles a vertical target. Check whether the angle is used in radians or converted to degrees.'],
    [/\b(?:lerp|slerp)\(/, 'Interpolate motion', 'Identify the endpoints and the blending fraction. Values near zero stay near the start; one reaches the target. Compare moving a visual object smoothly with changing its logical position instantly.'],
    [/\b(?:PerspectiveCamera|OrthographicCamera)\(/, 'Frame a 3D world', 'A perspective camera makes distant objects appear smaller; an orthographic one keeps their size. Look for the near and far limits: objects outside that depth range disappear.'],
    [/\b(?:new Map|new WeakMap)\(/, 'Look up objects by key', 'A map associates a key with a value. Find a set and a get using the same key. What should happen when a lookup has no result?'],
    [/\b(setTimeout|setInterval)\(/, 'Timing', 'A timer queues work for later, not at an exact frame. Check whether a restart can leave an old callback acting on a new game.'],
    [/\b(?:Math\.random|rng)\(/, 'Random choices', 'Trace how a sample becomes a position, item or outcome. Try values near zero and just below one to check the endpoints.'],
    [/Math\.(min|max)\(/, 'Bounds', 'min chooses the smaller value, max the larger. Substitute a value just outside the intended range to see which side this expression limits.'],
    [/Math\.hypot\(/, 'Distance', 'For x and y differences, hypot gives straight-line distance. Try differences of 3 and 4: the distance is 5, not 7.'],
    [/\b(?:collide|isColliding|checkCollision\w*|overlap)\s*\(/i, 'Contact', 'Separate the overlap test from its consequence. Check an edge touch and a second frame of contact: should both cause damage?'],
    [/\.filter\(/, 'Keep survivors', 'The predicate decides which entries enter a new array. Find where the result goes; filter alone does not remove entries from the original.'],
    [/\.splice\(/, 'Edit a collection', 'splice changes the original array. Removing an element shifts later indexes down, so check whether the loop can skip the next entry.'],
    [/\.push\(/, 'Grow a collection', 'push appends to the same array. Find its consumer and check when old entries leave the collection.'],
    [/\.map\(/, 'Transform a list', 'map returns one result per input. Trace the callback for the first item, then find who uses the new array.'],
    [/new Set\(/, 'Unique entries', 'A Set records each distinct value once. Check the key: two objects with identical fields still have different identities.'],
    [/\bfor\s*\(|\bwhile\s*\(/, 'Repeat a rule', 'Trace the first and last iterations. What changes between passes, and what makes the loop stop?'],
    [/\bif\s*\(.*\)\s*(?:\{\s*)?return\b/, 'Guard clause', 'A return here skips the rest of this function. Compare a case that takes this branch with one that continues.'],
    [/\bswitch\s*\(/, 'Dispatch', 'One expression chooses a case. Trace where that branch exits; without a break or return it can continue into another case.'],
    [/\b(?:fillRect|drawImage|fillText|strokeRect)\(/, 'Paint a frame', 'Find the position arguments. Earlier paint can be covered by later paint, so draw order controls what appears in front.'],
    [/\.(?:textContent|innerHTML)\s*=/, 'Update the interface', 'This writes to the page. Trace the right-hand expression back to the game value it displays. Changing the label alone will not change that value.'],
    [/\b(?:AudioContext|createOscillator|createGain)\b/, 'Sound synthesis', 'Follow the audio connections toward the output. Oscillators produce a waveform; gain controls its volume over time.'],
    [/\blocalStorage\b/, 'Persistence', 'Browser storage holds strings across reloads. Find the key, conversion and fallback for missing or invalid values.'],
    [/\b(?:async\s+function|await\s+)/, 'Asynchronous work', 'At await, other events can run before the function resumes. Check how the game handles loading, failure or a screen change during that gap.'],
    [/@media\b/, 'Responsive layout', 'Only matching environments apply these overrides. Compare the layout just above and below the breakpoint, or toggle the named preference.'],
    [/display:\s*(grid|flex)/, 'Layout', 'This container positions its children as a group. Inspect the alignment, gap and wrapping rules at phone width.'],
];

export function analyze(lines) {
    const notes = [];
    for (const [pattern, title, body] of techniques) {
        const at = lines.findIndex(line => !/^\s*(?:\/\/|\*|<!--)/.test(line) && pattern.test(line));
        if (at >= 0) notes.push({ at, title, body });
    }
    const routines = [];
    lines.forEach((line, at) => {
        const match = line.match(/^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?(?:function\s+([\w$]+)\s*\(|(?:const|let|var)\s+([\w$]+)\s*=\s*(?:async\s+)?(?:\([^)]*\)|\w+)\s*=>|(?!(?:if|for|while|switch|catch|with)\b)([\w$]+)\s*\([^)]*\)\s*\{)/);
        if (match) routines.push({ at, name: match[1] || match[2] || match[3] });
    });
    return { notes: notes.sort((a, b) => a.at - b.at), routines };
}

import { esc, matches, terms } from './util.js';
import { fetchFileText, fileUrl } from './data.js';
import { lessons } from './lessons.js';
import { analyze, checkpoints, coreFile, courseFiles, introduction, keyRoutine } from './walkthrough.js';

const lessonLink = i => '#/learn/course/' + (i + 1);
const gameLink = g => '#/learn/' + g.id;
const button = (url, label, primary = false) =>
    `<a class="btn${primary ? ' primary' : ''}" href="${esc(url)}">${esc(label)}</a>`;
const preview = path => `<button class="btn" data-open="${esc(path)}">Full source</button>`;
const play = g => `<a class="btn" href="${esc(fileUrl(g.folder + '/index.html'))}" target="_blank" rel="noopener">Play ↗</a>`;
const row = (url, prefix, title, subtitle) => `<a class="learn-row" href="${esc(url)}">
    <span>${prefix}</span><div><strong>${esc(title)}</strong><small>${esc(subtitle)}</small></div></a>`;

function catalog(page, db, state, { head, gameHay, gameIconImg }) {
    const ts = terms(state.q);
    const games = db.games.filter(g => matches(gameHay(g), ts));
    const series = lessons.map(([path, , , title, body], i) => {
        const g = db.gameById.get(path.split('/')[0]);
        return matches((title + ' ' + body + ' ' + gameHay(g)).toLowerCase(), ts)
            ? row(lessonLink(i), i + 1, title, g.title) : '';
    });
    const section = (title, content) => content && `<h2>${title}</h2><div class="learn-grid">${content}</div>`;
    const basics = lessons.findIndex(([path]) => !path.startsWith('game-001/'));
    page.innerHTML = head('Learn', 'Start with Space Shooter, then follow the code behind any game in the collection.',
        button(lessonLink(0), 'Start lesson 1 →', true)) +
        section('1 · Basics — Space Shooter', series.slice(0, basics).join('')) +
        section('2 · Strategies across games', series.slice(basics).join('')) +
        section('3 · Game walkthroughs · ' + games.length, games.map(g =>
            row(gameLink(g), gameIconImg(g), g.title, g.id + ' · ' + (g.genre || 'Game'))).join('')) +
        (!games.length && !series.some(Boolean) ? '<p>No matches. <a href="#/learn">Show all tutorials</a></p>' : '');
}

function snippet(lines, at, count) {
    const part = lines.slice(at, at + count);
    const indent = Math.min(...part.filter(s => s.trim()).map(s => s.search(/\S/)));
    return '<pre tabindex="0">' + part.map((line, i) =>
        `<span>${String(at + i + 1).padStart(4)}</span>  ${esc(line.slice(indent, indent + 280))}${line.length > indent + 280 ? '…' : ''}`).join('\n') + '</pre>';
}

async function readSource(box, path, render) {
    try {
        const lines = (await fetchFileText(path)).split(/\r?\n/);
        if (box.isConnected) render(lines);
    } catch (error) {
        box.innerHTML = `<p>Could not load this chapter: ${esc(error.message)}</p><button class="btn">Retry</button>`;
        box.querySelector('button').onclick = () => readSource(box, path, render);
    }
}

function lesson(page, db, i, head) {
    const [path, anchor, count, title, body, question, answer] = lessons[i];
    const g = db.gameById.get(path.split('/')[0]);
    page.innerHTML = head(esc(title), `<a href="#/learn">Learn</a> · Lesson ${i + 1} of ${lessons.length} · <a href="${gameLink(g)}">${esc(g.title)}</a>`, play(g)) +
        `<article class="learn-body"><p>${esc(body)}</p>
        <div class="learn-actions"><code>${esc(path)}</code>${preview(path)}</div>
        <div data-example>Loading example…</div>
        <div class="learn-check"><strong>Try it</strong><p>${esc(question)}</p>
        <details><summary>Check your answer</summary><p>${esc(answer)}</p></details></div>
        <div class="learn-actions">${i ? button(lessonLink(i - 1), '← Previous') : ''}
        ${lessons[i + 1] ? button(lessonLink(i + 1), 'Next: ' + lessons[i + 1][3] + ' →', true)
        : button(gameLink(g), 'Walk through the game →', true)}</div></article>`;
    const box = page.querySelector('[data-example]');
    readSource(box, path, lines => {
        const at = lines.findIndex(line => line.includes(anchor));
        box.innerHTML = at < 0 ? '<p>The example moved. Open the full source to explore it.</p>' : snippet(lines, at, count);
    });
    return [db.byPath.get(path)].filter(Boolean);
}

// Resolve only references to known repository files, never execute the lesson source.
function dependencies(lines, file, files, db, chapter) {
    const found = new Set();
    const refs = /(?:\bfrom\s*|\bimport\s*|\b(?:src|href)\s*=\s*)['"]([^'"]+)['"]/g;
    for (const [, ref] of lines.join('\n').matchAll(refs)) {
        if (!/^(?:\.{1,2}\/|[\w-]+[./])/.test(ref)) continue;
        const path = new URL(ref, 'https://local/' + file.path).pathname.slice(1);
        if (db.byPath.get(path)?.kind === 'code') found.add(path);
    }
    if (!found.size) return '';
    return '<h3>Follow the connections</h3><div class="learn-actions">' + [...found].map(path => {
        const i = files.findIndex(f => f.path === path);
        return i >= 0 ? button(chapter(i), path.slice(file.owner.length + 1))
            : `<button class="btn" data-open="${esc(path)}">${esc(path)}</button>`;
    }).join('') + '</div>';
}

function context(lines) {
    const intro = introduction(lines);
    return intro ? `<blockquote>${esc(intro)}</blockquote>` : '';
}

function explain(lines) {
    const points = checkpoints(lines);
    return points.length ? '<h3>Checkpoints in the code</h3><ul>' +
        points.map(point => `<li>${esc(point)}</li>`).join('') + '</ul>' : '';
}

function explore(box, lines, file, files, db, chapter) {
    const { notes, routines } = analyze(lines);
    box.innerHTML = context(lines) + dependencies(lines, file, files, db, chapter) +
        (routines.length ? `<h3>Trace a function</h3><select class="select" aria-label="Function to trace">
        ${routines.map(({ name, at }, i) => `<option value="${i}">${esc(name)} · line ${at + 1}</option>`).join('')}</select>
        <div data-trace></div>` : '') +
        (notes.length ? '<h3>Techniques in source order</h3>' + notes.map(({ at, title, body }) =>
            `<details class="learn-note"><summary>${esc(title)} · line ${at + 1}</summary><p>${esc(body)}</p>${snippet(lines, Math.max(0, at - 1), 6)}</details>`).join('') : '') +
        (!notes.length && !routines.length ? snippet(lines, 0, 18) : '');
    if (!routines.length) return;
    const select = box.querySelector('select');
    select.selectedIndex = keyRoutine(routines);
    const trace = box.querySelector('[data-trace]');
    function show() {
        const i = select.selectedIndex;
        const { at, name } = routines[i];
        const end = routines[i + 1]?.at ?? lines.length;
        const section = lines.slice(at, end);
        const source = section.join('\n');
        const calls = new Set(Array.from(source.matchAll(/\b([\w$]+)\s*\(/g), m => m[1]));
        const next = routines.map((r, j) => r.name !== name && calls.has(r.name)
            ? `<button class="btn" data-routine="${j}">${esc(r.name)} →</button>` : '').join('');
        trace.innerHTML = snippet(lines, at, Math.min(16, end - at)) +
            (end - at > 16 ? '<details><summary>Read the rest of this section</summary></details>' : '') +
            explain(section) +
            (next ? '<p>Follow a local call in this section:</p><div class="learn-actions">' + next + '</div>' : '') +
            '<p>Try a second call. Which values carry over, and which are created again?</p>';
        const rest = trace.querySelector('details');
        if (rest) rest.ontoggle = () => {
            if (rest.open && !rest.querySelector('pre')) rest.insertAdjacentHTML('beforeend', snippet(lines, at + 16, end - at - 16));
        };
    }
    select.onchange = show;
    trace.onclick = e => {
        if (!e.target.hasAttribute('data-routine')) return;
        select.value = e.target.dataset.routine;
        show();
        select.focus();
    };
    show();
}

export function renderLearn(page, db, state, helpers) {
    page.classList.add('learn');
    const { head, href } = helpers;
    const i = Number(state.tab) - 1;
    if (state.id === 'course' && lessons[i]) return lesson(page, db, i, head);
    const g = db.gameById.get(state.id);
    if (!g) {
        catalog(page, db, state, helpers);
        return [];
    }
    const files = courseFiles(db.files, g.id);
    const chapter = j => href({ view: 'learn', id: g.id, tab: files[j].path.slice(g.id.length + 1) });
    const index = files.findIndex(f => f.path === g.id + '/' + state.tab);
    const file = files[index];
    const trail = `<a href="#/learn">Learn</a> · <a href="#/game/${g.id}">${esc(g.title)}</a>`;
    if (!file) {
        const related = lessons.map(([path, , , title], n) => path.startsWith(g.id + '/') ? row(lessonLink(n), n + 1, title, 'Guided lesson') : '').join('');
        page.innerHTML = head(esc(g.title), trail, play(g)) +
            `<p class="learn-body">${esc(g.description)}</p>
            <div class="learn-actions">${files.length ? button(chapter(0), 'Start walkthrough →', true) : ''}${button('#/game/' + g.id + '/code', 'All source & data')}</div>
            <article class="learn-body" data-core></article>
            ${related ? '<h2>Guided lessons</h2><div class="learn-grid">' + related + '</div>' : ''}
            <h2>Code walkthrough · ${files.length} files</h2>
            <p>Play one round first. Pick one action and follow it from the page into the rules, then back to the screen.</p>
            <div class="learn-grid">${files.map((f, n) => row(chapter(n), n + 1, f.path.slice(g.id.length + 1), f.title)).join('')}</div>`;
        const core = coreFile(files);
        const box = page.querySelector('[data-core]');
        if (core) readSource(box, core.path, lines => {
            const { routines } = analyze(lines);
            const n = keyRoutine(routines);
            const entry = routines[n];
            const at = entry?.at ?? 0;
            const count = Math.min(14, (routines[n + 1]?.at ?? lines.length) - at);
            box.innerHTML = `<h2>Inside ${esc(g.title)}</h2>${context(lines)}
                <p>${entry ? 'Start with <code>' + esc(entry.name) + '</code> in ' : 'Start in '}${esc(core.path)}.</p>
                ${snippet(lines, at, count)}${explain(lines.slice(at, at + count))}
                ${button(chapter(files.indexOf(core)), 'Trace this file →')}`;
        });
        return files;
    }
    page.innerHTML = head(esc(file.title), `${trail} · <a href="${gameLink(g)}">Chapter ${index + 1} of ${files.length}</a>`, play(g)) +
        `<article class="learn-body"><div class="learn-actions"><code>${esc(file.path)}</code>${preview(file.path)}</div>
        <p>${esc(file.prompt)}</p><div data-example>Reading source…</div>
        <div class="learn-actions">${button(index ? chapter(index - 1) : gameLink(g), '← Back')}
        ${files[index + 1] ? button(chapter(index + 1), 'Next: ' + files[index + 1].name + ' →', true) : button('#/learn', 'Explore more games →', true)}</div></article>`;
    const box = page.querySelector('[data-example]');
    readSource(box, file.path, lines => explore(box, lines, file, files, db, chapter));
    return files;
}

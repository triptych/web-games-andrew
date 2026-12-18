// lib/core/cloud-ui.js — the Cloud Save screen for any game, on top of lib/core/cloud.js.
//
//   import { makeCloud } from '../lib/core/cloud.js';
//   import { makeCloudUI } from '../lib/core/cloud-ui.js';
//   const cloud = makeCloud({ game: 'game-031' });
//   const cloudUI = makeCloudUI(cloud, {
//       getSave: () => readMySave(),                    // the game's save as stored locally (any JSON), or null
//       applySave: (data) => { writeMySave(data); continueGame(); },
//       summary: (data) => `Floor ${data.floor} · ${data.gold} G`,
//       hasGame: () => playing || !!readMySave(),        // loading would replace something: ask for a second tap
//       version: VERSION, onOpen: pause, onClose: resume,
//   });
//   cloudUI.boot();                                     // at startup: back from the emailed link → opens itself
//   button.onclick = () => cloudUI.open();               // a modal <dialog>; or cloudUI.mount(el) inside your own screen
//   // the simplest applySave: (save) => { writeMySave(save); cloudUI.reload(); }  (the game restarts from it)
//   // while playing: cloudUI.autosave() every so often, cloudUI.autosave({ keepalive: true }) on pagehide
//
// Signed out it asks for an email and sends a sign-in link (one sign-in for every game on the site). Signed in it shows
// the cloud save (summary, when), Save to cloud, Load from cloud (a second tap if it would replace a game here), a
// switch for saving by itself (shared by all games) and Sign out (of every game). Plain DOM, styles injected once
// under .wg-cloud; a game can pass its own button classes to blend in.

import { makeCloud, snapshot, restore, snapValue } from './cloud.js';

/** Standard title/menu dialog for games that resume from local storage on reload.
 * Register after the game's hide handlers so they finish writing before the upload. */
export function setupCloudSave({ game, keys, version, flush, summary, poll }) {
    const cloud = makeCloud({ game });
    const ui = makeCloudUI(cloud, {
        version,
        summary(data) {
            const save = snapValue(data, Array.isArray(keys) ? keys[0] : keys);
            return save ? summary?.(save) : 'Records and progress';
        },
        getSave: () => snapshot(keys),
        applySave(data) {
            if (!restore(data)) throw new Error('Could not write the save on this device.');
            ui.reload();
        },
    });
    ui.boot();
    const leaving = () => ui.autosave({ keepalive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) leaving(); });
    window.addEventListener('pagehide', leaving);
    // games that save on events (a turn, a room, a menu) rather than on a timer pass `poll: true` (or a period in ms):
    // now and then, a save that has changed since the last look is uploaded, so there's no autosave call to place
    if (poll) {
        const look = () => { try { return JSON.stringify(snapshot(keys)); } catch { return ''; } };
        let last = look();
        setInterval(() => {
            if (document.hidden) return;
            const now = look();
            if (now !== last) { last = now; ui.autosave(); }
        }, poll === true ? 150000 : poll);
    }
    return {
        available: cloud.available,
        open() { flush?.(); ui.open(); },
        autosave: ui.autosave,
    };
}

const AUTO_KEY = 'web-games.cloud.auto';
const NOTICE_KEY = 'web-games.cloud.notice';      // sessionStorage: a message to show after reload()
const AUTO_EVERY = 120000;          // quiet uploads at most every 2 minutes

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ago = (iso) => {
    const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
    return s < 90 ? 'just now' : s < 5400 ? `${Math.round(s / 60)} min ago` : s < 129600 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} days ago`;
};
function autoOn() { try { return localStorage.getItem(AUTO_KEY) !== '0'; } catch { return false; } }
function setAuto(on) { try { localStorage.setItem(AUTO_KEY, on ? '1' : '0'); } catch { /* blocked */ } }

const CSS = `
dialog.wg-cloud { border: 0; padding: 0; background: transparent; max-width: none; max-height: none; color: inherit; font: inherit; }
dialog.wg-cloud::backdrop { background: rgba(20, 16, 28, 0.55); }
.wg-cloud .wg-sheet { box-sizing: border-box; width: min(440px, calc(100vw - 24px)); max-height: calc(100dvh - 24px); overflow: auto;
    background: var(--wg-cloud-bg, #fffaf2); color: var(--wg-cloud-ink, #3b2f36); border: 2px solid var(--wg-cloud-edge, #8d5d35);
    border-radius: 18px; padding: 16px; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35); font-family: var(--wg-cloud-font, inherit); }
.wg-cloud .wg-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
.wg-cloud .wg-head h2 { margin: 0; font-size: 22px; }
.wg-cloud p { margin: 6px 0; line-height: 1.4; }
.wg-cloud .wg-note { font-size: 14px; opacity: 0.85; }
.wg-cloud .wg-msg { font-size: 14px; font-weight: 700; min-height: 1em; }
.wg-cloud .wg-msg:empty { display: none; }
.wg-cloud .wg-warn { padding: 8px 10px; border-radius: 10px; background: #fff1d6; border: 2px solid #e0a43a; color: #5a3b00; font-weight: 700; font-size: 14px; }
.wg-cloud .wg-msg.bad { color: #b0303f; } .wg-cloud .wg-msg.good { color: #2f7d52; }
.wg-cloud input[type=email] { box-sizing: border-box; width: 100%; min-height: 44px; padding: 6px 12px; margin: 8px 0; border-radius: 12px;
    border: 2px solid var(--wg-cloud-edge, #8d5d35); font-family: inherit; font-size: 16px; font-weight: 600; color: inherit; background: #fff; }
.wg-cloud .wg-save { display: flex; gap: 10px; align-items: center; margin: 10px 0; padding: 10px; border-radius: 12px; background: rgba(0, 0, 0, 0.05); }
.wg-cloud .wg-save b { display: block; } .wg-cloud .wg-save small { opacity: 0.8; }
.wg-cloud .wg-acts { display: flex; gap: 8px; flex-wrap: wrap; margin: 8px 0; }
.wg-cloud .wg-acts > * { flex: 1 1 140px; }
.wg-cloud .wg-check { display: flex; gap: 8px; align-items: center; font-weight: 700; min-height: 44px; }
.wg-cloud .wg-check input { width: 22px; height: 22px; }
.wg-cloud .wg-btn { min-height: 44px; padding: 8px 14px; border-radius: 12px; border: 2px solid var(--wg-cloud-edge, #8d5d35); cursor: pointer;
    background: #fff; color: inherit; font-family: inherit; font-size: 15px; font-weight: 700; line-height: 1.2; }
.wg-cloud .wg-btn.primary { background: var(--wg-cloud-accent, #e8546a); border-color: var(--wg-cloud-accent-edge, #a8344a); color: #fff; }
.wg-cloud .wg-btn:disabled { opacity: 0.5; cursor: default; }
.wg-cloud .wg-btn:focus-visible, .wg-cloud input:focus-visible { outline: 3px solid #ffc94d; outline-offset: 2px; }
.wg-cloud .wg-x { min-width: 44px; }
.wg-cloud-toast { position: fixed; left: 50%; bottom: max(16px, env(safe-area-inset-bottom)); transform: translateX(-50%); z-index: 2147483000;
    max-width: calc(100vw - 32px); padding: 10px 16px; border-radius: 12px; background: #fffaf2; color: #3b2f36; border: 2px solid #3c8f63;
    font: 700 15px/1.3 system-ui, sans-serif; box-shadow: 0 6px 18px rgba(0, 0, 0, 0.3); pointer-events: none; animation: wg-toast 4.2s forwards; }
.wg-cloud-toast.bad { border-color: #c0394f; }
@keyframes wg-toast { 0% { opacity: 0; transform: translate(-50%, 10px); } 8%, 85% { opacity: 1; transform: translate(-50%, 0); } 100% { opacity: 0; } }`;

/** A small notice at the bottom of the screen, for games without their own toasts. */
function builtinToast(text, kind = '') {
    injectCSS();
    const el = document.createElement('div');
    el.className = 'wg-cloud-toast ' + kind;
    el.setAttribute('role', 'status');
    el.textContent = text;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 4200);
}

function injectCSS() {
    if (document.getElementById('wg-cloud-style')) return;
    const st = document.createElement('style');
    st.id = 'wg-cloud-style';
    st.textContent = CSS;
    document.head.appendChild(st);
}

export function makeCloudUI(cloud, {
    getSave, applySave, summary = () => '', hasGame = () => !!getSave(), version = '', title = 'Cloud Save',
    onOpen = () => {}, onClose = () => {}, toast = builtinToast, classes = {},
} = {}) {
    const cls = { btn: 'wg-btn', primary: 'wg-btn primary', ...classes };
    let info;                 // the online save row, null if none, undefined if not known yet
    // busy: a tap is being handled (a second tap meanwhile is ignored). autoP: an automatic upload in flight; a tap
    // waits for it rather than being dropped (Giant's Vault ticks its autosave even on the title screen, and a tap on
    // Save to cloud during it used to do nothing at all)
    let busy = false, autoP = null, armed = 0, armedUp = 0, lastAuto = 0, noticed = false;
    // the cloud holds a version this device hasn't matched: saved since on another device (or never synced here). Then
    // nothing uploads by itself, and the player chooses: load it, or keep this device's game (a second tap)
    const newer = () => !!info && info.updated_at !== cloud.synced;
    const notice = () => {
        if (noticed) return;
        noticed = true;
        toast?.(hasGame()
            ? '☁️ There is a newer save of this game in the cloud, from another device. Cloud saving is paused here: open ☁️ Cloud Save to load it or keep this one.'
            : '☁️ You have a save of this game in the cloud: open ☁️ Cloud Save to load it.', hasGame() ? 'bad' : 'good');
    };
    let host = null;          // the element we render into
    let dialog = null;

    const msg = (text, kind = '') => { const m = host?.querySelector('.wg-msg'); if (m) { m.textContent = text; m.className = 'wg-msg ' + kind; } };
    const sum = (data) => { try { return String(summary(data) || ''); } catch { return ''; } };

    function render() {
        if (!host) return;
        const body = host.querySelector('.wg-body');
        if (!cloud.signedIn) {
            const v = body.querySelector('input[type=email]')?.value || '';
            body.innerHTML = `<p class="wg-note">Sign in to keep a copy of your game online and carry on from another device or browser. You'll get an email with a sign-in link: no password. One sign-in works for every game here.</p>
                <form class="wg-form"><input type="email" autofocus required autocomplete="email" placeholder="you@example.com" aria-label="Email" value="${esc(v)}"></form>
                <div class="wg-acts"><button type="button" class="${cls.primary}" data-wgc="signin">✉️ Email me a sign-in link</button></div>`;
            return;
        }
        const has = !!info, local = !!hasGame(), clash = newer() && local;
        // a button waiting for its second tap keeps saying so, even if the screen is redrawn meanwhile (the cloud
        // save arriving a moment after the first tap redrew it and hid the warning, while the second tap stayed armed)
        const live = (t) => Date.now() - t <= 5000;
        const upLabel = live(armedUp) ? '⚠️ Tap again to replace the cloud save' : clash ? '⬆️ Keep this device\'s game' : '⬆️ Save to cloud';
        const downLabel = live(armed) ? '⚠️ Tap again to replace this game' : clash ? '⬇️ Load the newer cloud save' : '⬇️ Load from cloud';
        body.innerHTML = `<p>Signed in as <b>${esc(cloud.email || 'you')}</b></p>
            ${clash ? '<p class="wg-warn">⚠️ The cloud has a newer save of this game, from another device. Cloud saving is paused here until you choose: load it, or keep this device\'s game instead.</p>' : ''}
            <div class="wg-save"><span style="font-size:28px" aria-hidden="true">☁️</span><div>${info === undefined ? '<b>Checking the cloud…</b>'
                : has ? `<b>${esc(info.summary || 'A saved game')}</b><small>Saved ${ago(info.updated_at)}${info.version ? ` · v${esc(info.version)}` : ''}</small>` : '<b>No cloud save yet</b>'}</div></div>
            <div class="wg-acts">
                <button type="button" class="${clash ? cls.btn : cls.primary}" data-wgc="up" ${local ? '' : 'disabled'}>${upLabel}</button>
                <button type="button" class="${clash ? cls.primary : cls.btn}" data-wgc="down" ${has ? '' : 'disabled'}>${downLabel}</button>
            </div>
            <label class="wg-check"><input type="checkbox" data-wgc="auto" ${autoOn() ? 'checked' : ''}> Save to the cloud by itself while I play</label>
            <button type="button" class="${cls.btn}" data-wgc="signout">Sign out (of every game)</button>`;
    }

    async function fetchInfo() {
        if (!cloud.signedIn) { info = undefined; return; }
        try { info = await cloud.download(); }
        catch (e) { msg(e.message, 'bad'); if (!cloud.signedIn) info = undefined; }
        render();
        ui.onInfo?.(info);
        if (newer()) notice();
    }

    async function action(what, el) {
        if (what === 'auto') { setAuto(el.checked); return; }
        if (busy && what !== 'signout') return;
        busy = true;
        try {
            if (autoP) { if (what === 'up') msg('Saving…'); await autoP; }
            if (what === 'signin') {
                const email = host.querySelector('input[type=email]').value.trim();
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg('Type your email address first.', 'bad'); return; }
                msg('Sending…');
                await cloud.signIn(email);
                msg(`Check your inbox at ${email} and tap the link: it brings you back here, signed in. (It can take a minute; look in spam too.)`, 'good');
            } else if (what === 'up') {
                const save = getSave();
                if (!save) { msg('There is no game to save yet.', 'bad'); return; }
                // the cloud has a newer save from elsewhere: replacing it is the player's choice, made with a second tap
                const force = newer();
                if (force && Date.now() - armedUp > 5000) {
                    armedUp = Date.now();
                    el.textContent = '⚠️ Tap again to replace the cloud save';
                    msg(`The cloud save (${info.summary || 'saved ' + ago(info.updated_at)}) is newer than this device's game. Tap again to replace it with this one.`);
                    return;
                }
                armedUp = 0;
                msg('Saving…');
                const s = sum(save);
                try {
                    const at = await cloud.upload(save, { version, summary: s, force });
                    lastAuto = Date.now();
                    info = { data: save, version: String(version), summary: s, updated_at: at };
                    render(); ui.onInfo?.(info);
                    msg('Saved to the cloud. ☁️', 'good');
                } catch (e) {
                    if (e.code !== 'cloud_newer') throw e;
                    await fetchInfo();
                    msg('Another device saved this game to the cloud in the meantime: nothing was overwritten. Load it, or tap Keep this device\'s game.', 'bad');
                }
            } else if (what === 'down') {
                if (info?.data == null) return;
                if (hasGame() && Date.now() - armed > 5000) {
                    armed = Date.now();
                    el.textContent = '⚠️ Tap again to replace this game';
                    msg(`This replaces your game on this device with the cloud save (${info.summary || 'saved ' + ago(info.updated_at)}).`);
                    return;
                }
                armed = 0;
                const data = info.data;
                cloud.markSynced(info.updated_at);           // this device now matches the cloud: autosave may follow it
                ui.close();
                await applySave(data);
                toast?.('☁️ Loaded your cloud save', 'good');
            } else if (what === 'signout') {
                await cloud.signOut();
                info = undefined;
                render(); ui.onInfo?.(info);
                msg('Signed out of every game. Your game on this device is still here.');
            }
        } catch (e) {
            msg(e.message || 'Something went wrong.', 'bad');
            if (!cloud.signedIn) { info = undefined; render(); }
        } finally { busy = false; }
    }

    function wire(el) {
        el.addEventListener('click', (e) => { const b = e.target.closest('button[data-wgc]'); if (b && !b.disabled) action(b.dataset.wgc, b); });
        el.addEventListener('change', (e) => { if (e.target.dataset?.wgc === 'auto') action('auto', e.target); });
        el.addEventListener('submit', (e) => { e.preventDefault(); action('signin'); });
    }

    const ui = {
        get info() { return info; },
        get autoOn() { return autoOn(); },
        onInfo: null,             // (info) => {} when the online save is learned or changes (e.g. a title-screen label)

        /** Render inside an element the game owns (its own screen); adds a message line under it. */
        mount(el) {
            injectCSS();
            el.classList.add('wg-cloud');
            el.innerHTML = '<div class="wg-body"></div><p class="wg-msg" aria-live="polite"></p>';
            if (!el.__wgWired) { wire(el); el.__wgWired = true; }
            host = el;
            armed = 0;
            render();
            if (cloud.signedIn) fetchInfo();
        },

        /** A modal dialog of its own. */
        open() {
            injectCSS();
            if (!dialog) {
                dialog = document.createElement('dialog');
                dialog.className = 'wg-cloud';
                dialog.setAttribute('aria-label', title);
                dialog.innerHTML = `<div class="wg-sheet"><div class="wg-head"><h2>☁️ ${esc(title)}</h2><button type="button" class="${cls.btn} wg-x" data-wgclose aria-label="Close">✕</button></div>
                    <div class="wg-body"></div><p class="wg-msg" aria-live="polite"></p>
                    <div class="wg-acts"><button type="button" class="${cls.btn}" data-wgclose>Done</button></div></div>`;
                wire(dialog);
                dialog.addEventListener('click', (e) => { if (e.target.closest('[data-wgclose]') || e.target === dialog) ui.close(); });
                // keep the game's own key handling out of the dialog (Escape still closes it)
                dialog.addEventListener('keydown', (e) => e.stopPropagation());
                // the close event comes a moment later: if the dialog was opened again meanwhile it is not a close any more
                dialog.addEventListener('close', () => { if (dialog.open) return; host = null; onClose(); });
                document.body.appendChild(dialog);
            }
            host = dialog;
            armed = 0;
            msg('');
            render();
            if (!dialog.open) {
                dialog.showModal();
                onOpen();
                // start in the email box when signed out, else on the first action (not the ✕)
                (dialog.querySelector('.wg-body input[type=email]') || dialog.querySelector('.wg-body button:not([disabled])'))?.focus();
            }
            if (cloud.signedIn) fetchInfo();
        },

        close() { if (dialog?.open) dialog.close(); },

        /** Re-render (after the game's state changed under an open screen). */
        refresh() { render(); },

        /** Learn the online save without showing anything (e.g. for a title-screen label). */
        check() { return cloud.signedIn ? fetchInfo() : Promise.resolve(); },

        /**
         * At startup: if the page was opened from the emailed link, keep the sign-in and open the dialog (or call
         * onSignedIn to show your own screen). Returns what cloud.consumeRedirect() returned.
         */
        boot({ onSignedIn = () => ui.open() } = {}) {
            // off the site (an itch.io build, say) the emailed link couldn't come back here: no Cloud Save buttons
            if (!cloud.available) { for (const b of document.querySelectorAll('[data-act="cloud"]')) b.hidden = true; return null; }
            // a message left by reload() (e.g. "Loaded your cloud save")
            try { const n = sessionStorage.getItem(NOTICE_KEY); if (n) { sessionStorage.removeItem(NOTICE_KEY); setTimeout(() => toast?.(n, 'good'), 300); } } catch { /* blocked */ }
            const r = cloud.consumeRedirect();
            if (r === 'signed-in') { toast?.(`☁️ Signed in as ${cloud.email || 'you'}`, 'good'); setTimeout(onSignedIn); }
            else if (r) toast?.(`Sign-in didn't work: ${r}`, 'bad');
            else if (cloud.signedIn) setTimeout(() => ui.check());
            return r;
        },

        /**
         * Reload the page, showing `message` once it's back (boot() shows it). The simplest applySave for most games:
         * write the cloud save where the game keeps its own, then reload, so the game starts from it as from a local save.
         */
        reload(message = '☁️ Loaded your cloud save') {
            try { sessionStorage.setItem(NOTICE_KEY, message); } catch { /* blocked */ }
            location.reload();
        },

        /**
         * Quietly upload the current save if signed in and the switch is on, at most every 2 minutes (keepalive, for
         * pagehide, ignores the timer). Never over a newer cloud save from another device: then it holds off and tells
         * the player once (the database refuses such an upload too). Other errors are logged, never shown.
         */
        autosave({ keepalive = false, force = false } = {}) {
            if (!cloud.signedIn || !autoOn() || busy || autoP) return;
            if (newer()) { notice(); return; }               // a newer cloud save from elsewhere: never overwrite it
            if (!keepalive && !force && Date.now() - lastAuto < AUTO_EVERY) return;
            const save = getSave();
            if (!save) return;
            lastAuto = Date.now();
            const s = sum(save);
            autoP = cloud.upload(save, { version, summary: s, keepalive })
                .then((at) => { info = { data: save, version: String(version), summary: s, updated_at: at }; ui.onInfo?.(info); })
                .catch((e) => {
                    // refused by the database because another device saved since: learn what's there and say so once
                    if (e.code === 'cloud_newer') { if (!keepalive) fetchInfo(); return; }
                    console.warn('[cloud]', e.message);
                })
                .finally(() => { autoP = null; });
        },
    };
    cloud.onChange(() => { info = undefined; render(); if (cloud.signedIn) fetchInfo(); else ui.onInfo?.(info); });
    return ui;
}

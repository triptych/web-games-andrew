// Hearthbloom: ☁️ Cloud Save (the shared lib/core/cloud-ui.js dialog; one sign-in for every game on the site, and
// this game's rows are 'game-180'). dev/build.mjs inlines this after the two lib files, in a module script, so it runs
// once the game script has left window.hbCloud. The save changes on actions rather than on a timer, so `poll` uploads
// it now and then when it has changed (and the dialog's own hooks upload it as the tab is hidden or closed).
const hb = window.hbCloud;
const cloudUI = setupCloudSave({
    game: 'game-180', keys: hb.key, version: hb.version, flush: hb.flush, poll: true,
    summary: (s) => (s && s.data && s.data.day ? `Day ${s.data.day}` : 'A cozy village'),
});
hb.ui = cloudUI;
hb.available = cloudUI.available;
// the title's and the pause sheet's ☁️ Cloud Save buttons, caught before the game's own menu handlers
document.addEventListener('click', (e) => {
    if (!e.target.closest?.('[data-act="cloud"]')) return;
    e.stopPropagation();
    cloudUI.open();
}, true);

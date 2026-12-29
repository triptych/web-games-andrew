function loadStyle() {
  return new Promise((resolve, reject) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'style.css';
    link.onload = resolve;
    link.onerror = () => reject(new Error('Could not load Gemcore styles'));
    document.head.append(link);
  });
}

async function start(bridge) {
  await bridge.initialize();
  bridge.setGameLoadingProgress(0);
  const { platform, advertisement, storage, EVENT_NAME: events } = bridge;
  const languages = new Set(['en']);
  const language = platform.language;
  document.documentElement.lang = languages.has(language) ? language : 'en';
  document.body.dataset.device = ['mobile', 'tablet'].includes(bridge.device.type) ? 'touch' : 'desktop';
  document.body.addEventListener('contextmenu', (event) => event.preventDefault());

  const [{ setPortal }, { loadPortalSave }] = await Promise.all([
    import('./js/platform.js'), import('./js/save.js'),
  ]);
  let adPending = false;
  let adState = advertisement.interstitialState;
  let hostPaused = platform.isPaused;
  let hostAudio = platform.isAudioEnabled;
  let paused = false;
  let audio;
  let toast;
  let ready = false;
  let adFinished;
  const listeners = new Set();
  const resumes = new Set();

  function sync() {
    const next = hostPaused || document.hidden || adPending || adState === 'opened';
    document.body.inert = !ready || next;
    document.body.toggleAttribute('data-platform-paused', next);
    audio?.setHostMuted(!hostAudio || next);
    if (paused === next) return;
    paused = next;
    for (const listener of listeners) listener(paused);
    if (!paused) {
      for (const resume of resumes) resume();
      resumes.clear();
    }
  }

  const whenActive = () => paused ? new Promise((resolve) => resumes.add(resolve)) : Promise.resolve();
  function reportError(message, error) {
    console.error(`Gemcore: ${message}`, error);
    toast?.(message);
  }

  setPortal({
    storage: {
      get: (keys) => storage.get(keys, false),
      set: (keys, values) => storage.set(keys, values),
      delete: (keys) => storage.delete(keys),
    },
    get paused() { return paused; },
    onPause(listener) { listeners.add(listener); },
    whenActive,
    reportError,
    milestone(id) {
      platform.sendCustomMessage(id).catch((error) => console.warn(`Gemcore: could not report ${id}`, error));
    },
    async betweenLevels() {
      if (!advertisement.isInterstitialSupported) return;
      adPending = true;
      sync();
      try {
        await new Promise((resolve, reject) => {
          // A missing loading callback must not trap the player. Never time out an open ad.
          const timeout = setTimeout(() => {
            if (adState !== 'opened') reject(new Error('No interstitial response'));
          }, 12000);
          adFinished = () => { clearTimeout(timeout); resolve(); };
          try { advertisement.showInterstitial('level_end'); }
          catch (error) { clearTimeout(timeout); reject(error); }
        });
      } catch (error) {
        console.warn('Gemcore: interstitial unavailable', error);
      } finally {
        adFinished = null;
        adPending = false;
        sync();
      }
      await whenActive();
    },
  });

  platform.on(events.PAUSE_STATE_CHANGED, (value) => { hostPaused = value; sync(); });
  platform.on(events.AUDIO_STATE_CHANGED, (value) => { hostAudio = value; sync(); });
  advertisement.on(events.INTERSTITIAL_STATE_CHANGED, (state) => {
    adState = state;
    if (state === 'closed' || state === 'failed') adFinished?.();
    sync();
  });
  document.addEventListener('visibilitychange', sync);
  sync();

  await Promise.all([loadStyle(), loadPortalSave()]);
  bridge.setGameLoadingProgress(35);
  const template = document.getElementById('game-template');
  template.replaceWith(template.content);
  const [{ audio: gameAudio }, { toast: gameToast }, { art }] = await Promise.all([
    import('./js/audio.js'), import('./js/ui.js'), import('./js/art.js'),
  ]);
  audio = gameAudio;
  toast = gameToast;
  sync();
  bridge.setGameLoadingProgress(65);
  await import('./js/main.js');
  const images = await Promise.all([art.title.ready, ...art.gems.map((gem) => gem.ready), art.jewel.idle.ready, art.bg[0].ready]);
  if (images.some((image) => image.failed)) throw new Error('Could not load Gemcore artwork');
  await document.fonts.ready;
  ready = true;
  sync();
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  bridge.setGameLoadingProgress(100);
  await platform.sendMessage('game_ready');
}

start(window.bridge).catch((error) => {
  console.error('Gemcore: Playgama startup failed', error);
  const message = document.createElement('p');
  message.setAttribute('role', 'alert');
  message.textContent = 'Gemcore could not start or load your progress. Please reload to try again.';
  document.body.inert = false;
  document.body.replaceChildren(message);
});

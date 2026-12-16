// Little line icons for the menus, drawn on a 16×16 grid with square caps so
// they read as pixels on the LCD. They use currentColor, so they glow with
// whatever screen tint is picked.

const svg = (body, cls = '') =>
    `<svg class="ico ${cls}" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="miter">${body}</svg>`;

export const ICONS = {
    popular: svg('<path d="M2 13.5h12M3 10V7m5 3V2m5 8V5" stroke-width="2.4"/>'),
    cloud: svg('<path d="M4.4 12.6h7.8a2.8 2.8 0 00.4-5.6 4 4 0 00-7.7-1A3.3 3.3 0 004.4 12.6z"/>'),
    dragonfly: svg('<path d="M8 4.6v10M7 3.2a1 1 0 102 0 1 1 0 10-2 0"/><path d="M7.4 5.6C5.6 3.9 2.2 3.6 1.6 4.8s3.2 2 5.8 1.6M8.6 5.6c1.8-1.7 5.2-2 5.8-.8s-3.2 2-5.8 1.6M7.4 7.4c-2 .5-5 1.9-4.6 3s3.4-.5 4.6-2M8.6 7.4c2 .5 5 1.9 4.6 3s-3.4-.5-4.6-2"/>', 'thin'),
    feed: svg('<path d="M8 5.2c-3-2.2-6.3 0-5.7 3.6S5.5 14.6 8 13.6c2.5 1 6.3-1.2 5.7-4.8S11 3 8 5.2z"/><path d="M8 5c0-1.6.6-2.6 2.2-3.2"/>'),
    play2: svg('<path d="M8 1.6l1.7 4.7 4.7 1.7-4.7 1.7L8 14.4l-1.7-4.7L1.6 8l4.7-1.7z"/>'),
    lounge: svg('<path d="M2.4 2.6h11.2L8 8.6zM8 8.6v5M4.8 14h6.4M10.6 2.6l2-1.6"/><circle cx="12.6" cy="1.4" r=".2"/>'),
    heart: svg('<path d="M8 13.8L2.6 8.4a3.1 3.1 0 014.6-4.2L8 5l.8-.8a3.1 3.1 0 014.6 4.2z"/>'),
    pin: svg('<path d="M8 14.6S3.4 10 3.4 6.4a4.6 4.6 0 019.2 0C12.6 10 8 14.6 8 14.6z"/><circle cx="8" cy="6.4" r="1.6"/>'),
    book: svg('<path d="M1.8 3h4.6A1.6 1.6 0 018 4.6V14a1.6 1.6 0 00-1.6-1.4H1.8zM14.2 3H9.6A1.6 1.6 0 008 4.6V14a1.6 1.6 0 011.6-1.4h4.6z"/>'),
    all: svg('<rect x="2" y="2" width="5" height="5"/><rect x="9" y="2" width="5" height="5"/><rect x="2" y="9" width="5" height="5"/><rect x="9" y="9" width="5" height="5"/>'),
    new: svg('<path d="M8 1.5v4M8 10.5v4M1.5 8h4M10.5 8h4M4 4l1.8 1.8M10.2 10.2L12 12M12 4l-1.8 1.8M5.8 10.2L4 12"/>'),
    genres: svg('<path d="M2 3h5l1.5 2H14v8H2z"/><path d="M2 7h12"/>'),
    fav: svg('<path d="M8 1.8l1.9 4 4.3.5-3.2 3 .9 4.3L8 11.4l-3.9 2.2.9-4.3-3.2-3 4.3-.5z"/>'),
    recent: svg('<circle cx="8" cy="8" r="6"/><path d="M8 4.5V8l2.5 2"/>'),
    updated: svg('<circle cx="8" cy="8" r="6.3"/><path d="M8 11.5V4.8M5.3 7.5L8 4.8l2.7 2.7"/>'),
    cover: svg('<path d="M1.5 4l3 1v6l-3 1z"/><rect x="5.5" y="3" width="5" height="10"/><path d="M14.5 4l-3 1v6l3 1z"/>'),
    search: svg('<circle cx="6.5" cy="6.5" r="4.3"/><path d="M10 10l4.5 4.5"/>'),
    shuffle: svg('<path d="M1.5 4.5h3l6 7h4M1.5 11.5h3l1.8-2.1M9 6.6l1.5-2.1h4"/><path d="M12.5 2.5l2 2-2 2M12.5 9.5l2 2-2 2"/>'),
    settings: svg('<circle cx="8" cy="8" r="2.2"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M12.6 3.4l-1.4 1.4M4.8 11.2l-1.4 1.4"/>'),
    about: svg('<circle cx="8" cy="8" r="6.3"/><path d="M8 7v4.5M8 4.4v.2"/>'),
    sound: svg('<path d="M2 6h3l4-3v10l-4-3H2z"/><path d="M11.5 5.5a3.5 3.5 0 010 5M13.5 3.5a6.3 6.3 0 010 9"/>'),
    haptics: svg('<rect x="5" y="2" width="6" height="12" rx="1"/><path d="M2 5v6M14 5v6"/>'),
    shell: svg('<rect x="3" y="1.5" width="10" height="13" rx="2"/><rect x="5" y="3.5" width="6" height="4"/><circle cx="8" cy="11" r="1.8"/>'),
    screen: svg('<rect x="1.5" y="2.5" width="13" height="9"/><path d="M5 14.5h6M8 11.5v3"/>'),
    tab: svg('<path d="M9 2.5h4.5V7M13.5 2.5L8 8"/><path d="M11.5 9.5v4h-9v-9h4"/>'),
    trash: svg('<path d="M2.5 4h11M6 4V2.5h4V4M4 4l.8 10h6.4L12 4"/>'),
    garden: svg('<path d="M8 14.5V7"/><path d="M8 9c-3.5 0-5-2-5-5 3 0 5 1.5 5 5zM8 7.5c0-3 1.7-5 5-5 0 3.3-1.7 5-5 5z"/>'),
    list: svg('<path d="M5 4h9M5 8h9M5 12h9M2 4h.5M2 8h.5M2 12h.5"/>'),
    person: svg('<circle cx="8" cy="5.5" r="3"/><path d="M2.5 14.5c.5-3 2.6-4.5 5.5-4.5s5 1.5 5.5 4.5"/>'),
    keys: svg('<rect x="1.5" y="4" width="13" height="8" rx="1"/><path d="M4 7h.5M7 7h.5M10 7h.5M5 9.5h6"/>'),
    play: svg('<path d="M4.5 2.5v11l9-5.5z" fill="currentColor"/>'),
    install: svg('<path d="M8 1.5v8.5M4.5 6.5L8 10l3.5-3.5"/><path d="M2 10.5v3.5h12v-3.5"/>'),
    chat: svg('<path d="M2 3h12v8H7l-3.5 3v-3H2z"/><path d="M5 6.2h6M5 8.4h4"/>'),
    gift: svg('<rect x="2" y="6" width="12" height="3"/><path d="M3 9v5.5h10V9M8 6v8.5M8 6C6.5 3.2 3.6 3 4 4.8S7 6 8 6zm0 0c1.5-2.8 4.4-3 4-1.2S9 6 8 6z"/>'),
    ring: svg('<rect x="5" y="2" width="6" height="12" rx="1"/><path d="M7.5 11.8h1M2 5.5c-.8.8-.8 4.2 0 5M14 5.5c.8.8.8 4.2 0 5"/>'),
    chip: svg('<rect x="4" y="4" width="8" height="8"/><path d="M6 1.5v2.5M10 1.5v2.5M6 12v2.5M10 12v2.5M1.5 6H4M1.5 10H4M12 6h2.5M12 10h2.5"/>'),
};

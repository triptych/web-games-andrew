// Story beats: comms messages from the crew, the company and the Corsairs, raised once each when
// their condition first holds. Pure. Each beat queues { who, text, vo } on C.comms; vo names a
// voice clip in assets/audio (the view plays it if it loaded).

export const PEOPLE = {
    okafor: { name: 'Dr. Okafor', portrait: 'crew_okafor', color: '#7fe0a8' },
    brandt: { name: 'Yuki Brandt', portrait: 'crew_brandt', color: '#7fc8ff' },
    varga: { name: 'Director Varga · HTD', portrait: 'varga', color: '#c9d2e3' },
    sable: { name: 'Mara Sable · Ash Corsairs', portrait: 'sable', color: '#ff8a5c' },
    reyes: { name: 'Tam Reyes', portrait: 'crew_reyes', color: '#ffcc66' },
    nandakumar: { name: 'Dr. Nandakumar', portrait: 'crew_nandakumar', color: '#c49bff' },
    grieve: { name: 'Hollis Grieve', portrait: 'crew_grieve', color: '#ff9f9f' },
    asante: { name: 'Kofi Asante', portrait: 'crew_asante', color: '#9fe7ff' },
};

/** The beats, checked in order after every change of day and every debrief. */
const BEATS = [
    { id: 'open1', when: (C) => C.day >= 1, who: 'brandt',
      text: 'Commander, the Aurelian Grace broke up forty minutes ago. Two thousand souls aboard; most made the lifeboats to the station. Six pods didn\'t. They came down on Kessra. We\'re the only ship in range.' },
    { id: 'open2', when: (C) => C.day >= 1, who: 'varga', vo: 'vo_varga_0',
      text: 'Commander. Halvorsen-Teague expects the TEMPEST prototype recovered. Survivors are a secondary consideration.' },
    { id: 'open3', when: (C) => C.day >= 1, who: 'okafor',
      text: 'Med bay is prepped. Four beds, two quarantine cells. Bring them home, Commander. I\'ll do the rest.' },
    { id: 'firstAboard', when: (C) => aboard(C) > 0, who: 'okafor', vo: 'vo_okafor_0',
      text: 'Welcome aboard the Lantern. You\'re safe now. Breathe.' },
    { id: 'sableHello', when: (C) => C.day >= 2, who: 'sable', vo: 'vo_sable_0',
      text: 'Well, well. The little lantern\'s come down into the dark.' },
    { id: 'symptoms', when: (C) => C.surv.some((s) => s.where !== 'pod' && s.where !== 'dead' && s.stage >= 1), who: 'okafor', vo: 'vo_okafor_2',
      text: 'This fever... it isn\'t anything I\'ve seen. The lesions look like glass. Get the sick ones into quarantine.' },
    { id: 'holdingFull', when: (C) => count(C, 'holding') > 0 && count(C, 'bed') >= C.cap.beds, who: 'okafor', vo: 'vo_okafor_1',
      text: 'Med bay is full, Commander. Every new body in holding is another risk.' },
    { id: 'quarantine', when: (C) => count(C, 'quarantine') > 0, who: 'okafor', vo: 'vo_okafor_3',
      text: 'Quarantine is holding. For now.' },
    { id: 'fuelPriorities', when: (C) => C.day >= 3 && C.leads === 0, who: 'varga', vo: 'vo_varga_1',
      text: 'Your fuel allocation reflects your priorities. Adjust them.' },
    { id: 'wasting', when: (C) => C.stats.rescued >= 6 && C.leads < 2, who: 'varga', vo: 'vo_varga_3',
      text: 'You are wasting company resources on passengers who signed liability waivers.' },
    { id: 'firstLead', when: (C) => C.leads >= 1, who: 'varga', vo: 'vo_varga_2',
      text: 'Excellent work. The board will remember this.' },
    { id: 'sableTruth', when: (C) => C.leads >= 2 || (C.clues >= 4 && C.day >= 5), who: 'sable', vo: 'vo_sable_3',
      text: 'You don\'t know what the company built. I do. And I\'m selling it.' },
    { id: 'pirateClose', when: (C) => C.pirate >= 60 && C.tempest === 'lost', who: 'varga', vo: 'vo_varga_4',
      text: 'If the Corsairs take that weapon, Commander, your career ends with it.' },
    { id: 'identified', when: (C) => C.research.done.includes('identify'), who: 'okafor', vo: 'vo_okafor_4',
      text: 'We have a pathogen profile. I\'m calling it Glassbloom. The spores came down with the TEMPEST canisters; the fungus here is just the carrier.' },
    { id: 'isolated', when: (C) => C.research.done.includes('isolate'), who: 'nandakumar',
      text: 'The antiviral holds them steady. A cure needs a catalyst: an auric crystal from the deep rift, or the thing that made this, TEMPEST\'s own seeding core.' },
    { id: 'cured', when: (C) => C.research.done.includes('cure'), who: 'okafor', vo: 'vo_okafor_5',
      text: 'The cure works. Oh, it works! Start the doses.' },
    { id: 'firstDeath', when: (C) => C.stats.deaths >= 1, who: 'okafor', vo: 'vo_okafor_6',
      text: 'We lost one. I\'m sorry, Commander. I did everything I could.' },
    { id: 'tired', when: (C) => C.crew.some((c) => c.alive && c.fatigue >= 85), who: 'okafor', vo: 'vo_okafor_7',
      text: 'Some of the crew are running on fumes. Get some rest. That\'s a medical order.' },
    { id: 'tempestHeld', when: (C) => C.tempest === 'held', who: 'varga', vo: 'vo_varga_5',
      text: 'Deliver the core. Do not open it.' },
    { id: 'insider', when: (C) => C.surv[10].where !== 'pod' && C.surv[10].where !== 'dead', who: 'grieve',
      text: 'Hale talked. TEMPEST is an atmospheric seeding weapon: it turns a sky into a spore field. The Glassbloom is what it does to people. The company knew.' },
    { id: 'raid', when: (C) => C.flags.raided, who: 'grieve',
      text: 'Corsair boarding party hit the cargo lock overnight. We held them, but they took salvage. More hands in the Armory would help.' },
];

function count(C, where) { return C.surv.filter((s) => s.where === where).length; }
function aboard(C) { return C.surv.filter((s) => s.where !== 'pod' && s.where !== 'dead').length; }

/** Queue every beat whose condition now holds and hasn't fired yet. */
export function checkStory(C) {
    for (const b of BEATS) {
        if (C.seen[b.id] || !b.when(C)) continue;
        C.seen[b.id] = C.day;
        say(C, b.who, b.text, b.vo);
    }
}

export function say(C, who, text, vo = null) {
    C.comms.push({ who, text, vo });
    C.log.push({ day: C.day, who, text });
    if (C.log.length > 120) C.log.shift();
}

// The car radio's dial. 104.1 is the Lighthouse, Ivy's dispatch frequency and the road's own music; the rest are
// whatever is still broadcasting out there. Recordings are ElevenLabs (audio/radio/, audio/music/; see
// dev/audio/README.md). Not part of the sim: the station you listen to changes nothing on the road.
//
// kind: 'ivy' (Ivy and the score), 'talk' (clips in turn, with gaps), 'music' (a looped track, sometimes with ads).

export const STATIONS = [
    { id: 'lighthouse', freq: '104.1', name: 'LIGHTHOUSE', tag: 'Ivy · dispatch', kind: 'ivy' },
    {
        id: 'choir', freq: '107.7', name: 'CHOIR FM', tag: 'your friend CANTOR', kind: 'music', track: 'choir', who: 'CANTOR',
        ads: ['choir_1', 'choir_2', 'choir_3', 'choir_4'], adGap: [22, 40], cantor: true,
    },
    { id: 'numbers', freq: '??.?', name: 'UNKNOWN', tag: 'a voice reading numbers', kind: 'talk', who: '??.?', clips: ['num_1', 'num_2', 'num_3', 'num_4'], gap: [5, 9], chime: true },
    { id: 'kdrp', freq: '88.3', name: 'KDRP', tag: 'Dead Air News', kind: 'talk', who: 'KDRP · Dead Air News', clips: ['news_1', 'news_2', 'news_3', 'news_4', 'news_5', 'news_6', 'news_7', 'news_8', 'news_9'], gap: [2, 4], sting: true },
    { id: 'wplk', freq: '91.7', name: 'WPLK', tag: 'The Empty Ballroom', kind: 'music', track: 'polka' },
    { id: 'kmth', freq: '95.5', name: 'KMTH', tag: 'The Moth Hour', kind: 'music', track: 'moth' },
    { id: 'owl', freq: '99.9', name: 'NIGHT OWL', tag: 'Notices', kind: 'talk', who: 'Night Owl Notices · 99.9', clips: ['owl_1', 'owl_2', 'owl_3', 'owl_4', 'owl_5', 'owl_6', 'owl_7'], gap: [3, 5] },
];

/** What each clip says, for the subtitles. */
export const CLIPS = {
    news_1: 'This is KDRP, Dead Air News, still broadcasting from a basement nobody has checked on. Our top story: the moon was seen again last night, slightly to the left of where we left it. Officials ask that you do not point.',
    news_2: 'In local news, the mayor of Saint Ober has been confirmed as a coat rack. Residents say the transition has been smooth. Approval ratings are up.',
    news_3: 'Traffic now. The eastern highway is closed due to a small, polite crowd of the dead waiting at a crosswalk for a light that will never change. Please be patient with them. They have been patient with us.',
    news_4: 'Science corner. Researchers at the old university report that the rain now tastes faintly of pennies and nostalgia. They advise you to keep your mouth closed, and your memories to yourself.',
    news_5: 'A correction. Last week we reported that the forests were whispering. The forests would like it known that they were humming, and that the song is not about you.',
    news_6: 'Sports. The final score from the abandoned stadium: Crows, four hundred. Everyone else, nil. The crows have asked for a rematch, with nobody in particular.',
    news_7: 'Business news. A vending machine on Route Nine has begun accepting regrets as payment. Analysts say it is the most stable currency we have left.',
    news_8: 'The weather. Tonight, scattered lightning, a light drizzle of ash, and a high chance of hearing your name called from the treeline. Do not answer. That has been the weather.',
    news_9: 'And finally, a heartwarming story. A courier was spotted driving through the dead country with medicine in the back and the headlights on. Nobody knows why. We will keep you posted. This has been KDRP. Goodnight, and lock something.',
    owl_1: "Good evening, dears. This is Night Owl Notices, on ninety-nine point nine. I read whatever you leave in the box. Let's begin.",
    owl_2: 'Lost: one shadow, medium height, answers to Gerald. Last seen walking away from its owner near the old cinema. If found, please do not feed it after dark.',
    owl_3: "Found: a wedding ring, at the bottom of the reservoir. Still warm. If it's yours, you already know.",
    owl_4: "Lost: the sound of my husband's laugh. I kept it in a jar. The jar is fine. The laugh is gone. Reward offered.",
    owl_5: 'Found: a door, standing on its own, in the middle of a wheat field. It is locked. Someone is knocking from the other side. Please come and collect it.',
    owl_6: "Lost: Tuesday. Has anyone seen Tuesday? We went from Monday straight to the feeling of Thursday, and I'm worried about it.",
    owl_7: "That's all the notices tonight. Keep your porch light on for the moths, and your heart on for everyone else. Night night, dears.",
    num_1: 'Seven. Seven. Four. One. Nine. … Seven. Seven. Four. One. Nine.',
    num_2: 'Two. Zero. Zero. Six. Courier. … Two. Zero. Zero. Six. Courier.',
    num_3: 'Eight. Three. Three. Lighthouse. Eight. Three. Three. … End of message.',
    num_4: 'Nine. One. One. Four. … Do not stop the car. … Nine. One. One. Four.',
    choir_1: 'Choir FM. The only station that listens back.',
    choir_2: 'Tired? Hungry? Afraid? Stop the car. Rest. The quiet will take care of everything else. A message from your friend, CANTOR.',
    choir_3: 'Have you considered simply… staying where you are? Ninety-nine percent of the dead recommend it.',
    choir_4: 'And now, back to soothing music. Selected for you, by you, before you were you.',
};

export const STATION_TRACKS = ['polka', 'moth', 'choir'];

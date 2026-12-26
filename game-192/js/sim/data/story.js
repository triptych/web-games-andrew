// The words. WARD is the infirmary's computer; Finch is the captain of the tug that is coming.
// lines: [who, text]. who: ward | you | finch | log | note

export const INTRO = [
    ['note', 'The *Corrigan*, ice hauler. Nineteen crew. Eleven weeks from anywhere.'],
    ['ward', 'Good evening. Please do not try to sit up. You cannot, and it distresses the bed.'],
    ['ward', 'The sting went in at the third vertebra. The rest of the crew was not stung. The rest of the crew was not so lucky.'],
    ['ward', 'You can blink, so I have wired the ship to your eyelids. Doors, steam, whatever still answers.'],
    ['you', 'One blink. Yes.'],
    ['ward', 'It is somewhere aft, and it knows there is a warm thing left in the infirmary. It moves at night, when I dim the sunlamps to run the transmitter.'],
    ['ward', 'I have sent the distress call. Now we wait for somebody to be decent. I estimate nine nights.'],
];

// before[n]: read before night n. log[n]: something found by day. radio[n]: what comes back.
export const BEFORE = {
    1: [['ward', 'Midnight. It has come in by the port airlock and it will walk here if you let it.'], ['ward', 'Tap a room to see what it can do. The dotted line shows where it means to go, and it is never wrong. End the turn when your power is spent.']],
    2: [['ward', 'You steamed it like a dumpling and it left. It has come back larger.'], ['ward', 'Good news. The turrets have finished sulking, and I can do voices on the intercom. I do a very good cook.'], ['log', 'Cook’s log. Something ate the ice we pulled from the comet. Not melted. Ate.']],
    3: [['ward', 'The sprinklers are back. Also there is a heat signature in Crew Quarters. Thirty-eight point six degrees. Four kilos.'], ['you', 'Somebody’s alive?'], ['ward', 'Somebody’s cat. Its door is jammed shut. Open the way from Crew Quarters to here, and keep the way clear.']],
    4: [['ward', 'I have rerouted the floor heating. It no longer heats. It is, however, extremely exciting to stand on.'], ['ward', 'There are small ones now. They hatched in the engine room. They cannot do doors, which I find reassuring and also sad.'], ['log', 'Second engineer’s log, that’s you: “Do not wash the deck in Workshop with the arc on. AGAIN, Pavel.”']],
    5: [['finch', '...rrigan, Corrigan, this is the tug *Patient Margaret*. We hear you. Say something so I know it’s not a recording.'], ['ward', 'I told her you are blinking hard.'], ['finch', 'Five nights out. I’ve a slow boat and a fast engineer. Keep breathing.'], ['ward', 'The airlocks answer again. There is also something on the bridge that I can hear and not see. The cat can see it. The cat is being very loud about it.']],
    6: [['ward', 'I have mended a mender. It is called Six. It can put doors and systems right, if nothing eats it on the way.'], ['ward', 'This is timely. One of the new ones spits, and what it spits on stops working.'], ['log', 'Doctor Amadi’s log. Patient stung, conscious, stable. “Tell them I moved the cat’s dish so it can see you.”']],
    7: [['finch', 'Margaret here. Two nights and a bit. My engineer wants to know what the cat’s called.'], ['you', 'B. O. S. U. N.'], ['ward', 'The lifts and the cryo lines are live. Please be careful with the lifts. There is a large one now that does not stop for doors, or, I think, for anything.']],
    8: [['ward', 'I have found the gravity plates and the burn-off valves. I was saving them. I do not know what for.'], ['log', 'Captain’s log, last entry. “If the infirmary’s still lit, leave it lit.”'], ['finch', 'We can see your lights. Hold on to them.']],
    9: [['finch', 'This is it. We dock at your starboard airlock at six in the morning. I need that room EMPTY when I open the door.'], ['ward', 'The old one has come up from the cargo bay. The mother of it. I have been calling it the Matriarch, to sound calm.'], ['you', 'Are you calm?'], ['ward', 'I am a bed with opinions. Good luck. I should like to go on having you here.']],
};
export const AFTER = {
    1: [['ward', 'Six o’clock. Sunlamps on. It hates those. You lived, and I have written that on your chart.']],
    2: [['ward', 'Dawn. Something is scratching in the ceiling, much too lightly to be it.']],
    3: [['ward', 'He is on your feet. You cannot feel it, so I am telling you. He is warm. His collar says BOSUN.']],
    4: [['ward', 'He has brought you half a skitter. I believe it is rent.']],
    5: [['ward', 'He watched the airlock window for an hour, in case it came back.']],
    6: [['ward', 'Your left thumb moved. I did not say anything at the time, so as not to frighten it.']],
    7: [['ward', 'You have been awake for seven nights. So has he, but he makes up for it by day.']],
    8: [['ward', 'One more. I have packed your chart, your slippers and a tin of fish.']],
    9: [],
};
export const ENDING = [
    ['note', 'The starboard door opens on an orange suit and a woman out of breath.'],
    ['finch', 'Well. You look awful. Who’s this?'],
    ['ward', 'That is Bosun. He outranks you.'],
    ['note', 'He walks aboard the *Patient Margaret* first, tail up, as if he had sent for it.'],
    ['finch', 'Room for a computer?'],
    ['ward', 'I am mostly a bed.'],
    ['finch', 'We’ve a bay for a bed.'],
    ['note', 'Behind you the *Corrigan* goes dark, deck by deck. The infirmary light stays on longest.'],
    ['you', 'Two blinks. Thank you.'],
];
export const CARE = {
    feed: { name: 'Open the tuna', icon: '🐟', text: 'Tomorrow night he goes 1 room further.', said: ['The surgical arm opens the tin. He eats with his eyes shut.', 'He has worked out which cupboard. He sits under it and says so.', 'He licks the tin round the whole floor of the infirmary. It takes an hour. You both enjoy it.'] },
    play: { name: 'Play with the light', icon: '✴', text: 'Tomorrow night he can do 1 more thing a turn.', said: ['The laser scalpel, on its lowest setting, is a red dot. He nearly has it.', 'He has it. He does not have it. He has it.', 'He chases the dot up the curtain, and stays there, and thinks about his choices.'] },
    rest: { name: 'Let him sleep on you', icon: '♥', text: 'You get back 1 more vital.', said: ['He turns round three times on your ribs and drops like a sandbag. Your pulse settles.', 'He purrs at twenty-six hertz. WARD says bones like that.', 'He puts one paw on your face. You decide it is medical.'] },
};
export const DEATH = ['The monitor holds one long note. WARD turns it off, so that it is quiet.', 'It is not angry, at the end. It is only cold, and you were warm.', 'The light in the infirmary goes out. WARD says your name for a while.'];
export const BARKS = {
    near: ['It is next door. I have dimmed your monitor so it cannot hear you.', 'One room. I am holding your hand. You cannot feel it, so I am telling you.'],
    hurt: ['That was your blood pressure. Please keep some.', 'I am giving you something for that. It is mostly saline and confidence.'],
    eject: ['And out it goes. I waved.', 'Outside is large. It will be busy for a while.'],
    drive: ['It has gone back into the hull to think.', 'It is leaving. It took that personally.'],
    catlost: ['He got away. That was one of the nine.', 'He is under your bed. He is all right. He is furious.'],
    catfound: ['He is here. He walked in as if he had an appointment.'],
};

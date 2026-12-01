// The story of Hotslice Highway. Text only: the UI shows it on cards, the avatar file reuses the voice.

export const CAST = {
    dash: { name: 'Dash Okoro', role: 'Courier, Cosmic Crust Pizza', color: '#ffcc4d' },
    pop: { name: 'Pops Pepperoni', role: 'Owner, Cosmic Crust', color: '#ff6b6b' },
    don: { name: 'Don Anchovy', role: 'The Anchovy Syndicate', color: '#6fe0d0' },
};

export const INTRO = [
    { who: 'pop', text: 'Neon Bay, 1991. Every pizza is hot, every light is neon, and the Anchovy Syndicate wants to put fish on all of it.' },
    { who: 'pop', text: 'Dash! The Don has bought every oven on the strip but ours. If we miss tonight\'s orders, Cosmic Crust goes cold for good.' },
    { who: 'dash', text: 'Rocket board is fuelled. Cap is on backwards. Nobody delivers hotter than me. Let\'s ride!' },
];

// Shown before each district.
export const DISTRICT_INTRO = [
    { who: 'pop', text: 'Sunset Strip first. Orders are lit up gold: tap THROW when a doorstep glows close, ollie the cones, and watch for Big Bruno\'s van.' },
    { who: 'pop', text: 'The Boardwalk. Oil slicks and tourists. Keep the streak alive: four in a row sets the rocket board on fire!' },
    { who: 'pop', text: 'Suburbia Loop. Tight streets, mean hatchbacks. Mama Marinara runs the neighbourhood watch... and the anchovies.' },
    { who: 'pop', text: 'Chrome Downtown, kid. Trucks, taxis and the Sardine King himself. Dodge now, deliver later.' },
    { who: 'pop', text: 'Anchovy Tower. The Don is up there, and so is our last order. Deliver it hot. Deliver it all.' },
];

// The boss's line when they roll in.
export const BOSS_TAUNT = [
    '"A courier on a skateboard? Anchovies, ATTACK!"',
    '"This pier is my pier. Squid-fry him!"',
    '"Nobody delivers on MY street, sweetie!"',
    '"Cold pizza is a human right. Crush him!"',
    '"You brought PIZZA to a FISH fight? Bring me the boy!"',
];

// The line shown on the result card after each boss.
export const CLEAR_LINE = [
    { who: 'dash', text: 'Big Bruno\'s van is a pile of tin and tomato. One district down.' },
    { who: 'pop', text: 'Kev is swimming home. The Boardwalk is ours. Keep rolling!' },
    { who: 'dash', text: 'Mama Marinara says I may keep the garden gnome. I earned it.' },
    { who: 'pop', text: 'The Sardine King has left the building. Only the Tower is left, Dash.' },
    { who: 'don', text: '...Impossible. Nobody delivers in under thirty minutes! ...Is that a pepperoni?' },
];

export const ENDING = [
    { who: 'don', text: 'My fleet... my fish... my last scrap of dignity. Fine. FINE. One slice. Just to see what the fuss is about.' },
    { who: 'dash', text: 'Extra cheese. No anchovies. Thirty minutes or it\'s free. And it was free.' },
    { who: 'pop', text: 'Neon Bay is hot again. Dash, you are officially the hottest slice on the highway. Take tomorrow off. (Kidding. Orders are up.)' },
];

export const STAR_NAMES = ['COLD SLICE', 'LUKEWARM', 'HOT', 'SCORCHING'];

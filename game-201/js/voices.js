// Written by dev/audio/make.py. LOOPS: seconds of each track that repeat (0 = plays once), after PAD seconds of lead-in.
// VOICES: five lines a girl, [start, length]: her skill, two more for an Encore, being hurt, joining.
export const PAD = 0.25;
export const LOOPS = {"title": 28.7831, "day": 35.5711, "battle": 47.3414, "boss": 47.973, "carnival": 57.1229, "gala": 0, "battle2": 38.3832, "boss2": 32.1753};
export const VOICES = {
    bella: [[0.0, 1.563], [1.713, 1.231], [3.094, 2.173], [5.417, 1.499], [7.066, 1.431]],
    choco: [[0.0, 1.333], [1.483, 2.79], [4.422, 2.233], [6.805, 1.9], [8.855, 1.109]],
    luna: [[0.0, 1.34], [1.49, 1.36], [3.0, 1.452], [4.602, 2.173], [6.924, 1.123]],
    mimi: [[0.0, 1.122], [1.272, 1.392], [2.813, 2.521], [5.485, 2.255], [7.89, 1.679]],
    pip: [[0.0, 2.512], [2.662, 1.715], [4.527, 1.738], [6.414, 2.462], [9.026, 1.95]],
    roxy: [[0.0, 1.429], [1.579, 0.869], [2.598, 2.315], [5.063, 2.23], [7.442, 1.44]],
    sylvie: [[0.0, 1.446], [1.596, 0.827], [2.573, 1.221], [3.945, 1.414], [5.508, 2.354]],
};

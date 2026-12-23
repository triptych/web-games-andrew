/** Prints Hearthmere's map as JSON for field.py: { rows, plots, roofs }. */
import { HEARTHMERE, PLOTS, ROOFS, DECOR } from '../../js/sim/data/regions.js';

console.log(JSON.stringify({ rows: HEARTHMERE, plots: PLOTS, roofs: ROOFS, decor: DECOR }));

/**
 * collections.js — bringing things home. Step into the library with books, or the museum with
 * artifacts, and they take their places on the shelves and plinths, for good.
 */
import { events } from '../events.js';
import { state } from '../state.js';
import { inventory } from './inventory.js';
import { playDeposit } from '../sounds.js';
import { ART_KINDS } from '../world/protos.js';
import { SHELF_X, PEDESTALS } from '../world/structures.js';

export class CollectionSites {
    constructor(world) { this.world = world; this.shelvedBooks = []; this.displayedArtifacts = []; this.inside = null; }

    update(eye) {
        const b = this.world.buildingContaining(eye), now = b ? b.type : null;
        if (now && now !== this.inside) this._deposit(now);
        this.inside = now;
    }

    // Slot N is always the same place, so a save only needs the order things were found in.
    _bookSlot(n, id) {
        const s = this.world.sites.library, [x, z] = s.at(SHELF_X[(n * 2) % 5] - 0.45 + (n * 0.37) % 0.9, -3.84), i = +id.split('_')[1] || 0;
        return ['shelved' + (i % 5), x, s.y + 1.385, z, s.rot + 0.02 * (n % 3 - 1), 1.2];
    }
    _artSlot(n, id) {
        const s = this.world.sites.museum, [lx, lz] = PEDESTALS[n % PEDESTALS.length], [x, z] = s.at(lx, lz);
        return ['show_' + ART_KINDS[(+id.split('_')[1] || 0) % ART_KINDS.length], x, s.y + 1.1, z, s.rot + 0.3, 1.35];
    }

    _deposit(type) {
        const kind = type === 'library' ? 'book' : 'artifact', items = inventory.takeAll(kind);
        if (!items.length) return;
        for (const it of items) kind === 'book' ? this.shelvedBooks.push(this._bookSlot(this.shelvedBooks.length, it.id)) : this.displayedArtifacts.push(this._artSlot(this.displayedArtifacts.length, it.id));
        kind === 'book' ? state.depositBooks() : state.depositArtifacts();
        playDeposit();
        events.emit('itemsDeposited', { kind, items });
    }

    rebuildDisplays(books, artifacts, eye) {
        const ids = (kind) => inventory.log.filter((e) => e.kind === kind).map((e) => e.id);
        const b = ids('book'), a = ids('artifact');
        this.shelvedBooks = Array.from({ length: books }, (_, i) => this._bookSlot(i, b[i] || `book_${i}`));
        this.displayedArtifacts = Array.from({ length: artifacts }, (_, i) => this._artSlot(i, a[i] || `artifact_${i}`));
        // Loading while standing in the library must not empty the pack.
        this.inside = eye ? this.world.buildingContaining(eye)?.type ?? null : null;
    }

    emit(out, p) {
        const { library: l, museum: m } = this.world.sites;
        if (Math.hypot(l.x - p[0], l.z - p[2]) < 70) for (const b of this.shelvedBooks) out.push(...b);
        if (Math.hypot(m.x - p[0], m.z - p[2]) < 70) for (const a of this.displayedArtifacts) out.push(...a);
    }
}

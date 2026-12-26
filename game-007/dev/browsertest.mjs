import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(new URL('../../dev/README.md', import.meta.url));
const { chromium } = require('playwright');
const url = new URL('/game-007/', process.argv[2] ?? 'http://127.0.0.1:8000').href;
const browser = await chromium.launch();

try {
    for (const mobile of [false, true]) {
        const page = await browser.newPage({
            viewport: mobile ? { width: 375, height: 740 } : { width: 1280, height: 800 },
            isMobile: mobile,
            hasTouch: mobile
        });
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        page.on('console', message => {
            if (message.type() === 'error') errors.push(message.text());
        });

        const button = name => page.getByRole('button', { name, exact: true });
        const input = page.getByRole('textbox', { name: 'Command' });
        const transcript = page.getByRole('region', { name: 'Adventure transcript' });
        const live = page.getByRole('log', { name: 'New adventure messages' });
        const activate = locator => mobile ? locator.tap() : locator.click();
        const output = async command => {
            const text = await transcript.innerText();
            const marker = `> ${command}`;
            assert.ok(text.includes(marker), `Command was not echoed: ${command}`);
            return text.slice(text.lastIndexOf(marker) + marker.length).replace(/\s+/g, ' ').trim();
        };
        const send = async (command, expected, { skip = true } = {}) => {
            await input.fill(command);
            if (mobile) await activate(button('Send'));
            else await input.press('Enter');
            if (skip && await page.locator('.typing-cursor').count()) {
                if (mobile) await activate(button('Skip text'));
                else await transcript.press('Space');
            }
            if (expected) assert.match(await output(command), expected, command);
        };
        const room = async name => assert.equal(await page.locator('#room-name').innerText(), name);
        const begin = async () => {
            assert.equal(await input.evaluate(el => Boolean(el.closest('[inert]'))), true);
            if (mobile) await activate(button('Begin adventure'));
            else await button('Begin adventure').press('Enter');
            assert.equal(await input.evaluate(el => document.activeElement === el), true);
            await room('Damp Chamber');
        };

        await page.goto(url);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        if (!mobile) {
            await page.keyboard.press('Tab');
            await page.keyboard.press('Tab');
            assert.equal(await button('Begin adventure').evaluate(el => document.activeElement === el), true);
        }
        await begin();
        if (mobile) {
            for (const name of ['Send', 'Hint', 'Skip text']) {
                const rect = await button(name).boundingBox();
                assert.ok(rect.x >= 0 && rect.x + rect.width <= 375 && rect.y + rect.height <= 740 && rect.height >= 44);
            }
        }

        await send('help', /EPILOGUE.*read the ending/i);
        await activate(button('Hint'));
        assert.match(await output('hint'), /Hint 1\/3.*heart of the temple/);
        assert.doesNotMatch(await output('hint'), /iron key/i);
        await send('hint', /Hint 2\/3.*dark alcove/);
        await send('hint', /Hint 3\/3.*USE IRON KEY/);
        await send('epilogue', /Restore the Crystal of Light/);

        await send('take torch', /You take the Old Torch/);
        await send('go e');
        await room('Storage Room');
        await send('n', /pitch black/);
        await send('equip torch', /You equip the Old Torch/);
        await send('take sword');
        await send('use sword on crate', /pry open the wooden crate/);
        await send('e');
        await send('take grappling hook');
        await send('w');
        await send('n');
        await send('take iron key');
        await send('e');
        await send('take bronze key');
        await send('w');
        await send('s');
        await send('w');
        await send('s');
        await send('take rope');
        await send('combine rope with grappling hook', /Rope with Grappling Hook/);
        await send('n');
        await send('n');
        await send('w');
        await room('Temple Entrance');
        await send('n', /locked/);
        await send('use iron key', /door swings open/);
        await send('take tablet');
        await send('n');
        await room('Inner Sanctum');
        await send('press sun', /needs the main crystal and all three shards/);
        await send('look at the pedestal', /0\/3 shard sockets filled/);
        await send('take crystal of light');
        await send('d');
        await send('talk to atem-ra', /Atem-Ra/);
        await send('ask atem-ra about order', /Sun.*Moon.*Star.*Comet/);
        await send('give tablet to atem-ra', /You receive the Moonfire Charm/);
        await send('take moon stone');
        await send('up');
        await send('use moon stone on pedestal', /Return the Crystal of Light/);
        await send('use the crystal of light on the stone pedestal', /back in its cradle/);
        await send('use moon stone on pedestal', /1\/3 shards fitted/);
        await send('save 2', /Saved to Slot 2/);
        await page.reload();
        await begin();
        await send('load 2', /Loaded Slot 2/);
        await room('Inner Sanctum');
        await send('x pedestal', /1\/3 shard sockets filled/);
        await send('use moon stone on pedestal', /You don't have any moon stone/);

        await send('e');
        await send('examine altar', /Sun, Moon, Star, Comet/);
        await send('take fire shard');
        await send('use fire shard on pedestal', /belongs on the pedestal in the Inner Sanctum/);
        await send('w');
        await send('w', /locked/);
        await send('use bronze key');
        await send('w');
        await room('Temple Library');
        await send('save 1', /Saved to Slot 1/);
        // Version-1 saves from before v1.6.0 had the same fields except for the ritual state.
        await page.evaluate(() => {
            const key = 'forgotten-temple-save-1';
            const save = JSON.parse(localStorage.getItem(key));
            save.inventory.items.push(...save.temple.shards);
            delete save.temple;
            localStorage.setItem(key, JSON.stringify(save));
        });
        await send('examine bookshelf', /hidden passage to the west/);
        await send('look', /Exits: east, north, west/);
        await send('load 1', /Exits: east, north$/);
        await send('e');
        await send('x pedestal', /0\/3 shard sockets filled/);
        await send('use moon stone on pedestal', /1\/3 shards fitted/);
        await send('w');
        await send('examine scroll', /in the depths below.*in the heights above/);
        await send('n', /high window is far out of reach/);
        await send('use rope with grappling hook', /hook catches firmly/);
        await send('n');
        await room('Upper Balcony');
        await send('take crystal shard');
        await send('d');
        await send('e');
        await send('use fire shard on crystal of light', /2\/3 shards fitted/);
        await send('use crystal shard on pedestal', /All three shards glow/);
        await send('hint', /Hint 1\/3.*celestial order/);
        assert.doesNotMatch(await output('hint'), /Sun.*Moon.*Star.*Comet/);
        await send('hint', /Hint 2\/3.*ritual altar/);
        await send('press sun', /Sun lights up \(1\/4\)/);
        await send('press star', /sequence resets, but the shards stay in place/);
        await send('x pedestal', /3\/3 shard sockets filled/);
        assert.doesNotMatch(await output('x pedestal'), /Lit:/);
        await send('press the sun symbol', /Sun lights up \(1\/4\)/);
        await send('press moon', /Moon lights up \(2\/4\)/);
        await send('save 3', /Saved to Slot 3/);
        await page.reload();
        await begin();
        await send('saves', /Slot 1: Temple Library.*Slot 2: Inner Sanctum.*Slot 3: Inner Sanctum/);
        await send('load 3', /Loaded Slot 3/);
        await send('x pedestal', /3\/3 shard sockets filled.*Sun, Moon \(2\/4\)/);
        await send('hint', /Hint 3\/3.*Sun, Moon, Star, Comet/);
        await send('press star', /Star lights up \(3\/4\)/);
        await send('press comet', /Crystal of Light is whole again.*came up the old road.*THE END/);
        assert.match(await live.innerText(), /Crystal of Light is whole again/);
        await send('press comet', /already whole/);
        await send('take crystal of light', /belongs on its pedestal/);
        await send('save 3');
        await page.reload();
        await begin();
        await send('load 3', /restored Crystal of Light casts a warm glow/);
        await send('epilogue', /lamp in a window.*THE END/);
        await send('drop torch');
        await send('drop moonfire charm');
        await send('d');
        await room('Temple Crypt');
        await send('u');
        await send('s');
        await room('Temple Entrance');
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await send('look', /grand entrance/, { skip: false });
        assert.equal(await page.locator('.typing-cursor').count(), 0);
        assert.deepEqual(errors, []);
        await page.close();
        console.log(`${mobile ? 'Touch phone' : 'Desktop'}: full temple walkthrough passed`);
    }
} finally {
    await browser.close();
}

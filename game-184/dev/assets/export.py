"""Turn the raw ElevenLabs generations into the files game-184 loads.

    python3 -I game-184/dev/assets/export.py RAW_DIR

RAW_DIR holds monster-<id>.png, monster-<id>-evo.png, rune-<type>.png, arena.png (images) and
sfx-<name>-<take>.mp3, music-<name>.mp3 (audio), named as in README.md. Writes art/ and audio/
next to this game's index.html. Needs Pillow (with WebP) and ffmpeg.
"""
import pathlib
import subprocess
import sys

from PIL import Image

GAME = pathlib.Path(__file__).resolve().parents[2]
RAW = pathlib.Path(sys.argv[1])
MONSTERS = ['ignis', 'tidecaller', 'briarstag', 'voltling', 'umbra', 'solareon']
RUNES = ['fire', 'water', 'nature', 'arcane', 'gold', 'skull']
# Which take of each effect was kept (ElevenLabs gives four).
SFX = {name: 0 for name in [
    'select', 'swap', 'match', 'hit', 'hurt', 'skill', 'victory', 'tame_throw', 'tame_ok',
    'tame_fail', 'boss', 'levelup', 'evolve', 'coin', 'shuffle', 'heal', 'secondwind']}
MUSIC = ['battle', 'boss']


def square_crop(im, margin):
    """Crop to the opaque pixels, then pad back to a square with a margin, keeping the feet at the bottom."""
    alpha = im.getchannel('A').point(lambda a: 255 if a > 24 else 0)
    box = alpha.getbbox()
    im = im.crop(box)
    side = int(max(im.size) * (1 + margin * 2))
    out = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    x = (side - im.width) // 2
    y = side - im.height - int(side * margin * 0.6)
    out.alpha_composite(im, (x, y))
    return out


def clean_alpha(im):
    """Drop the faint haze the model leaves in 'transparent' areas so nothing glows on the dark arena."""
    r, g, b, a = im.split()
    a = a.point(lambda v: 0 if v < 10 else v)
    return Image.merge('RGBA', (r, g, b, a))


def save_webp(im, path, size, quality=86):
    path.parent.mkdir(parents=True, exist_ok=True)
    im = im.resize((size, size) if isinstance(size, int) else size, Image.LANCZOS)
    im.save(path, 'WEBP', quality=quality, method=6)
    print(f'{path.relative_to(GAME)}  {path.stat().st_size // 1024} KB')


def images():
    for mid in MONSTERS:
        for suffix in ['', '-evo']:
            src = RAW / f'monster-{mid}{suffix}.png'
            if src.exists():
                im = square_crop(clean_alpha(Image.open(src).convert('RGBA')), 0.04)
                save_webp(im, GAME / 'art' / 'monsters' / f'{mid}{suffix}.webp', 320)
    for rune in RUNES:
        im = square_crop(clean_alpha(Image.open(RAW / f'rune-{rune}.png').convert('RGBA')), 0.03)
        save_webp(im, GAME / 'art' / 'runes' / f'{rune}.webp', 144, quality=90)
    arena = Image.open(RAW / 'arena.png').convert('RGB')
    save_webp(arena, GAME / 'art' / 'arena.webp', (1600, 686), quality=80)


def ffmpeg(*args):
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *args], check=True)


def audio():
    out = GAME / 'audio'
    (out / 'sfx').mkdir(parents=True, exist_ok=True)
    (out / 'music').mkdir(parents=True, exist_ok=True)
    for name, take in SFX.items():
        dst = out / 'sfx' / f'{name}.mp3'
        # Trim the leading silence (so the sound lands on the action), even out loudness, soften the
        # last 0.15 s so a cut-off tail doesn't click, mono 96 kbps.
        ffmpeg('-i', str(RAW / f'sfx-{name}-{take}.mp3'), '-af',
               'silenceremove=start_periods=1:start_threshold=-48dB,'
               'loudnorm=I=-16:TP=-1.5:LRA=11,areverse,afade=t=in:d=0.15,areverse',
               '-ac', '1', '-ar', '44100', '-b:a', '96k', str(dst))
        print(f'{dst.relative_to(GAME)}  {dst.stat().st_size // 1024} KB')
    for name in MUSIC:
        src = RAW / f'music-{name}.mp3'
        dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0',
                                    str(src)], capture_output=True, text=True, check=True).stdout)
        dst = out / 'music' / f'{name}.mp3'
        # A short fade in and a 2 s fade out make the loop seam soft; music sits a little under the effects.
        ffmpeg('-i', str(src), '-af', f'loudnorm=I=-20:TP=-2:LRA=11,afade=t=in:d=0.4,afade=t=out:st={dur - 2:.2f}:d=2',
               '-ar', '44100', '-b:a', '96k', str(dst))
        print(f'{dst.relative_to(GAME)}  {dst.stat().st_size // 1024} KB')


if __name__ == '__main__':
    images()
    audio()

# The patrons

Twelve pictures painted with fal on 2026-12-31, `fal-ai/nano-banana-2`, 21:9 at 1K, one take each. One picture per patron holds all three moods (cross, calm, warm) side by side, which keeps the face and clothes the same in each and costs a third of painting them separately.

```bash
sh game-200/dev/art/get.sh
```

```bash
python3 game-200/dev/art/export.py
```

`export.py` finds the three panels by their white gutters (the prompt asks for none; the model adds them anyway), trims and crops them, and writes the strips into `index.html` as data URIs, so the game stays one file. It also leaves `raw/contact.jpg` to look at. `raw/` is not in git.

## Prompt

> A character expression sheet for a cosy Victorian mystery game: exactly three equal panels side by side, edge to edge, with no gaps, borders or frames between them. Every panel shows the SAME person in the same clothes, same pose, same size, head and shoulders, centred in the panel, facing the viewer, with the top of the head and any hat fully inside the picture. Hand-painted storybook illustration, gouache with confident dark ink outlines, warm candlelight from the lower left, cool blue shadow on the right side of the face. The same background in all three: a dark rainy window at night, simple and blurred. LEFT panel: guarded and displeased, brows drawn down, mouth tight. MIDDLE panel: calm and waiting, neutral. RIGHT panel: warm and grateful, a gentle smile, eyes crinkled. No text, no letters, no numbers. The person: {person}.

| File | Person |
|---|---|
| lamp | Mrs Odette Marlow, a lamplighter's widow of about seventy in 1889, soft lined face, silver hair in a bun under a dark plum bonnet with a cream lace edge, a mauve knitted shawl over a dark dress |
| apiary | Dr Percival Thorne, an absent-minded botanist of about forty, tan skin, curly brown hair wet from the rain, a full brown beard, round gold spectacles, a moss-green tweed coat with a small violet in the buttonhole |
| pendant | Mr Fergus Quill, a cheerful shady pedlar of about forty-five, ruddy face, ginger hair and a big ginger moustache, a battered brown bowler hat, a mustard checked coat, a red cravat with a cheap bright pin |
| mooncat | Miss Nell Harrow, a seamstress of about thirty, pale, long dark brown hair worn loose, a plain slate-blue dress with a white collar, tired kind eyes, damp from the rain |
| theodolite | Captain Josiah Bram, a retired army surveyor of about sixty-five, weathered brown skin, white hair and thick white side whiskers with a clean-shaven chin, a navy peaked cap with a brass badge, a navy coat with one small medal |
| astrolabe | Professor Lucian Ambrose, a vain, anxious antiquarian of about fifty-five, thin face, slick black hair, a pointed black goatee, small gold spectacles, a tall black top hat with a wine-red band shown whole with space above it, a wine-red coat and a cream silk cravat |
| locket | Miss Adeline Frost, a composed piano teacher of about thirty-five, a Black woman with dark brown skin, black hair in a neat high bun, a high-necked charcoal dress with a pale cameo brooch at the throat |
| musicbox | Madame Zelie Corvane, a theatrical spiritualist medium of about fifty, light brown skin, long black hair, a purple silk turban with a gold brooch and a white feather, a deep violet dress, strings of gold and turquoise beads |
| reliquary | a nervous young man of about thirty disguised as a monk, short brown hair, stubble on his jaw, a brown monk's cowl with the hood up and a rope cord, looking slightly shifty |
| talisman | Tamsin Vale, a sturdy ferrywoman of about twenty-eight, tanned freckled skin, long copper hair, an olive oilskin sou'wester hat, an olive oilskin coat and a thick rust-red scarf |
| watch | a tired, watchful gentleman of about fifty-five, grey hair, a thick neat grey moustache, dark circles under his eyes, a charcoal bowler hat, a charcoal overcoat, white collar and dark tie |
| vesper | Mr Silas Heron, a frail, gentle old craftsman of about seventy-five, balding with wisps of white hair, a short white beard, faraway pale eyes, a black coat and a dark red woollen scarf |

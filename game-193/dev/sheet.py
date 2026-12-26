import sys; from PIL import Image
tag, cols, w, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]; ims = [Image.open(f'dev/shots/t-{n}-{tag}.png').convert('RGB') for n in sys.argv[5].split(',')]
h = int(ims[0].height * w / ims[0].width); W = Image.new('RGB', (cols * (w + 6), ((len(ims) + cols - 1) // cols) * (h + 6)))
for i, im in enumerate(ims): W.paste(im.resize((w, h), Image.LANCZOS), (i % cols * (w + 6), i // cols * (h + 6)))
W.save(out)

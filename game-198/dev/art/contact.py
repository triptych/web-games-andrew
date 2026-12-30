"""contact.py OUT H names... : a labelled contact sheet of raw/<name>.png for judging by eye."""
import sys, os
from PIL import Image, ImageDraw
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'raw'); out,h=sys.argv[1],int(sys.argv[2]); ims=[]
for n in sys.argv[3:]:
    im=Image.open(f'{R}/{n}.png').convert('RGBA'); bg=Image.new('RGBA',im.size,(70,70,110,255)); bg.alpha_composite(im); im=bg.convert('RGB')
    im=im.resize((im.width*h//im.height,h)); ImageDraw.Draw(im).text((6,6),n,fill=(255,0,0)); ims.append(im)
rows=[[]]; W=1800
for im in ims:
    if sum(i.width for i in rows[-1])+im.width>W and rows[-1]: rows.append([])
    rows[-1].append(im)
s=Image.new('RGB',(max(sum(i.width for i in r) for r in rows),h*len(rows)))
for y,r in enumerate(rows):
    x=0
    for i in r: s.paste(i,(x,y*h)); x+=i.width
s.save(out)

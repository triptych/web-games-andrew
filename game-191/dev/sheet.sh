#!/bin/bash
# Puts screenshots from dev/shots side by side: dev/sheet.sh a b c d -> shots/sheet.png
cd "$(dirname "$0")/shots" && python3 -I - "$@" <<'P'
import sys
from PIL import Image
ims=[Image.open(n+'.png').convert('RGB') for n in sys.argv[1:]]; w=max(i.width for i in ims); h=max(i.height for i in ims); c=4 if w<h else 2
S=Image.new('RGB',(w*min(c,len(ims)),h*((len(ims)+c-1)//c)))
for i,m in enumerate(ims): S.paste(m,((i%c)*w,(i//c)*h))
if S.width>2560: S=S.resize((2560,S.height*2560//S.width))
S.save('sheet.png')
P

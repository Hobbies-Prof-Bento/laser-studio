# Extrai contornos de glifos da DejaVu Sans Bold (licença livre Bitstream Vera/DejaVu) para JSON.
import json,sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
f=TTFont(sys.argv[1]); gs=f.getGlyphSet(); cmap=f.getBestCmap(); upm=f['head'].unitsPerEm
chars=[chr(c) for c in list(range(32,127))+list(range(0xA0,0x100))]+['Ω','–','—']
out={'upm':upm,'asc':f['hhea'].ascent,'g':{}}
for ch in chars:
    gn=cmap.get(ord(ch)); 
    if not gn: continue
    p=SVGPathPen(gs); gs[gn].draw(p)
    out['g'][ch]=[gs[gn].width,p.getCommands()]
json.dump(out,open(sys.argv[2],'w'),ensure_ascii=False,separators=(',',':'))
print(len(out['g']),'glifos')

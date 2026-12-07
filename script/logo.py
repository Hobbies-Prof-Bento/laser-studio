# Extrai o logo MetaBee (grupo "gravar") de um SVG e calcula a caixa envolvente.
import re,json,sys
s=open(sys.argv[1]).read()
g=re.search(r'<g id="gravar"[^>]*>(.*?)</g>',s,re.S).group(1)
ds=re.findall(r' d="([^"]+)"',g)
d=' '.join(ds)
assert not re.search(r'[a-df-zA-DF-KN-Z]',re.sub(r'[MLCZ]','',d)), 'comando inesperado'
nums=[float(x) for x in re.findall(r'-?\d+\.?\d*',d)]
xs=nums[0::2]; ys=nums[1::2]
bb=[min(xs),min(ys),max(xs),max(ys)]
json.dump({'d':d,'bb':bb},open(sys.argv[2],'w'))
print(len(ds),'paths, bbox',[round(v,2) for v in bb])

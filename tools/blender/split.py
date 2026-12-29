# 6. What everybody needs first and what only a town needs go into two files.
# python3 split.py ../../public/models : takes the shapes, the shading and the joints of the towns' people out of rider.bin (pack.py) and
# puts them, number for number, into towns.bin. rider.bin keeps the skin itself, which the riders share: a race needs nothing else of it
import json,struct,sys
at=sys.argv[1]; b=open(at+'/rider.bin','rb').read(); n=struct.unpack('<I',b[:4])[0]; h=json.loads(b[4:4+n]); o=4+n
if 'more' not in h['lods'][0]: sys.exit('rider.bin is split already')
def put(blob,a,size): a=b[o+a:o+a+size]; blob+=b'\0'*(-len(blob)%4); k=len(blob); blob+=a; return k
def write(name,h,blob): j=json.dumps(h,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); open(at+'/'+name,'wb').write(struct.pack('<I',len(j))+j+blob); print(name,4+len(j)+len(blob))
skin,town=bytearray(),bytearray(); S,T=[],[]
for l in h['lods']:
    v=l['n']; S.append(dict(n=v,i=l['i'],**{k:put(skin,l[k],v*s) for k,s in(('pos',8),('nor',4),('uv',4),('ji',4),('we',4))},ix=put(skin,l['ix'],l['i']*2)))
    T.append(dict(n=v,more={k:[put(town,a,v*6),s] for k,(a,s) in l['more'].items()},up={k:put(town,a,v*4) for k,a in l['up'].items()}))
write('towns.bin',dict(people=h['people'],lods=T),town); write('rider.bin',dict(bones=h['bones'],joints=h['joints'],lods=S),skin)

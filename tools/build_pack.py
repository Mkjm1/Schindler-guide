#!/usr/bin/env python3
"""
يحوّل ملف PDF لمخطط مصعد إلى «حزمة مخطط» (pack) يقراها الموقع.

الاستعمال:
    pip install pymupdf pillow
    python tools/build_pack.py مخطط.pdf --id L2 --title "مصعد L2" [--content content/x.json] [--out packs/L2.json]

الحزمة فيها: صور الصفحات، الصور المصغّرة، ومسارات الأسلاك للتتبّع.
ملف --content اختياري: عناوين عربية للصفحات، سلسلة الأمان، الأعطال، مسار الكهرباء.
"""
import argparse, base64, io, json, math, re, collections, sys
import pymupdf as fitz
from PIL import Image

def iswire(col,w):
    if not col: return False
    c=tuple(round(v,2) for v in col)
    return c in [(0,0,1),(0,0.71,0),(1,1,0)] and w>0.03
class UF:
    def __init__(s,n): s.p=list(range(n))
    def f(s,a):
        while s.p[a]!=a: s.p[a]=s.p[s.p[a]]; a=s.p[a]
        return a
    def u(s,a,b): s.p[s.f(a)]=s.f(b)
def page_nets(p, bridge=True):
    dr=p.get_drawings()
    segs=[]; pins=[]
    for x in dr:
        col=x.get('color'); w=x.get('width') or 0
        if iswire(col,w):
            for it in x['items']:
                if it[0]=='l':
                    a,b=it[1],it[2]
                    if math.hypot(a.x-b.x,a.y-b.y)>0.05: segs.append((a.x,a.y,b.x,b.y,w,tuple(round(v,2) for v in col)))
                elif it[0]=='re':
                    r=it[1]; 
                    for (a,b) in [((r.x0,r.y0),(r.x1,r.y0)),((r.x1,r.y0),(r.x1,r.y1)),((r.x1,r.y1),(r.x0,r.y1)),((r.x0,r.y1),(r.x0,r.y0))]:
                        segs.append((*a,*b,w,tuple(round(v,2) for v in col)))
        fill=x.get('fill')
        if fill and tuple(round(v,2) for v in fill)==(0,0,0):
            r=x['rect']
            if 0.5<r.width<6 and 0.5<r.height<12 or 0.5<r.height<6 and 0.5<r.width<12: pins.append(r)
    n=len(segs); uf=UF(n); T=0.9
    grid=collections.defaultdict(list)
    def key(x,y): return (int(x//3),int(y//3))
    ends=[]
    for i,s in enumerate(segs):
        for (x,y) in ((s[0],s[1]),(s[2],s[3])):
            ends.append((x,y,i)); grid[key(x,y)].append((x,y,i))
    def near(x,y,t):
        kx,ky=key(x,y); out=[]
        for dx in (-1,0,1):
            for dy in (-1,0,1):
                for e in grid.get((kx+dx,ky+dy),[]):
                    if abs(e[0]-x)<=t and abs(e[1]-y)<=t: out.append(e)
        return out
    dots=[]
    for x in dr:
        if x.get('fill') and any(it[0]=='c' for it in x['items']):
            r=x['rect']
            if 1<r.width<5 and 1<r.height<5 and abs(r.width-r.height)<1: dots.append(((r.x0+r.x1)/2,(r.y0+r.y1)/2))
    dg=collections.defaultdict(list)
    for (x,y) in dots: dg[key(x,y)].append((x,y))
    def hasdot(x,y):
        kx,ky=key(x,y)
        return any(abs(a-x)<=1.6 and abs(b-y)<=1.6 for dx in (-1,0,1) for dy in (-1,0,1) for (a,b) in dg.get((kx+dx,ky+dy),[]))
    sg=collections.defaultdict(list)
    for i,s in enumerate(segs):
        x0,x1=sorted((s[0],s[2]));y0,y1=sorted((s[1],s[3]))
        for gx in range(int(x0//20),int(x1//20)+1):
            for gy in range(int(y0//20),int(y1//20)+1): sg[(gx,gy)].append(i)
    def dist(px,py,s):
        ax,ay,bx,by=s[:4];dx,dy=bx-ax,by-ay;L=dx*dx+dy*dy
        t=max(0,min(1,((px-ax)*dx+(py-ay)*dy)/L)) if L else 0
        return math.hypot(ax+t*dx-px,ay+t*dy-py), t
    def dirv(i,x,y):
        s=segs[i]; ox,oy=(s[2],s[3]) if math.hypot(s[0]-x,s[1]-y)<math.hypot(s[2]-x,s[3]-y) else (s[0],s[1])
        L=math.hypot(ox-x,oy-y) or 1; return ((ox-x)/L,(oy-y)/L)
    done=set()
    for x,y,i in ends:
        k=(round(x/T),round(y/T))
        if k in done: continue
        done.add(k)
        cl=[e for e in near(x,y,T)]
        ids=list({e[2] for e in cl})
        inter=[j for j in sg.get((int(x//20),int(y//20)),[]) if j not in ids and (lambda d:d[0]<=T and 0.02<d[1]<0.98)(dist(x,y,segs[j]))]
        allids=ids+inter
        if hasdot(x,y):
            for j in allids[1:]: uf.u(allids[0],j)
            continue
        dirs={j:dirv(j,x,y) for j in ids}
        unp=set(ids)
        for a_ in ids:
            for b_ in ids:
                if a_<b_ and a_ in unp and b_ in unp and dirs[a_][0]*dirs[b_][0]+dirs[a_][1]*dirs[b_][1]<-0.97:
                    uf.u(a_,b_); unp-= {a_,b_}
        if unp:
            for j in allids: uf.u(next(iter(unp)),j)
    # connector pins bridging
    if bridge:
        for r in pins:
            rr=fitz.Rect(r.x0-1.2,r.y0-1.2,r.x1+1.2,r.y1+1.2)
            hit=[i for (x,y,i) in near((rr.x0+rr.x1)/2,(rr.y0+rr.y1)/2,max(rr.width,rr.height)) if rr.contains(fitz.Point(x,y))]
            for a in hit[1:]: uf.u(hit[0],a)
    nets=collections.defaultdict(list)
    for i in range(n): nets[uf.f(i)].append(i)
    return p,segs,nets,pins

REF=re.compile(r'^(?:=L\d+\+AS)?/(\d+)\.(\d)$')
PIN=re.compile(r'^\*?\d+/\d+$')
def sdist(px,py,s):
    ax,ay,bx,by=s[:4];dx,dy=bx-ax,by-ay;L=dx*dx+dy*dy
    t=max(0,min(1,((px-ax)*dx+(py-ay)*dy)/L)) if L else 0
    return math.hypot(ax+t*dx-px,ay+t*dy-py)

def page_info(p):
    p,segs,nets,pins=page_nets(p)
    words=p.get_text('words')
    seg2net={}
    netlist=[]
    for k,ids in nets.items():
        if len(ids)==0: continue
        for i in ids: seg2net[i]=len(netlist)
        netlist.append(ids)
    nets_of={i:[1] for i in seg2net}
    # spatial index for segs
    g=collections.defaultdict(list)
    for i,s in enumerate(segs):
        x0,x1=sorted((s[0],s[2]));y0,y1=sorted((s[1],s[3]))
        for gx in range(int(x0//15),int(x1//15)+1):
            for gy in range(int(y0//15),int(y1//15)+1): g[(gx,gy)].append(i)
    cnt=collections.Counter()
    for s_ in segs:
        cnt[(round(s_[0]),round(s_[1]))]+=1;cnt[(round(s_[2]),round(s_[3]))]+=1
    endpts=[]
    for i,s_ in enumerate(segs):
        for (x,y) in ((s_[0],s_[1]),(s_[2],s_[3])):
            if cnt[(round(x),round(y))]==1 and len(nets_of[i])>0: endpts.append((x,y,seg2net[i]))
    info=[{'lab':[],'pin':[],'ref':[],'cmp':[]} for _ in netlist]
    for w in words:
        x0,y0,x1,y1,t=w[:5]; t=t.strip()
        if not t or y0>780 and x0>150: continue  # title block
        cx,cy=(x0+x1)/2,(y0+y1)/2; half=min(x1-x0,y1-y0)/2
        best=None;bd=1e9
        for gx in range(int(cx//15)-1,int(cx//15)+2):
            for gy in range(int(cy//15)-1,int(cy//15)+2):
                for i in g.get((gx,gy),[]):
                    d=sdist(cx,cy,segs[i])-half
                    if d<bd: bd=d;best=i
        if best is None: best=-1;bd=99
        n=seg2net.get(best); m=REF.match(t)
        if m or (bd>=6 and re.match(r'^[A-Za-z0-9+_\-:]{2,}$',t)):
            # align to a dangling endpoint
            bn=None;be=1e9
            for (ex,ey,en) in endpts:
                dx=abs(ex-cx);dy=abs(ey-cy)
                if (dx<6 and dy<34) or (dy<6 and dx<34):
                    dd=dx+dy
                    if dd<be: be=dd;bn=en
            if bn is not None:
                if m: info[bn]['ref'].append([int(m.group(1)),int(m.group(2))])
                elif not PIN.match(t) and not t.isdigit(): info[bn]['lab'].append(t)
                continue
            if m or n is None: continue
        elif PIN.match(t) and bd<4: info[n]['pin'].append(t.lstrip('*'))
        elif t.startswith('.') and len(t)>2 and bd<14: info[n]['cmp'].append(t[1:])
        elif bd<3.5 and re.match(r'^[A-Za-z0-9+_\-:]{2,}$',t) and not t.isdigit(): info[n]['lab'].append(t)
    pn=[]
    for n,ids in enumerate(netlist):
        coords=[]
        for i in ids: coords+= [round(v,1) for v in segs[i][:4]]
        xs=coords[0::2];ys=coords[1::2]
        L=sum(math.hypot(segs[i][2]-segs[i][0],segs[i][3]-segs[i][1]) for i in ids)
        if L<4: continue
        d={k:sorted(set(map(lambda v:tuple(v) if isinstance(v,list) else v,info[n][k]))) for k in info[n]}
        d['ref']=[list(r) for r in d['ref']]
        pn.append({'s':coords,'b':[round(min(xs),1),round(min(ys),1),round(max(xs),1),round(max(ys),1)],**{k:v for k,v in d.items() if v}})
    return pn


def title_block(p):
    W,H=p.rect.width,p.rect.height
    ws=[w for w in p.get_text('words') if W*0.553<w[0]<W*0.765 and H*0.932<w[1]<H*0.968]
    return ' '.join(w[4] for w in sorted(ws,key=lambda w:(round(w[1]),w[0])))

def img_uri(pix, maxw=None, q=50):
    im=Image.frombytes('RGB',(pix.width,pix.height),pix.samples)
    if maxw: im.thumbnail((maxw,maxw))
    b=io.BytesIO(); im.save(b,'WEBP',quality=q,method=4)
    return 'data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('pdf'); ap.add_argument('--id',required=True); ap.add_argument('--title',required=True)
    ap.add_argument('--subtitle',default=''); ap.add_argument('--content'); ap.add_argument('--out')
    ap.add_argument('--pages',help='مثال: 1-34,51  (الافتراضي: كل الصفحات اللي بيها رسم)')
    ap.add_argument('--dpi',type=int,default=160)
    a=ap.parse_args()
    doc=fitz.open(a.pdf)
    if a.pages:
        sel=[]
        for part in a.pages.split(','):
            x,_,y=part.partition('-'); sel+=list(range(int(x),int(y or x)+1))
    else:
        sel=[i+1 for i in range(len(doc)) if len(doc[i].get_drawings())>40]
    content=json.load(open(a.content,encoding='utf-8')) if a.content else {}
    ctitles={str(k):v for k,v in content.get('pages',{}).items()}
    r=doc[0].rect
    pack={'format':'schindler-guide-pack','version':1,'id':a.id,'title':a.title,'subtitle':a.subtitle,
          'pageSize':[round(r.width,2),round(r.height,2)],'pageCount':len(doc),'pages':[],'nets':{}}
    for k in ('badge','info','power','chain','chainNote','faults','quiz','dictPages','cols'):
        if k in content: pack[k]=content[k]
    for n in sel:
        p=doc[n-1]
        print(f'صفحة {n}...',file=sys.stderr)
        pix=p.get_pixmap(dpi=a.dpi)
        auto=title_block(p)
        c=ctitles.get(str(n),{})
        pack['pages'].append({'n':n,'title':c.get('title') or auto or f'صفحة {n}','desc':c.get('desc',''),
            'keys':c.get('keys',''),'en':auto,'img':img_uri(pix),'thumb':img_uri(pix,360,60)})
        nets=page_info(p)
        if nets: pack['nets'][str(n)]=nets
    out=a.out or f'packs/{a.id}.json'
    json.dump(pack,open(out,'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
    print('تم:',out,file=sys.stderr)

if __name__=='__main__': main()

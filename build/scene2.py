import math,random
W,H=720,150
grid={}
def put(x,y,c):
    x=int(round(x));y=int(round(y))
    if 0<=x<W and 0<=y<H: grid[(x,y)]=c
def hump(x,c,w,a):  # a round hilltop: an ellipse's upper half
    t=(x-c)/w
    return a*math.sqrt(1-t*t) if abs(t)<1 else 0
def layer(base,humps):
    return [int(round(base-max([hump(x,c,w,a) for c,w,a in humps]+[0]))) for x in range(W)]
OX=344  # observatory centre: the observatory and dish together sit in the middle of the scene
DX=OX+96  # the radio dish stands off on its own
def roll(base,waves,bumps=()):
    out=[]
    for x in range(W):
        y=base-sum(a*math.sin(2*math.pi*x/L+p) for a,L,p in waves)
        y-=sum(a*math.exp(-((x-c)/w)**2) for c,w,a in bumps)
        out.append(int(round(y)))
    return out
# natural rolling hills: long, overlapping swells instead of round bumps
far=roll(80,[(8,310,0.4),(5,170,2.0),(2.5,88,4.1)],[(258,85,20)])
mid=roll(95,[(6,250,1.3),(3.5,136,3.3),(1.8,72,0.5)],[(640,120,9)])
front=roll(108,[(2.6,210,1.0),(1.4,96,2.2)],[(OX+14,118,33),(DX,44,6),(90,120,6)])
def paint(prof,fill,rim,lit=None):
    for x in range(W):
        for y in range(prof[x],H): put(x,y,fill)
        if lit:   # slopes turned toward the moon (upper right) catch a little light under the rim
            sl=prof[min(W-1,x+4)]-prof[max(0,x-4)]
            for k in range(1,4 if sl<-1 else (2 if sl<=1 else 1)): put(x,prof[x]+k,lit)
        put(x,prof[x],rim)
paint(far,'f','fe','fl')
# a far-off city on the horizon, like Lower Manhattan from across the water: a tall tapered tower with a spire, glass
# towers lit gold, a domed top, green copper pyramids, slanted roofs and a crowd of lower blocks, windows in small coloured points
random.seed(5)
WIN=[];TIPS=[]
WC=['#ffd27a','#ffd27a','#ffb35c','#ff8fb8','#7fd6ff','#fff1c2','#b9f2a0']
def basey(x0,w): return max(far[x] for x in range(x0,x0+w))+3
def body(x0,w,h,b0,face):
    for x in range(x0,x0+w):
        for y in range(b0-h,b0):
            if face=='gold': c='cg1' if (x-x0)%2==0 else 'cg2'
            elif face=='glass': c='cb1' if (x-x0)%2==0 else 'cb2'
            else: c='c'
            if x==x0+w-1 and face=='win': c='cd'
            put(x,y,c)
    if face=='win':
        for y in range(b0-h+1,b0-1,2):
            for x in range(x0+1,x0+w-1,2):
                if random.random()<.36: WIN.append((x,y,random.choice(WC)))
    elif face=='gold':
        for y in range(b0-h+1,b0-1,3):
            for x in range(x0,x0+w):
                if random.random()<.25: WIN.append((x,y,'#ffe3a3'))
def top(x0,w,yt,style):
    if style=='dome':
        r=w/2
        for x in range(x0,x0+w):
            d=abs(x+.5-(x0+r))/r;hh=int(round(2.6*math.sqrt(max(0,1-d*d))))
            for y in range(yt-hh,yt): put(x,y,'cc')
    elif style=='pyr':
        for k in range((w+1)//2):
            for x in range(x0+k,x0+w-k): put(x,yt-1-k,'cp')
    elif style=='slant':
        for x in range(x0,x0+w):
            for y in range(yt-1-(x-x0)//2,yt): put(x,y,'c')
    elif style=='ant':
        for y in range(yt-5,yt): put(x0+w//2,y,'c')
        TIPS.append((x0+w//2,yt-6))
CX=228;xs=CX
plan=[(4,7,'win','flat'),(3,10,'win','slant'),(5,12,'gold','flat'),(4,9,'win','pyr'),(6,17,'gold','flat'),(4,13,'win','dome'),
      ('wtc',),(5,15,'glass','flat'),(4,11,'win','ant'),(6,19,'gold','slant'),(3,9,'win','flat'),(5,14,'win','pyr'),(4,8,'gold','dome'),(3,6,'win','flat'),(4,5,'win','flat')]
for p in plan:
    if p[0]=='wtc':
        bw=9;bh=27;b0=basey(xs,bw)
        for i in range(bh):
            inset=round(i*2.8/bh);y=b0-1-i
            for x in range(xs+inset,xs+bw-inset): put(x,y,'cb1' if (x-xs)%2==0 else 'cb2')
        for y in range(b0-bh-9,b0-bh): put(xs+bw//2,y,'c')
        TIPS.append((xs+bw//2,b0-bh-10));xs+=bw;continue
    w,h,face,st=p;b0=basey(xs,w);body(xs,w,h,b0,face);top(xs,w,b0-h,st);xs+=w
for x,y,c in WIN: put(x,y,c)
CITYMID=(CX+xs)//2
paint(mid,'b','be','bl')
# ---- a winding river, far off in the valley on the right, widening as it comes toward us ----
RIV=[]
for i in range(0,4001):
    t=i/4000
    x=650-40*t+58*math.sin(3.6*math.pi*t+.3)*(0.25+0.75*t)
    yfar=mid[650]+2
    y=yfar+(H+6-yfar)*t**2.1
    hw=0.4+7.5*t**1.5
    RIV.append((x,y,hw))
def river(skip_front):
    for x,y,hw in RIV:
        yy=int(round(y))
        if yy<mid[int(round(x))]+1: continue
        if skip_front and yy>=front[max(0,min(W-1,int(round(x))))]: continue
        for dx in range(int(-hw-1),int(hw+2)):
            X=int(round(x+dx));d=abs(x+dx-x)
            if d>hw+.3: continue
            put(X,yy,'Rv0' if d>hw-.8 else ('Rv3' if hw>1.6 and -hw*.15<dx<hw*.45 else 'Rv1'))
river(True)
paint(front,'g','e','gl')
river(False)
random.seed(11)
for x,y,hw in RIV[::9]:
    if y>mid[int(round(x))]+2 and random.random()<.3:
        put(x+random.uniform(-hw*.6,hw*.6),y,'Rv2')
G=min(front[OX-34:OX+35])  # level pad for the building
for x in range(OX-44,OX+45):
    for y in range(G,G+3): put(x,y,'g')
    put(x,G,'e')
# ---- observatory, larger and closer to a real one: a whitewashed drum with panel seams, a ribbed silver dome lit by the
# moon from the upper right, its shutter slot open on a warm-lit interior with the telescope inside, a catwalk with a
# railing, a ladder up the side, a door with a lamp, and small windows ----
R=30;bh=30;top=G-bh
LX,LY,LZ=.55,-.55,.63  # light direction (from the upper right, toward the viewer)
DOME=['#5b6489','#727ca3','#8f99bd','#aab3d4','#c6cde6','#dfe4f4','#f1f3fb']
WALL=['#4b5376','#5e678c','#737ca0','#8891b3','#9ea6c5']
def shade(n,pal,x,y):
    k=max(0,min(len(pal)-1,n*(len(pal)-1)+.25*(((x+y)%2)-.5)))  # a touch of ordered dither between tones
    return pal[int(round(k))]
for x in range(OX-R,OX+R+1):
    nx=(x-OX)/R;nz=math.sqrt(max(0,1-nx*nx));n=max(0,nx*LX+nz*LZ)*.95+.05
    for y in range(top,G):
        c=shade(n*.9,WALL,x,y)
        if (y-top)%6==5: c='#3d4466'           # panel seams
        if y>=G-3: c='#3a4163'                 # plinth
        put(x,y,c)
    if (x-OX)%9==0 and abs(x-OX)<R-2:
        for y in range(top+1,G-3): put(x,y,'#555d82')  # vertical seams
# small square windows, warm, and a door with a lamp above it
for wx in (OX-20,OX+15):
    for x in range(wx,wx+5):
        for y in range(top+9,top+15): put(x,y,'Y')
    for x in range(wx-1,wx+6): put(x,top+8,'#3d4466');put(x,top+15,'#3d4466')
    for y in range(top+8,top+16): put(wx-1,y,'#3d4466');put(wx+5,y,'#3d4466')
    for y in range(top+9,top+15): put(wx+2,y,'#e0b85f')
for x in range(OX-5,OX+6):
    for y in range(G-17,G-3): put(x,y,'K')
for y in range(G-17,G-3): put(OX-6,y,'#3d4466');put(OX+6,y,'#3d4466')
for x in range(OX-6,OX+7): put(x,G-18,'#3d4466')
put(OX+3,G-10,'Y');put(OX,G-20,'Y')
for i,w in enumerate((8,10,12)):
    for x in range(OX-w,OX+w+1): put(x,G-3+i,'St')
# catwalk: a deck ring with a railing and posts
for x in range(OX-R-4,OX+R+5):
    put(x,top-1,'#8a94bd');put(x,top,'#3a4268')
    if (x-OX)%6==0:
        for y in range(top-5,top): put(x,y,'#3a4268')
for x in range(OX-R-4,OX+R+5): put(x,top-5,'#9aa3c8')
for x in range(OX-R-4,OX+R+5): put(x,top-3,'#4a5378')
# ladder up the left side to the catwalk
for y in range(top,G-3):
    put(OX-R-3,y,'#4a5378');put(OX-R-6,y,'#4a5378')
    if y%3==0:
        for x in range(OX-R-6,OX-R-2): put(x,y,'#6a74a0')
# dome
DR=29;dcy=top-4
def indome(x,y): return (x-OX)**2+(y-dcy)**2<=DR*DR+DR*.6 and y<=dcy
for y in range(dcy-DR,dcy+1):
    for x in range(OX-DR,OX+DR+1):
        if not indome(x,y): continue
        nx=(x-OX)/DR;ny=(y-dcy)/DR;nz=math.sqrt(max(0,1-nx*nx-ny*ny));n=max(0,nx*LX+ny*LY+nz*LZ)
        c=shade(n,DOME,x,y)
        for k in (-.75,-.5,-.25,.25,.5,.75):
            if abs(nx-k*math.sqrt(max(0,1-ny*ny)))<.018: c='#6b75a0'
        put(x,y,c)
for x in range(OX-DR,OX+DR+1): put(x,dcy,'#4a5378');put(x,dcy+1,'#5b6489')   # dome rim ring
# shutter slot, opened over the crown: a warm-lit interior, the telescope tube standing in it
S0,S1=OX+1,OX+13
for y in range(dcy-DR-2,dcy):
    for x in range(S0,S1+1):
        if indome(x,y) or (y<dcy-DR+2 and abs(x-(S0+S1)/2)<4):
            t=(y-(dcy-DR))/DR
            put(x,y,'#04050a')   # the inside of the dome, black
    if indome(S0-1,y): put(S0-1,y,'#4a5378')
    if indome(S1+1,y): put(S1+1,y,'#4a5378')
# the opened shutter leaf, folded back over the crown on the right
for x in range(S1+1,S1+9):
    yy=dcy-int(math.sqrt(max(0,DR*DR-(x-OX)**2)))-2
    for y in range(yy,yy+2): put(x,y,'#c6cde6' if y==yy else '#727ca3')
# telescope: a white refractor like the one in the photo, drawn at half-pixel detail. It stands on its mount inside the
# slot and points up out of the open shutter: a long main tube with dark rings, a wider dew shield and a glinting lens at
# the front, a slim finder scope riding on top on two brackets, and a brass focuser and eyepiece at the back
TEL={}
def slotvis(X,Y):
    x,y=int(math.floor(X)),int(math.floor(Y))
    # seen through the open slot (and above the dome where it pokes out); only its very bottom, the eyepiece end and mount,
    # is tucked out of sight below the slot's lower edge
    return (S0<=x<=S1 and dcy-DR-3<=y<dcy) or (not indome(x,y) and y<dcy)
def tp(X,Y,c):
    if slotvis(X,Y): TEL[(math.floor(X*2)/2,math.floor(Y*2)/2)]=c
ang=math.radians(-70);ux,uy=math.cos(ang),math.sin(ang);nx_,ny_=-uy,ux   # n points down-right: the shadow side
PX,PY=S0+3.5,dcy-9
def along(t0,t1,half,col,off=0):
    t=t0
    while t<=t1:
        w=-half
        while w<=half:
            tp(PX+ux*t+nx_*(w+off),PY+uy*t+ny_*(w+off),col(t,w));w+=.25
        t+=.25
# the mount it is fixed to: a dark pier rising from the floor, a fork holding the tube at its balance point, a pivot hub,
# and a counterweight on a short rod
CXp,CYp=PX+ux*8,PY+uy*8
# the mount, after the reference photo: a white box pedestal standing on the floor, and on it the mount head with a
# large spoked setting circle beside the tube, holding the tube at its axis
PXr=CXp+2.6
# pedestal: a white box, lit on the left, with a darker top lip and a base plate
for y2 in range(int((CYp+3.5)*2),int(dcy*2)):
    for x2 in range(int((PXr-2.6)*2),int((PXr+2.6)*2)):
        X=x2/2;tp(X,y2/2,'#eef1fa' if X<PXr-1.2 else ('#c9cfe6' if X<PXr+1 else '#8f98bd'))
for x2 in range(int((PXr-3)*2),int((PXr+3)*2)): tp(x2/2,CYp+3.5,'#6a74a0');tp(x2/2,dcy-.5,'#6a74a0')
# mount head: a short white neck up to the axis
for y2 in range(int((CYp)*2),int((CYp+3.5)*2)):
    for x2 in range(int((PXr-1.2)*2),int((PXr+1.2)*2)): tp(x2/2,y2/2,'#d7dcef' if x2/2<PXr else '#9aa3c6')
# spoked setting circle on the axis
for k in range(64):
    an=k/64*2*math.pi
    for rr in (2.6,3.0): tp(PXr+rr*math.cos(an),CYp+rr*math.sin(an),'#dfe4f4' if math.sin(an)<0 else '#8f98bd')
for k in range(6):
    an=k*math.pi/3
    for r4 in range(2,11): r=r4/4;tp(PXr+r*math.cos(an),CYp+r*math.sin(an),'#aab3d4')
tp(PXr,CYp,'#1f2440');tp(PXr+.5,CYp,'#1f2440')
# the axis from the circle to the tube
for r4 in range(0,12): tp(CXp+(PXr-CXp)*r4/11,CYp,'#c9cfe6')
# main tube
along(-5,22,1.4,lambda t,w:'#f6f8fd' if w<-.5 else ('#d3d9ef' if w<.6 else '#8f98bd'))
for tr in (2,9,16): along(tr,tr+.5,1.6,lambda t,w:'#4f587e')
# dew shield and lens
along(22,28,2.1,lambda t,w:'#f6f8fd' if w<-1 else ('#d3d9ef' if w<1 else '#8f98bd'))
along(21.6,22,2.2,lambda t,w:'#4f587e')
along(28,28.5,2.1,lambda t,w:'#7fd6ff' if abs(w)<1.2 else '#1f2440')
# finder scope on two brackets
along(4,17,.5,lambda t,w:'#f6f8fd' if w<0 else '#a9b1cf',off=-2.9)
along(16.6,18,.75,lambda t,w:'#d3d9ef',off=-2.9)
along(18,18.3,.75,lambda t,w:'#7fd6ff',off=-2.9)
for bt in (6,14): along(bt,bt+.5,.6,lambda t,w:'#4f587e',off=-1.9)
# focuser, eyepiece and a knob at the back
along(-8,-5,.8,lambda t,w:'#e7c46c' if w<0 else '#a8833a')
along(-9.5,-8,.45,lambda t,w:'#1f2440')
tp(PX-ux*6.5+nx_*1.6,PY-uy*6.5+ny_*1.6,'#1f2440');tp(PX-ux*6.5+nx_*2.1,PY-uy*6.5+ny_*2.1,'#1f2440')

# ---- a small lab hut beside it, with a lit window and a mast on the roof ----
HX=OX-62;hg=max(front[x] for x in range(HX,HX+18))
for x in range(HX,HX+18):
    for y in range(hg-11,hg+1): put(x,y,'W1' if x<HX+13 else 'W0')
for x in range(HX-1,HX+19): put(x,hg-12,'Rl');put(x,hg-11,'Rd')
for x in range(HX+3,HX+8):
    for y in range(hg-8,hg-4): put(x,y,'Y')
for x in range(HX+11,HX+15):
    for y in range(hg-8,hg+1): put(x,y,'K')
for y in range(hg-24,hg-12): put(HX+15,y,'Tr')
for x in range(HX+12,HX+19): put(x,hg-21,'Tr')
MAST=(HX+15,hg-25)
# ---- path lamps down the hill, warm points of light ----
LAMPS=[]
for lx in (OX-40,OX+40,OX+54):
    ly=front[lx]
    for y in range(ly-4,ly): put(lx,y,'Rd')
    LAMPS.append((lx,ly-5))
# ---- radio dish on its own rise, further off to the right ----
gy=front[DX]
for y in range(gy-16,gy+1):
    for x in range(DX-2,DX+3): put(x,y,'Tr' if x<DX+1 else 'Trd')
for x in range(DX-6,DX+7):
    put(x,gy,'Tr');put(x,gy-1,'Tr')
for x in range(DX-4,DX+5): put(x,gy-17,'Tr')
cx,cy=DX,gy-24;ang=math.radians(-38);ca,sa=math.cos(ang),math.sin(ang)
rx,ry=15,5.2
for y in range(int(cy-20),int(cy+20)):
    for x in range(int(cx-20),int(cx+20)):
        u=(x-cx)*ca+(y-cy)*sa;v=-(x-cx)*sa+(y-cy)*ca
        q=(u/rx)**2+(v/ry)**2
        if q<=1:
            if q>.72: c='Dl'
            elif v<0: c='Di'
            else: c='Ds'
            put(x,y,c)
# back of the bowl, a thin shaded crescent below the rim
for t in range(-14,15):
    u=t;v=ry*math.sqrt(max(0,1-(u/rx)**2))+1.2
    put(cx+u*ca-v*sa,cy+u*sa+v*ca,'Trd')
# feed: a rod out of the bowl's centre along its axis, with a small horn
nx,ny=sa,-ca
for t in range(2,24): put(cx+nx*t/2,cy+ny*t/2,'Tr')
fx,fy=cx+nx*12,cy+ny*12
for w in range(-1,2): put(fx+w*ca,fy+w*sa,'Dl')
for u in (-11,11):
    for t in range(0,24):
        a=t/23;X=(cx+u*ca)*(1-a)+fx*a;Y=(cy+u*sa)*(1-a)+fy*a
        put(X,Y,'Tr')
# ---- a few trees, spread thin: dark pines and round broadleaf trees, lit on the moon side ----
PINE=["...v...","..vvl..","..vvl..",".vvvvl.","..vvl..",".vvvvl.","vvvvvll",".vvvvl.","vvvvvll","...k...","...k..."]
PINE_S=["..v..",".vvl.",".vvl.","vvvvl",".vvl.","vvvvl","..k.."]
ROUND=["..vvl..",".vvvvl.","vvvvvll","vvvvvll","vvvvvvl",".vvvvl.","...k...","...k..."]
def plant(tx,shape,prof):
    gy=prof[tx+len(shape[0])//2]
    for j,r in enumerate(shape):
        for i,ch in enumerate(r):
            if ch!='.': put(tx+i,gy-len(shape)+1+j,ch)
for tx,sh in ((112,PINE),(124,PINE_S),(176,ROUND),(262,PINE_S),(404,ROUND),(470,PINE),(482,PINE_S),(540,ROUND)): plant(tx,sh,front)
for tx,sh in ((48,PINE_S),(560,PINE_S),(612,PINE_S)): plant(tx,sh,mid)
COL={'c':'#1d2554','cd':'#151c44','cg1':'#7a5a3e','cg2':'#5f4632','cb1':'#3a5a8c','cb2':'#2c4674','cc':'#3a4a78','cp':'#3f8f7a','f':'#18214a','fe':'#2b3870','b':'#111a3a','be':'#24305e','g':'#0b1229','e':'#26315c','v':'#203860','l':'#35578a','k':'#3a2a22','fl':'#1e2856','bl':'#172249','gl':'#101935','Rv0':'#2a4378','Rv1':'#3d64a8','Rv2':'#b9d0f5','Rv3':'#5a82c4',
 'W0':'#3f476c','W1':'#535c87','W2':'#6c76a3','Wl':'#2f365a','Y':'#f3d993','K':'#141a36','St':'#4a5378',
 'Rl':'#8a94bd','Rd':'#3a4268','D0':'#8790b8','D1':'#adb6d8','D2':'#d2d9f0','Dr':'#6d77a1','S':'#151b3a',
 'T':'#e6e9f5','t':'#aab3d4','Tk':'#6f79a3','Tr':'#6a74a0','Trd':'#3f476c','Ds':'#8b95bd','Dl':'#dfe5f7','Di':'#4a5380'}
by={}
for y in range(H):
    x=0
    while x<W:
        c=grid.get((x,y))
        if c is None: x+=1;continue
        x0=x
        while x<W and grid.get((x,y))==c: x+=1
        by.setdefault(COL.get(c,c),[]).append(f'M{x0} {y}h{x-x0}v1h-{x-x0}z')
paths=''.join(f'<path fill="{c}" d="{"".join(d)}"/>' for c,d in by.items())
glow=''.join(f'<rect class="glow" style="animation-delay:{i*.9:.1f}s" x="{x}" y="{y}" width="1" height="1" fill="#ffd9a0"/>' for i,(x,y) in enumerate(LAMPS))+''.join(f'<rect class="glow" style="animation-delay:{d}s" x="{wx}" y="{top+9}" width="5" height="6" fill="#ffe9a8"/>' for wx,d in ((OX-20,0),(OX+15,1.7)))
blink=f'<rect class="blink" x="{int(fx)}" y="{int(fy)-1}" width="1" height="1" fill="#ff7a7a"/>'+f'<rect class="blink" style="animation-delay:.4s" x="{MAST[0]}" y="{MAST[1]}" width="1" height="1" fill="#ff6b6b"/>'+''.join(f'<rect class="blink" style="animation-delay:{i*.8:.1f}s" x="{x}" y="{y}" width="1" height="1" fill="#ff6b6b"/>' for i,(x,y) in enumerate(TIPS))
stars=''
random.seed(3)
for i in range(22):
    x=random.randint(20,700);y=random.randint(8,44)
    if abs(x-OX)<40 and y>40: continue
    stars+=f'<g class="tw" style="animation-delay:{(i*0.61)%4:.2f}s"><rect x="{x}" y="{y-1}" width="1" height="3" fill="#f6e7b8"/><rect x="{x-1}" y="{y}" width="3" height="1" fill="#f6e7b8"/></g>'
moon=''.join(f'<rect x="{x}" y="{y}" width="{w}" height="1" fill="#f3e2a8"/>' for x,y,w in [(x+22,y+30,w) for x,y,w in [(311,4,3),(309,5,4),(308,6,3),(308,7,3),(308,8,3),(309,9,4),(311,10,3)]])
shoot='<g class="shoot">'+''.join(f'<rect x="{-i*.8:.1f}" y="{-i:.0f}" width="1" height="1" fill="#fff6d8" opacity="{max(.08,1-i/14):.2f}"/>' for i in range(14))+'</g>'
glowdef='<defs><linearGradient id="hz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c4c8e" stop-opacity="0"/><stop offset=".55" stop-color="#3a63ad" stop-opacity=".32"/><stop offset=".85" stop-color="#6f78b8" stop-opacity=".5"/><stop offset="1" stop-color="#9a86b8" stop-opacity=".55"/></linearGradient><radialGradient id="cg"><stop offset="0" stop-color="#ffb48a" stop-opacity=".28"/><stop offset=".6" stop-color="#ff8fb8" stop-opacity=".1"/><stop offset="1" stop-color="#ff8fb8" stop-opacity="0"/></radialGradient></defs>'
telsvg=''.join(f'<rect x="{x}" y="{y}" width=".5" height=".5" fill="{c}"/>' for (x,y),c in TEL.items())
svg=f'<svg class="scenery" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMax slice" shape-rendering="crispEdges" aria-hidden="true">{glowdef}<rect x="0" y="6" width="{W}" height="104" fill="url(#hz)" shape-rendering="auto"/><ellipse cx="{CITYMID}" cy="66" rx="70" ry="22" fill="url(#cg)" shape-rendering="auto"/>{shoot}{paths}{telsvg}{glow}{blink}</svg>'
open('scene.svg','w').write(svg);print(len(svg),'top',top,'dome top',dcy-DR,'dish',cx,cy)

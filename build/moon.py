import math
r=14;R=math.ceil(r+6);S=2  # half-unit pixels
CR=[[.55,-.42,.17],[.74,.2,.13],[.42,.58,.12],[.2,-.78,.09],[.82,-.12,.08],[.6,.08,.07],[.12,.85,.08]]
sx,sy,sr=-r*.45,-1,r*.85
px={}
yy=-r
while yy<=r:
    xx=-r
    while xx<=r:
        cx,cy=xx+.25,yy+.25
        if cx*cx+cy*cy<=r*r:
            d=math.hypot(cx-sx,cy-sy)
            if d>sr:
                col='#ead9a6' if d<sr+1 else '#fff3c4'
                for u,v,q in CR:
                    ex,ey=cx-u*r,cy-v*r;cr=max(.75,q*r);e=math.hypot(ex,ey)
                    if e<=cr:
                        col='#d6c08a' if (e>cr-.6 and ex+ey<0) else ('#fff8dc' if e>cr-.6 else '#e8d5a0');break
                px[(int(round((xx+R)*2)),int(round((yy+R)*2)))]=col
        xx+=.5
    yy+=.5
by={}
N=R*4
for y in range(N):
    x=0
    while x<N:
        c=px.get((x,y))
        if c is None:x+=1;continue
        x0=x
        while x<N and px.get((x,y))==c:x+=1
        by.setdefault(c,[]).append(f'M{x0} {y}h{x-x0}v1h-{x-x0}z')
paths=''.join(f'<path fill="{c}" d="{"".join(d)}"/>' for c,d in by.items())
# a soft halo only on the lit side, like Black Sheep's
halo=f'<defs><radialGradient id="mh"><stop offset="0" stop-color="#fff0c8" stop-opacity=".22"/><stop offset=".55" stop-color="#fff0c8" stop-opacity=".08"/><stop offset="1" stop-color="#fff0c8" stop-opacity="0"/></radialGradient></defs><circle cx="{2*R+6}" cy="{2*R}" r="{2*R}" fill="url(#mh)"/>'
svg=f'<svg class="moon" viewBox="0 0 {N} {N}" shape-rendering="crispEdges" aria-hidden="true">{halo}{paths}</svg>'
open('moon.svg','w').write(svg);print(len(svg),N)

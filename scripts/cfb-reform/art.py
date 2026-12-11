import random, math
random.seed(7)
W,H=1600,900
def field(y0,y1,xl0,xr0,xl1,xr1,stripes=12,lines=True):
    out=[]
    # mowing stripes in perspective
    def x_at(y):
        t=(y-y0)/(y1-y0); return xl0+(xl1-xl0)*t, xr0+(xr1-xr0)*t
    def ypos(t): return y0+(y1-y0)*(t**1.7)
    for i in range(stripes):
        ya,yb=ypos(i/stripes),ypos((i+1)/stripes)
        a0,a1=x_at(ya); b0,b1=x_at(yb)
        c='#24633a' if i%2==0 else '#2b7044'
        out.append(f'<polygon points="{a0:.1f},{ya:.1f} {a1:.1f},{ya:.1f} {b1:.1f},{yb:.1f} {b0:.1f},{yb:.1f}" fill="{c}"/>')
    if lines:
        for i in range(stripes+1):
            y=ypos(i/stripes); a0,a1=x_at(y)
            w=0.8+2.2*((y-y0)/(y1-y0))
            out.append(f'<line x1="{a0:.1f}" y1="{y:.1f}" x2="{a1:.1f}" y2="{y:.1f}" stroke="#f4efe2" stroke-opacity=".55" stroke-width="{w:.2f}"/>')
            # hash marks
            for f in (0.38,0.62):
                hx=a0+(a1-a0)*f
                out.append(f'<line x1="{hx-4-6*(y-y0)/(y1-y0):.1f}" y1="{y:.1f}" x2="{hx+4+6*(y-y0)/(y1-y0):.1f}" y2="{y:.1f}" stroke="#f4efe2" stroke-opacity=".0"/>')
        # sidelines
        out.append(f'<line x1="{xl0}" y1="{y0}" x2="{xl1}" y2="{y1}" stroke="#f4efe2" stroke-opacity=".6" stroke-width="2"/>')
        out.append(f'<line x1="{xr0}" y1="{y0}" x2="{xr1}" y2="{y1}" stroke="#f4efe2" stroke-opacity=".6" stroke-width="2"/>')
    return '\n'.join(out)

def tower(x,top,base,glow_id='glow'):
    s=[f'<rect x="{x-3}" y="{top+30}" width="6" height="{base-top-30}" fill="#050b17"/>']
    s.append(f'<circle cx="{x}" cy="{top+18}" r="190" fill="url(#{glow_id})"/>')
    s.append(f'<rect x="{x-46}" y="{top}" width="92" height="40" rx="2" fill="#0b1528"/>')
    for r in range(3):
        for c in range(7):
            s.append(f'<rect x="{x-42+c*12.3:.1f}" y="{top+4+r*12}" width="9" height="9" rx="1.5" fill="#fffaf0"/>')
    return '\n'.join(s)

def crowd(poly_pts, ymin, ymax, xmin, xmax, n, colors, rmin=.7,rmax=1.6, op=(0.25,0.8)):
    s=[]
    for _ in range(n):
        x=random.uniform(xmin,xmax); y=random.uniform(ymin,ymax)
        r=random.uniform(rmin,rmax)
        s.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.2f}" fill="{random.choice(colors)}" fill-opacity="{random.uniform(*op):.2f}"/>')
    return '\n'.join(s)

# ---------------- HERO
p=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Illustration of a packed college football stadium under the lights">']
p.append('''<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#040a17"/><stop offset=".55" stop-color="#0d1d3a"/><stop offset="1" stop-color="#1d3358"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#fff6dc" stop-opacity=".8"/><stop offset=".3" stop-color="#ffe9b8" stop-opacity=".28"/><stop offset="1" stop-color="#ffe9b8" stop-opacity="0"/></radialGradient>
<radialGradient id="haze" cx=".5" cy=".62" r=".6"><stop offset="0" stop-color="#f7e7c2" stop-opacity=".22"/><stop offset="1" stop-color="#f7e7c2" stop-opacity="0"/></radialGradient>
<linearGradient id="stands" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#101d36"/><stop offset="1" stop-color="#0a1428"/></linearGradient>
<linearGradient id="fade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#07101f" stop-opacity=".92"/><stop offset=".55" stop-color="#07101f" stop-opacity=".35"/><stop offset="1" stop-color="#07101f" stop-opacity=".1"/></linearGradient>
<linearGradient id="bottom" x1="0" y1="0" x2="0" y2="1"><stop offset=".6" stop-color="#07101f" stop-opacity="0"/><stop offset="1" stop-color="#07101f" stop-opacity=".85"/></linearGradient>
</defs>''')
p.append(f'<rect width="{W}" height="{H}" fill="url(#sky)"/>')
# stars
for _ in range(90):
    p.append(f'<circle cx="{random.uniform(0,W):.0f}" cy="{random.uniform(0,260):.0f}" r="{random.uniform(.4,1.1):.2f}" fill="#fff" fill-opacity="{random.uniform(.15,.5):.2f}"/>')
# upper deck / far stands (bowl shape)
p.append('<path d="M0,330 Q800,250 1600,330 L1600,600 L0,600 Z" fill="url(#stands)"/>')
p.append('<path d="M0,330 Q800,250 1600,330" stroke="#24375a" stroke-width="3" fill="none"/>')
# crowd far
dots=[]
y=300
while y<584:
    depth=(y-290)/300
    step=3.2+3.0*depth
    x=random.uniform(0,step)
    while x<W:
        t=x/W; ytop=330-320*t*(1-t)
        if y>ytop+4:
            col=random.choice(['#c2541c','#f4efe2','#f4efe2','#8fa3c7','#c2541c','#e8d9b5','#5d77a6'])
            light=1-abs(t-.5)*1.1
            dots.append(f'<circle cx="{x+random.uniform(-1,1):.1f}" cy="{y+random.uniform(-1,1):.1f}" r="{1.0+1.3*depth:.1f}" fill="{col}" fill-opacity="{random.uniform(.25,.75)*light:.2f}"/>')
        x+=step
    y+=3.0+3.5*depth
for k in range(6):
    yy=360+k*40
    dots.append(f'<path d="M0,{yy+40} Q800,{yy-40+k*6} 1600,{yy+40}" stroke="#08101f" stroke-opacity=".55" stroke-width="2" fill="none"/>')
p+=dots
# press box band
p.append('<rect x="560" y="268" width="480" height="20" fill="#0b1630" stroke="#2a3d61"/>')
for i in range(24): p.append(f'<rect x="{568+i*19.6:.1f}" y="273" width="12" height="9" fill="#ffd98a" fill-opacity=".55"/>')
# towers
for x,t in [(150,70),(560,40),(1040,40),(1450,70)]:
    p.append(tower(x,t,330))
p.append(f'<rect width="{W}" height="{H}" fill="url(#haze)"/>')
# wall
p.append('<rect x="0" y="586" width="1600" height="320" fill="#0c1a33"/>')
p.append('<rect x="0" y="586" width="1600" height="3" fill="#c2541c" fill-opacity=".8"/>')
# field
p.append(field(602,900,250,1350,-500,2100,stripes=11))
# midfield ellipse
p.append('<ellipse cx="800" cy="735" rx="120" ry="26" fill="none" stroke="#f4efe2" stroke-opacity=".35" stroke-width="2"/>')
p.append(f'<rect width="{W}" height="{H}" fill="url(#fade)"/>')
p.append(f'<rect width="{W}" height="{H}" fill="url(#bottom)"/>')
p.append('</svg>')
open('cfb-reform/img/hero.svg','w').write('\n'.join(p))

# ---------------- RIVALRY (dusk, split crowd)
W2,H2=1600,760
r=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W2} {H2}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Illustration of a rivalry game at dusk, the crowd split between two school colors">']
r.append('''<defs>
<linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#18294a"/><stop offset=".45" stop-color="#5a3a4a"/><stop offset=".75" stop-color="#c2643a"/><stop offset="1" stop-color="#e9a861"/></linearGradient>
<radialGradient id="sun" cx=".5" cy="1" r=".5"><stop offset="0" stop-color="#ffe2a8" stop-opacity=".8"/><stop offset="1" stop-color="#ffe2a8" stop-opacity="0"/></radialGradient>
<linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#0a1428" stop-opacity="0"/><stop offset="1" stop-color="#0a1428" stop-opacity=".9"/></linearGradient>
</defs>''')
r.append(f'<rect width="{W2}" height="{H2}" fill="url(#dusk)"/>')
r.append('<ellipse cx="800" cy="300" rx="700" ry="160" fill="url(#sun)"/>')
r.append('<path d="M0,250 Q800,170 1600,250 L1600,470 L0,470 Z" fill="#1a1f33"/>')
y=218
while y<462:
    depth=(y-210)/250; step=3.4+3.2*depth; x=random.uniform(0,step)
    while x<W2:
        t=x/W2; ytop=250-320*t*(1-t)
        if y>ytop+4:
            left = x < 800 + random.gauss(0,10)
            col = random.choice(['#d4622a','#e27a3e','#c2541c','#c2541c','#f3e4cf']) if left else random.choice(['#2c4f8a','#3a63a8','#2c4f8a','#f3e4cf','#1f3c6e'])
            r.append(f'<circle cx="{x+random.uniform(-1,1):.1f}" cy="{y+random.uniform(-1,1):.1f}" r="{1.1+1.4*depth:.1f}" fill="{col}" fill-opacity="{random.uniform(.55,.95):.2f}"/>')
        x+=step
    y+=3.0+3.6*depth
r.append('<rect x="0" y="466" width="1600" height="300" fill="#13213a"/>')
r.append(field(478,760,240,1360,-420,2020,stripes=9))
# band block at midfield
for i in range(14):
    for j in range(5):
        x=720+i*11.5+ j*1.5; y=560+j*9
        r.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="2.6" fill="#f4efe2"/>')
        r.append(f'<rect x="{x-1.6:.1f}" y="{y+2:.1f}" width="3.2" height="5" fill="#0e1b33"/>')
r.append(f'<rect width="{W2}" height="{H2}" fill="url(#shade)"/>')
r.append('</svg>')
open('cfb-reform/img/rivalry.svg','w').write('\n'.join(r))

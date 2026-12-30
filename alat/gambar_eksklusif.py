# Border eksklusif: digambar 3x lebih besar lalu diperkecil, ada gradasi + cahaya, webp animasi.
import math, random
from PIL import Image, ImageDraw, ImageFilter, ImageChops
OUT, K3, N = 512, 3, 30
S = OUT*K3; TAU = math.tau
def rgb(h): return tuple(int(h[i:i+2],16) for i in (0,2,4))
# koordinat desain: pusat (0,0), jari-jari lubang avatar 160, kanvas -256..256
def X(p): return ((p[0]+256)*S/512, (p[1]+256)*S/512)
def pol(a,r,o=(0,0)): return (o[0]+math.cos(a)*r, o[1]+math.sin(a)*r)
def bez(*p,n=28):
    out=[]
    for i in range(n+1):
        t=i/n; q=list(p)
        while len(q)>1: q=[((1-t)*a[0]+t*b[0],(1-t)*a[1]+t*b[1]) for a,b in zip(q,q[1:])]
        out.append(q[0])
    return out

class Kanvas:
    def __init__(s): s.im=Image.new('RGBA',(S,S))
    def isi(s,pts,c1,c2=None,tepi=None,w=2.5):
        P=[X(p) for p in pts]
        xs,ys=zip(*P); m=int(w*K3)+2
        x0,y0,x1,y1=int(min(xs))-m,int(min(ys))-m,int(max(xs))+m,int(max(ys))+m
        sz=(max(1,x1-x0),max(1,y1-y0)); Q=[(x-x0,y-y0) for x,y in P]
        g=Image.linear_gradient('L').resize(sz)
        a=Image.new('RGBA',sz,rgb(c1)+(255,)); b=Image.new('RGBA',sz,rgb(c2 or c1)+(255,))
        warna=Image.composite(b,a,g)
        mask=Image.new('L',sz); ImageDraw.Draw(mask).polygon(Q,fill=255)
        lap=Image.new('RGBA',sz); lap.paste(warna,(0,0),mask)
        if tepi: ImageDraw.Draw(lap).line(Q+Q[:2],fill=rgb(tepi)+(255,),width=int(w*K3),joint='curve')
        s.im.alpha_composite(lap,(max(0,x0),max(0,y0)),(max(0,-x0),max(0,-y0)))
    def bulat(s,c,r,c1,c2=None,tepi=None,w=2.5): s.isi([pol(i/40*TAU,r,c) for i in range(40)],c1,c2,tepi,w)
    def kuas(s,pts,w0,w1,c1,c2=None,tepi=None,w=2):
        n=len(pts); kiri=[]; kanan=[]
        for i,p in enumerate(pts):
            a,b=pts[max(0,i-1)],pts[min(n-1,i+1)]; d=math.atan2(b[1]-a[1],b[0]-a[0])+math.pi/2
            r=(w0+(w1-w0)*i/(n-1))/2
            kiri.append(pol(d,r,p)); kanan.append(pol(d,-r,p))
        s.isi(kiri+kanan[::-1],c1,c2,tepi,w)
    def cincin(s,r,tebal,c1,c2,p=0):
        for i in range(120):
            a=i/120*TAU; t=.5+.5*math.sin(a*2-p*TAU)
            col='%02x%02x%02x'%tuple(int(x+(y-x)*t) for x,y in zip(rgb(c1),rgb(c2)))
            s.isi([pol(a,r-tebal/2),pol(a,r+tebal/2),pol(a+TAU/110,r+tebal/2),pol(a+TAU/110,r-tebal/2)],col)
    def kilau(s,c,u,col='ffffff'):
        if u>1.5: s.isi([pol(i*TAU/8,u if i%2==0 else u*.2,c) for i in range(8)],col)

def daun(k,c,a,L,l,c1,c2,tepi):
    u=pol(a,L,c)
    k.isi(bez(c,pol(a-.6,L*.6,c),pol(a-.25,L*l,c),u)+bez(u,pol(a+.25,L*l,c),pol(a+.6,L*.6,c),c),c1,c2,tepi)
    k.kuas(bez(c,pol(a+.08,L*.5,c),u),2,.5,tepi)
def mawar(k,c,u,luar,dalam,tepi,put=0):
    for lapis,(n,f) in enumerate([(6,1),(5,.74),(4,.5)]):
        for i in range(n):
            a=i/n*TAU+lapis*.55+put
            k.isi(bez(c,pol(a-.95,u*f*1.15,c),pol(a,u*f*1.12,c))+bez(pol(a,u*f*1.12,c),pol(a+.95,u*f*1.15,c),c),dalam if lapis%2 else luar,luar if lapis%2 else dalam,tepi)
    k.kuas([pol(i*.42+put,u*.02+i*u*.017,c) for i in range(17)],3,1,tepi)

def x_mawar(k,p):
    k.cincin(172,9,'8a5a12','ffe9a8',p)
    for s in (-1,1):
        for j in range(9):
            a=math.pi/2+s*(.55+j*.24); c=pol(a,177)
            daun(k,c,a+s*(.9 if j%2 else -.7),48-j*2,.62,'1f5c46','0c2a22','d9b45a')
        k.kuas(bez(pol(math.pi/2,190),(s*235,175),(s*238,-60),(s*150,-160)),9,1,'f4d27a','9a6a1c')
    for a,u in [(1.57,54),(2.2,39),(.94,39),(2.72,25),(.42,25),(-2.25,36),(-1.93,20)]:
        mawar(k,pol(a,184),u*(1+.03*math.sin(p*TAU+a*3)),'b30f35','ff5a72','4a0414')
def x_mata(k,p):
    for i in range(30):
        a=i/30*TAU; g=math.sin(p*TAU+i*2.3); L=56+18*(i%3)+8*g
        k.kuas(bez(pol(a,172),pol(a+.3,190+L*.3),pol(a+.05,170+L),pol(a+.3+.12*g,165+L)),30,1,'121218','000000','e8e8ee',1.6)
    k.cincin(178,32,'0a0a0e','1c1c26',p)
    for i,(a,r) in enumerate([(-2.25,30),(-.75,21),(.35,27),(1.55,18),(2.55,32),(3.4,17),(-1.5,15)]):
        c=pol(a,193); h=r*.62*min(1,.12+2*abs(math.sin((p+i*.29)*math.pi)))
        rot=a+math.pi/2
        def q(x,y): return (c[0]+x*math.cos(rot)-y*math.sin(rot), c[1]+x*math.sin(rot)+y*math.cos(rot))
        atas=[q(-r+2*r*j/20,-h*math.sin(math.pi*j/20)) for j in range(21)]
        bawah=[q(r-2*r*j/20,h*math.sin(math.pi*j/20)) for j in range(21)]
        k.isi(atas+bawah,'ffffff','b9b9c4','000000',4)
        if h>r*.3:
            k.bulat(c,min(h,r*.45),'ff3348','7a0010','000000'); k.bulat(c,r*.14,'000000'); k.bulat((c[0]-r*.15,c[1]-r*.15),r*.09,'ffffff')
def x_venom(k,p):
    random.seed(9)
    for n,pj,c1,c2,t in [(38,80,'3a1466','12041f','b879ff'),(30,52,'0c0612','000000','6a2bb8'),(44,30,'000000','000000',None)]:
        for i in range(n):
            a=i/n*TAU+random.random()*.12; L=pj*(.45+.55*random.random())*(1+.22*math.sin(p*TAU+i*1.9))
            u=pol(a+.2*math.sin(p*TAU+i),172+L)
            k.kuas(bez(pol(a,170),pol(a+.12,172+L*.5),u),25,1,c1,c2,t,1.5)
            if t and i%5==0: k.bulat(pol(a+.1,184+L+9*math.sin(p*TAU+i)),4.5,c1,c2,t,1.5)
    k.cincin(170,18,'08030f','2a0d4a',p)
def x_rahang(k,p):
    g=.5-.5*math.cos(p*TAU)
    k.cincin(194,58,'5a0710','1d0205',p)
    for s,r0,n,L in [(1,165,26,27),(-1,224,30,36)]:
        for i in range(n):
            a=i/n*TAU+(.1 if s<0 else 0); l=L*(1.3 if i%4==0 else .9)+6*g
            u=pol(a+.05,r0+s*l)
            k.isi(bez(pol(a-.09,r0),pol(a-.03,r0+s*l*.6),u)+bez(u,pol(a+.07,r0+s*l*.5),pol(a+.09,r0)),'fffdf2','c9bfa4','1a0a0a',2.5)
    k.cincin(166,10,'b01b2e','6b0a18',p); k.cincin(227,13,'8f1022','e2475a',p)
def x_sayap(k,p):
    f=.07*math.sin(p*TAU)
    k.cincin(170,9,'b9d8ff','ffffff',p)
    for s in (-1,1):
        def m(a,r): return (s*math.cos(a)*r, math.sin(a)*r)
        for n,pj,c1,c2 in [(10,92,'ffffff','9fc4ff'),(9,62,'ffffff','c7b8ff'),(8,36,'ffffff','ffe9f4')]:
            for i in range(n):
                t=i/(n-1); a=1.15-1.85*t; b=a-.3-f*(1+t); u=m(b,min(250,182+pj*(.55+.45*t)))
                k.isi(bez(m(a+.14,170),m(a-.02,185+pj*.7),u)+bez(u,m(b-.12,180+pj*.3),m(a-.16,170)),c1,c2,'5f78c8',2)
    k.isi([(0,150),(22,184),(0,222),(-22,184)],'e8fbff','4aa8ff','ffffff',4)
    k.kuas([(70*math.cos(i/40*TAU),-198+17*math.sin(i/40*TAU)) for i in range(41)],9,9,'fff3bd','f0b83e')
def x_api(k,p):
    for c1,c2,H,W,geser in [('2338d8','0a1066',80,54,0),('19b8ff','1c4bf0',58,40,.37),('d9fbff','4fd8ff',34,24,.68)]:
        for i in range(19):
            a=i/19*TAU+geser; g=math.sin((p+geser)*TAU+i*2.2)
            L=H*(.75+.25*g)*(1+.35*max(0,-math.sin(a)))
            k.kuas(bez(pol(a,170),pol(a+.28,178+L*.3),pol(a-.16+.1*g,176+L*.65),pol(a+.04,170+L)),W,1,c1,c2)
    k.cincin(167,12,'ffffff','35c8ff',p)
    for i in range(14):
        q=(p+i*.618)%1
        k.kilau(pol(i*2.4,190+60*q),11*math.sin(q*math.pi),'c9f6ff')
def x_naga(k,p):
    a0=-1.15
    def titik(t): return pol(a0+t*TAU*.92,192+9*math.sin(t*19-p*TAU))
    for i in range(70,0,-1):
        t=i/70; r=26*(1-t)+6; c=titik(t); a=a0+t*TAU*.92
        if i%4==0: k.isi([pol(a-.09,r*.7,c),pol(a-.13,r+19*(1-t)+8,c),pol(a+.07,r*.7,c)],'ffd86b','e0701c','5a2a05',2)
        k.bulat(c,r,'38d6a0','07503f','03261e',2)
        k.kuas([pol(a-1.2+j*.3,r*.6,c) for j in range(9)],2.5,2.5,'bfffe6')
    h=titik(0); maju=a0-math.pi/2
    def q(x,y): return (h[0]+math.cos(maju)*x-math.sin(maju)*y, h[1]+math.sin(maju)*x+math.cos(maju)*y)
    for s in (-1,1):
        k.kuas(bez(q(-4,s*20),q(-26,s*52),q(-64,s*38)),14,1,'fff0b0','c8871c','5a2a05')
        k.kuas(bez(q(36,s*10),q(66,s*48),q(18,s*(56+8*math.sin(p*TAU)))),6,1,'ffe08a','d9901f')
    k.isi([q(x,y) for x,y in [(-22,-27),(8,-31),(30,-17),(52,-13),(58,0),(52,13),(30,17),(8,31),(-22,27),(-12,0)]],'5cf0b8','0c6a52','03261e',3)
    for s in (-1,1):
        k.bulat(q(12,s*15),7.5,'fff6a0','ffaa00','2a1400',2); k.bulat(q(14,s*15),2.8,'200800'); k.bulat(q(47,s*6),2.6,'03261e')
    c=pol(a0-.42,200); k.bulat(c,17+2*math.sin(p*TAU*2),'ffffff','ffb52e','fff2b8',3); k.bulat((c[0]-5,c[1]-6),4,'ffffff')
def x_rantai(k,p):
    for i in range(32):
        a=(i+p*2)/32*TAU; c=pol(a,181); t=a+math.pi/2; w=13 if i%2 else 4
        pts=[(c[0]+22*math.cos(j/30*TAU)*math.cos(t)-w*math.sin(j/30*TAU)*math.sin(t), c[1]+22*math.cos(j/30*TAU)*math.sin(t)+w*math.sin(j/30*TAU)*math.cos(t)) for j in range(31)]
        k.kuas(pts,11,11,'f4f6ff','5a6078','14161f',1.6)
    luar=[pol(.5+i/40*5.0,54,(0,-196)) for i in range(41)]
    dalam=bez(luar[-1],(-8,-214),(-4,-168),luar[0])
    k.isi(luar+dalam,'ffffff','8f9ac0','20243a',3)
    for x,L in [(-98,48),(0,62),(98,48)]:
        y=math.sqrt(181**2-x*x); dx=7*math.sin(p*TAU+x)
        k.kuas([(x,y),(x+dx,y+L-22)],3,3,'c8cce0')
        c=(x+dx,y+L-6)
        k.isi([(c[0],c[1]-20),(c[0]+13,c[1]),(c[0],c[1]+22),(c[0]-13,c[1])],'ff6a8a','6a0424','ffffff',3)
def telinga(k,s,g,luar,gelap,dalam,tepi):
    def m(x,y): return (s*x,y)
    u=m(166+g,-236-g)
    k.isi(bez(m(48,-160),m(82,-226),u)+bez(u,m(184,-164),m(158,-70)),luar,gelap,tepi,4)
    u2=m(150+g,-211-g)
    k.isi(bez(m(79,-164),m(105,-204),u2)+bez(u2,m(162,-156),m(143,-101)),'ffffff',dalam,tepi,2)
def pita(k,c,u,c1,c2,tepi):
    for s in (-1,1):
        k.kuas(bez(c,(c[0]+s*u*.3,c[1]+u*.6),(c[0]+s*u*.75,c[1]+u*1.2)),u*.2,u*.42,c1,c2,tepi)
        k.isi(bez(c,(c[0]+s*u,c[1]-u*1.1),(c[0]+s*u*1.35,c[1]),n=20)+bez((c[0]+s*u*1.35,c[1]),(c[0]+s*u,c[1]+u*.8),c,n=20),c1,c2,tepi,3)
    k.bulat(c,u*.28,c1,c2,tepi,3)
def x_kucing(k,p):
    g=5*max(0,math.sin(p*TAU*2))
    for s in (-1,1): telinga(k,s,g,'cdb4ff','8766d6','ff9ccc','3b2266')
    ekor=bez((60,170),(250,235),(265+14*math.sin(p*TAU),60),(202,46+14*math.sin(p*TAU)))
    k.kuas(ekor,36,22,'d8c4ff','8a68d8','3b2266',3); k.bulat(ekor[-1],11,'ffffff','eaddff','3b2266')
    k.cincin(171,22,'9877e6','f0dcff',p)
    pita(k,(-124,-124),38,'ffb3d6','f0539a','7a1c4c')
    k.kuas(bez((-124,120),(0,218),(124,120)),15,15,'ff7fb6','d62f7c','5e0f38')
    c=(9*math.sin(p*TAU),194); k.bulat(c,27,'fff2a8','e79a12','6a3c00',3)
    k.kuas([(c[0]-25,c[1]-2),(c[0]+25,c[1]-2)],5,5,'6a3c00'); k.bulat((c[0],c[1]+10),6,'3a2000')
    for s in (-1,1):
        x=s*88; y=154
        k.bulat((x,y),34,'ffffff','ded0ff','3b2266',3.5); k.bulat((x,y+8),12,'ffa6cd','f0669f')
        for dx,dy in [(-18,-9),(-6,-19),(9,-19),(20,-8)]: k.bulat((x+dx,y+dy),6,'ffa6cd','f0669f')
def x_anjing(k,p):
    g=9*math.sin(p*TAU)
    k.cincin(171,22,'e9a85a','ffe6bd',p)
    for s in (-1,1):
        def m(x,y): return (s*x,y)
        k.isi(bez(m(62,-166),m(172,-236),m(230+g,-126),m(216+g,-24))+bez(m(216+g,-24),m(190+g,6),m(154,-20),m(146,-96))+bez(m(146,-96),m(120,-140),m(62,-166)),'b9773c','6b3a17','351a08',4)
        x=s*90; y=152
        k.bulat((x,y),34,'fff6e6','edc990','6b3a17',3.5)
        for dx in (-12,7): k.kuas([(x+dx+2,y+9),(x+dx+2,y+31)],4,3,'6b3a17')
    k.kuas(bez((-126,118),(0,214),(126,118)),16,16,'3fb8ff','155fc4','06275a')
    x=8*math.sin(p*TAU); y=196
    for dx in (-30,30):
        for dy in (-10,10): k.bulat((x+dx,y+dy),15,'ffffff','dfe8f5','33486b',3)
    k.isi([(x-30,y-11),(x+30,y-11),(x+30,y+11),(x-30,y+11)],'ffffff','eef3fb')
    for dy in (-11,11): k.kuas([(x-22,y+dy),(x+22,y+dy)],3,3,'33486b')

# nama: warna cahaya, warna kilau
SEMUA={'mawar':('ff3d66','fff0c2'),'mata':('ffffff','ffffff'),'venom':('9b45ff','d9b8ff'),'rahang':('ff2038','ffd9d9'),
 'sayap':('8fc0ff','ffffff'),'api':('1c8cff','d8fbff'),'naga':('22e6a4','fff1a8'),'rantai':('a9b8ff','ffffff'),
 'kucing':('d69cff','fff0fb'),'anjing':('ffb341','fff3c4')}

# warna gelap, warna terang, bentuk partikel
TEBAL={'mawar':('7a0626','ff5a78','hati'),'mata':('000000','3a3a46','tetes'),'venom':('14042a','8a3ce0','tetes'),
 'rahang':('2a0206','d0182e','tetes'),'sayap':('7fa8ff','ffffff','bintang'),'api':('0a2ad0','5fe8ff','bintang'),
 'naga':('05503c','4cf0b0','bintang'),'rantai':('333a5c','c4ccf0','hati'),'kucing':('8a5ae0','ffc4ec','hati'),'anjing':('d9701a','ffe08a','hati')}

def gumpalan(k,nama,p):
    # aura tebal di belakang bingkai, dua lapis, meliuk
    c1,c2,_=TEBAL[nama]
    for col,n,L,W,g0 in [(c1,22,76,48,0),(c2,22,54,30,.5)]:
        for i in range(n):
            a=(i+g0)/n*TAU; g=math.sin(p*TAU+i*2.2+g0*3)
            l=L*(.75+.25*math.sin(i*4.1))+15*g
            k.kuas(bez(pol(a,160),pol(a+.3,170+l*.45),pol(a-.08+.18*g,165+l*.8),pol(a+.22+.1*g,162+l)),W,1,col,col)

def partikel(k,nama,p):
    c1,c2,jenis=TEBAL[nama]
    for i in range(14):
        q=(p+i*.618)%1; u=17*math.sin(q*math.pi)
        if u<3: continue
        c=pol(i*TAU/14+q*.5,186+52*q)
        if jenis=='hati':
            pts=[(c[0]+u*math.sin(t)**3, c[1]-u*(13*math.cos(t)-5*math.cos(2*t)-2*math.cos(3*t)-math.cos(4*t))/16) for t in [j/30*TAU for j in range(30)]]
        elif jenis=='bintang':
            pts=[pol(j*TAU/10+p*TAU/5,u if j%2==0 else u*.45,c) for j in range(10)]
        else:
            a=math.atan2(c[1],c[0])
            pts=[pol(a,u*1.6,c)]+[pol(a+1.1+j/20*(TAU-2.2),u*.65,c) for j in range(21)]
        k.isi(pts,c2,c1,'ffffff',2.5)

def bingkai(nama,p):
    glow,spark=SEMUA[nama]
    blk=Kanvas(); gumpalan(blk,nama,p)
    art=Kanvas(); globals()['x_'+nama](art,p)
    z=int(S*(1+.03*math.sin(p*TAU*2)))
    denyut=art.im.resize((z,z),Image.BICUBIC)
    o=(z-S)//2
    if o>=0: denyut=denyut.crop((o,o,o+S,o+S))
    else:
        x=Image.new('RGBA',(S,S)); x.paste(denyut,(-o,-o)); denyut=x
    # garis tepi gelap supaya bingkai menonjol dari aura
    al=denyut.getchannel('A').resize((OUT,OUT),Image.LANCZOS)
    tepi=Image.new('RGBA',(OUT,OUT),(8,6,12,0)); tepi.putalpha(al.filter(ImageFilter.MaxFilter(9)))
    atas=Kanvas(); partikel(atas,nama,p)
    for i in range(9):
        q=(p+i*.618)%1
        atas.kilau(pol(i*2.4+.5,210+(i*17)%32),22*math.sin(q*math.pi)**2,spark)
    im=blk.im.resize((OUT,OUT),Image.LANCZOS)
    im.alpha_composite(tepi)
    im.alpha_composite(denyut.resize((OUT,OUT),Image.LANCZOS))
    im.alpha_composite(atas.im.resize((OUT,OUT),Image.LANCZOS))
    kuat=.8+.2*math.sin(p*TAU*2)
    ha=im.getchannel('A').filter(ImageFilter.GaussianBlur(14)).point(lambda v:min(255,int(v*1.5*kuat)))
    halo=Image.new('RGBA',(OUT,OUT),rgb(glow)+(0,)); halo.putalpha(ha)
    halo.alpha_composite(im)
    lub=Image.new('L',(S,S),255); r=158*S/512; c=S/2
    ImageDraw.Draw(lub).ellipse((c-r,c-r,c+r,c+r),fill=0)
    # memudar halus ke tepi kanvas supaya tidak terpotong kotak
    luar=Image.new('L',(OUT,OUT),0); ImageDraw.Draw(luar).rounded_rectangle((3,3,OUT-3,OUT-3),90,fill=255)
    m=ImageChops.multiply(lub.resize((OUT,OUT),Image.LANCZOS),luar.filter(ImageFilter.GaussianBlur(3)))
    halo.putalpha(ImageChops.multiply(halo.getchannel('A'),m))
    return halo

if __name__=='__main__':
    lembar=Image.new('RGB',(1500,600),(30,30,32))
    for i,nama in enumerate(SEMUA):
        fr=[bingkai(nama,f/N) for f in range(N)]
        fr[0].save(f'public/border/x-{nama}.webp',save_all=True,append_images=fr[1:],duration=60,loop=0,quality=78,alpha_quality=75,method=5)
        o=(i%5*300,i//5*300); t=fr[7].resize((300,300),Image.LANCZOS)
        ImageDraw.Draw(lembar).ellipse((o[0]+57,o[1]+57,o[0]+243,o[1]+243),fill=(120,130,150))
        lembar.paste(t,o,t)
    lembar.save('../pratinjau.png')

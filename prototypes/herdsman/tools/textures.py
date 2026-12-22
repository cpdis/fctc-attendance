"""Tint the CC0 Poly Haven sources into the ten textures the scene uses.

Usage: python3 tools/textures.py <folder of source .webp files>   (see README for the source names)
"""
from PIL import Image,ImageFilter
import sys
from pathlib import Path
import numpy as np
from scipy import ndimage as nd
E=sys.argv[1].rstrip('/')+'/';O=str(Path(__file__).resolve().parents[1]/'textures')+'/'
L=lambda n,s=1024:np.asarray(Image.open(E+n+'.webp').convert('RGB').resize((s,s),Image.LANCZOS)).astype('float32')/255
rng=np.random.default_rng(3)
def noise(n,s):
    a=nd.gaussian_filter(rng.normal(size=(n,n)),s,mode='wrap');return (a-a.mean())/a.std()
def ramp(l,stops):
    x=np.array([a for a,_ in stops]);c=np.array([b for _,b in stops]);return np.dstack([np.interp(l,x,c[:,i]) for i in range(3)])
def save(a,n,q=80):
    Image.fromarray((np.clip(a,0,1)*255).round().astype('uint8')).save(O+n+'.webp',quality=q,method=5)
w=L('bark_willow_02');l=w.mean(2);l=(l-nd.gaussian_filter(l,60,mode='wrap'))/.16*.2+.5
p=ramp(l,[(.12,(.13,.085,.06)),(.34,(.36,.25,.175)),(.55,(.60,.505,.42)),(.8,(.80,.73,.65)),(1,(.90,.86,.80))])
o=np.clip(noise(1024,34)*.5+.1,0,1)[...,None]*.55
p=p*(1-o)+o*ramp(l,[(.1,(.10,.05,.03)),(.45,(.44,.25,.14)),(.9,(.74,.50,.33))])
save(p,'paperbark')
g=ramp(l,[(.12,(.055,.032,.026)),(.45,(.19,.115,.085)),(.75,(.36,.245,.19)),(1,(.52,.40,.33))]);save(g,'gumbark')
for a,b,s in(('bark_willow_02_n','bark_n',512),('ground_grey_n','sand_n',512),('weathered_planks_n','plank_n',512),('wood_chips_n','litter_n',512)):save(L(a,s),b,82)
s=L('ground_grey');m=s.mean((0,1));s=(s-m)*1.25+np.array([.66,.60,.525]);save(s,'sand')
c=L('wood_chips');cl=c.mean(2);cl=(cl-cl.mean())/cl.std();c=ramp(cl,[(-1.4,(.10,.07,.05)),(0,(.29,.215,.165)),(1.5,(.52,.42,.34)),(3.5,(.78,.68,.58))]);save(c,'litter')
gr=L('leafy_grass');save(gr*np.array([.86,1.02,.7]),'grass')
k=L('weathered_planks');kl=k.mean(2);kl=(kl-kl.mean())/kl.std();k=ramp(kl,[(-3,(.07,.055,.045)),(-.8,(.31,.265,.23)),(.5,(.46,.405,.36)),(2.5,(.66,.60,.55))]);save(k,'plank')

import sys; from PIL import Image, ImageEnhance
D='/home/user/mh/deb/x/usr/share/makehuman/data/'; O=sys.argv[1]
im=Image.open(D+'skins/textures/young_lightskinned_female_diffuse.png').convert('RGB'); im.resize((2048,2048)).save(O+'haut.jpg',quality=84)
import glob
Image.open(D+'eyes/materials/brown_eye.png').convert('RGB').resize((256,256)).save('/tmp/a.png'); e=ImageEnhance.Color(Image.open('/tmp/a.png')).enhance(.6); e.save(O+'auge.png')
def a(p,o,s):
    i=Image.open(p).convert('RGBA').resize(s); i.save(O+o)
a(D+'eyebrows/eyebrow001/eyebrow001.png','braue.png',(256,256)); a(D+'eyelashes/eyelashes01/eyelashes01.png','wimper.png',(256,256)); a(D+'hair/ponytail01/ponytail01_diffuse.png','haar.png',(1024,1024))
for f in ('haut.jpg','haar.png'): Image.open(O+f).convert('RGB').resize((700,700)).save('/tmp/'+f[:4]+'.png')
from PIL import ImageFilter, ImageDraw
im=Image.open(D+'skins/textures/young_lightskinned_female_diffuse.png').convert('RGB').resize((2048,2048))
k=2048/700
bl=im.resize((64,64)).resize((2048,2048),Image.BICUBIC).filter(ImageFilter.GaussianBlur(40))
m=Image.new('L',im.size,0); d=ImageDraw.Draw(m)
for x,y,r in((228,210,16),(306,210,16)): d.ellipse([(x-r)*k,(y-r)*k,(x+r)*k,(y+r)*k],fill=255)
flat=Image.new('RGB',im.size,im.resize((700,700)).getpixel((267,190)))
im.paste(flat,(0,0),m.filter(ImageFilter.GaussianBlur(10)))
d=ImageDraw.Draw(im); c=im.getpixel((300,1600))
d.rectangle([676*k,580*k,2048,2048],fill=c)
# etwas wärmer, gebräunter
im=ImageEnhance.Color(im).enhance(1.12); im=ImageEnhance.Brightness(im).enhance(.97)
# gerötete Knie/Beine angleichen (nur Körper, nicht Gesicht)
import numpy as np
L=np.asarray(im.convert('YCbCr')).astype(np.float32); lo=np.asarray(im.resize((128,128),Image.BOX).filter(ImageFilter.GaussianBlur(2.2)).resize(im.size,Image.BICUBIC).convert('YCbCr')).astype(np.float32)
x=np.arange(2048)[None,:]/k; y=np.arange(2048)[:,None]/k
w=np.clip((452-x)/14,0,1)*np.clip((590-y)/20,0,1)*np.clip((x-112+np.clip(y-325,0,1)*60)/8,0,1); ref=np.array([lo[int(150*k),int(200*k),i] for i in range(3)])
f=np.array([.45,.8,.8]); L-=w[...,None]*(lo-ref)*f
im=Image.fromarray(np.clip(L,0,255).astype(np.uint8),'YCbCr').convert('RGB')
im.resize((700,700)).save('/tmp/haut2.png')
im.save(O+'haut.jpg',quality=84)

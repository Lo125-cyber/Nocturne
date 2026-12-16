"""Rebuild 2.5D previews from the existing reference images (not real character animation).
Optional dependencies: numpy, opencv-python, FFmpeg; not required for npm run dev.
"""
from pathlib import Path
import subprocess, concurrent.futures
import cv2
import numpy as np
ROOT=Path(__file__).resolve().parents[1]/'public'/'cinematics'
W,H,FPS,SECONDS=1280,720,30,8
POLYS={
 'hanli': (800,450,[(175,450),(180,395),(201,361),(226,350),(193,337),(204,319),(230,316),(245,273),(282,227),(304,195),(344,180),(358,151),(361,103),(373,80),(392,73),(410,77),(424,93),(429,119),(434,180),(468,185),(490,205),(519,243),(547,274),(550,300),(539,322),(569,332),(586,374),(594,450)]),
 'wanglin': (800,344,[(69,344),(105,309),(129,246),(148,219),(192,214),(216,196),(253,181),(274,161),(292,108),(300,73),(295,38),(304,0),(500,0),(509,64),(503,117),(513,168),(529,212),(549,237),(600,245),(653,228),(679,245),(694,344)])
}
def render(name):
 cv2.setNumThreads(1)
 path=ROOT/name; original=cv2.imread(str(path/'poster.jpg')); oh,ow=original.shape[:2]
 sw,sh,poly=POLYS[name]; mask=np.zeros((oh,ow),np.uint8)
 cv2.fillPoly(mask,[np.array([(x*ow/sw,y*oh/sh) for x,y in poly],np.int32)],255)
 cw=min(ow,round(oh*16/9)); ch=min(oh,round(ow*9/16)); x=(ow-cw)//2;y=(oh-ch)//2
 src=cv2.resize(original[y:y+ch,x:x+cw],(W,H),interpolation=cv2.INTER_CUBIC)
 mask=cv2.resize(mask[y:y+ch,x:x+cw],(W,H),interpolation=cv2.INTER_LINEAR)
 depth=cv2.GaussianBlur(mask.astype(np.float32)/255,(0,0),15)
 xx,yy=np.meshgrid(np.arange(W,dtype=np.float32),np.arange(H,dtype=np.float32))
 nx=(xx-W/2)/(W/2);ny=(yy-H/2)/(H/2)
 edge=np.clip(1-(nx*nx+ny*ny)*.28, .58,1); atmosphere=(1-depth)*edge
 base=src.astype(np.float32)
 target=path/'intro.new.mp4'
 cmd=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-pixel_format','bgr24','-video_size',f'{W}x{H}','-framerate',str(FPS),'-i','-','-an','-vf','scale=1920:1080:flags=lanczos','-c:v','libx264','-threads','2','-preset','fast','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',str(target)]
 p=subprocess.Popen(cmd,stdin=subprocess.PIPE)
 try:
  for i in range(FPS*SECONDS):
   t=i/(FPS*SECONDS-1); ease=t*t*(3-2*t); crest=np.exp(-((t-.57)/.20)**2)
   zoom=1.045+.075*ease; lateral=np.sin(t*np.pi)*12*(1 if name=='hanli' else -1)
   mx=((xx-W/2)/zoom+W/2+lateral*(1-.76*depth)).astype(np.float32)
   my=((yy-H/2)/zoom+H/2-6*ease*(1-.65*depth)).astype(np.float32)
   frame=cv2.remap(base,mx,my,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT101)
   wave=.5+.5*np.sin(nx*5+ny*3-t*5)
   glow=(atmosphere*(.025+.095*crest)*(.45+.55*wave)).astype(np.float32)
   tint=np.array([.52,1.,.72] if name=='hanli' else [1.,.63,.80],np.float32)
   frame=frame*(.97+.035*crest)+glow[:,:,None]*tint*125
   frame*= (.90+.10*edge)[:,:,None]
   p.stdin.write(np.clip(frame,0,255).astype(np.uint8).tobytes())
  p.stdin.close(); assert p.wait()==0; target.replace(path/'intro.mp4')
 except BaseException:
  p.kill();raise
 print(name,'done',flush=True)
if __name__=='__main__':
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool: list(pool.map(render,[name for name in POLYS if name != 'hanli']))

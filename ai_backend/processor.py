"""Offline, tiled x4 inference with the exact architecture from the Colab notebook."""
from fractions import Fraction
from pathlib import Path
import json, math, os, subprocess, time
from functools import lru_cache
import cv2
import numpy as np
import torch
from .models.rrdbnet import RRDBNet

WEIGHTS = Path(__file__).parent / 'models' / 'Nocturne-VideoSR.pth'
DEVICE = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
_MODEL = None

class Cancelled(Exception): pass

def model():
    global _MODEL
    if _MODEL is None:
        if DEVICE.type == 'cpu': torch.set_num_threads(min(4, os.cpu_count() or 1))
        ck = torch.load(WEIGHTS, map_location='cpu', weights_only=True)
        net = RRDBNet()
        net.load_state_dict(ck['params'], strict=True)
        _MODEL = net.to(DEVICE).eval()
        if DEVICE.type == "cuda":
            _MODEL = _MODEL.to(memory_format=torch.channels_last).half()
    return _MODEL

def probe(path):
    data = json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_streams','-show_format','-of','json',str(path)], timeout=30))
    if not data.get('streams'): raise ValueError('Tệp không chứa video.')
    s=data['streams'][0]; w,h=int(s['width']),int(s['height'])
    rotation = next((d.get('rotation',0) for d in s.get('side_data_list',[]) if 'rotation' in d), 0)
    if abs(int(rotation)) % 180 == 90: w,h=h,w
    duration=float(s.get('duration') or data['format'].get('duration') or 0) if s.get('duration') != 'N/A' else float(data['format'].get('duration') or 0)
    fps=0
    for key in ['avg_frame_rate','r_frame_rate']:
        try: fps=float(Fraction(s.get(key,'0/1')))
        except (ValueError,ZeroDivisionError): continue
        if fps>0: break
    if not all(math.isfinite(v) and v>0 for v in [duration,fps,w,h]): raise ValueError('Thông số video không hợp lệ.')
    if w*h>7680*4320: raise ValueError('Video lớn hơn giới hạn 8K.')
    return dict(width=w,height=h,duration=duration,fps=fps)

def fit(w,h,tw,th,upscale=True):
    f=min(tw/w,th/h) if upscale else min(1,tw/w,th/h)
    return max(2,round(w*f/2)*2),max(2,round(h*f/2)*2)

@torch.inference_mode()
def enhance(rgb,net,tile=128,pad=24,check=lambda:None):
    h,w=rgb.shape[:2]
    dtype=torch.float16 if DEVICE.type=='cuda' else torch.float32
    x=torch.from_numpy(np.array(rgb,copy=True,order="C")).permute(2,0,1).unsqueeze(0).to(DEVICE,dtype=dtype)/255
    if DEVICE.type=='cuda': x=x.contiguous(memory_format=torch.channels_last)
    # Assemble uint8 on GPU: one host transfer per frame instead of one per tile.
    out=torch.empty((h*4,w*4,3),dtype=torch.uint8,device=DEVICE)
    for y in range(0,h,tile):
        for z in range(0,w,tile):
            check()
            y1,z1=min(h,y+tile),min(w,z+tile)
            a,b,c,d=max(0,y-pad),max(0,z-pad),min(h,y1+pad),min(w,z1+pad)
            p=net(x[:,:,a:c,b:d])
            p=p[0,:,(y-a)*4:(y1-a)*4,(z-b)*4:(z1-b)*4]
            out[y*4:y1*4,z*4:z1*4]=(p.float().clamp(0,1)*255).round().to(torch.uint8).permute(1,2,0)
    return out.cpu().numpy()

@lru_cache(maxsize=1)
def nvenc_available():
    try:
        test=subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-f','lavfi','-i','color=s=128x128:d=0.1:r=30','-frames:v','1','-c:v','h264_nvenc','-preset','p4','-f','null','-'],capture_output=True,timeout=15)
        return test.returncode==0
    except (OSError,subprocess.TimeoutExpired): return False

def encoding_args(use_nvenc,fast=False):
    if use_nvenc:
        return ['-c:v','h264_nvenc','-preset','p1' if fast else 'p4','-rc','vbr','-cq','20' if fast else '17','-b:v','0','-pix_fmt','yuv420p']
    return ['-c:v','libx264','-preset','ultrafast' if fast else 'veryfast','-crf','20' if fast else '17','-threads','4','-pix_fmt','yuv420p']

def make_images(output,folder,check):
    # First frame plus seek near the actual end; do not decode the full 4K clip twice.
    subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-i',str(output),'-frames:v','1','-q:v','2',str(folder/'poster.jpg')],check=True,timeout=120)
    check()
    # -update writes the most recent decoded frame to one file (last frame wins).
    subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-sseof','-0.5','-i',str(output),'-an','-update','1','-q:v','2',str(folder/'final.jpg')],check=True,timeout=120)
    for name in ('poster.jpg','final.jpg'):
        if not (folder/name).is_file(): raise RuntimeError('Không tạo được ảnh nền.')

def turbo(source,folder,start,duration,fps,count,ow,oh,info,update,check,began):
    output=folder/'intro.mp4'; tmp=folder/'encoding.mp4'
    # GPU encode and scale when supported, then CPU scale + GPU encode, then CPU fallback.
    use_gpu=nvenc_available()
    candidates=[('NVENC + CUDA scale',True,f'format=nv12,hwupload_cuda,scale_cuda={ow}:{oh}:interp_algo=bicubic,setsar=1'),('NVENC',True,f'scale={ow}:{oh}:flags=bicubic,setsar=1')] if use_gpu else []
    candidates.append(('CPU x264',False,f'scale={ow}:{oh}:flags=bicubic,setsar=1'))
    try:
        for label,gpu,filters in candidates:
            check(); tmp.unlink(missing_ok=True)
            update(stage=f'Turbo – {label}',processed=0,progress=0,encoder=label)
            # CUDA scale produces hardware frames; do not force a software pixel format.
            args=encoding_args(gpu,True)
            if 'hwupload_cuda' in filters: args=args[:-2]
            with open(folder/'encoder.log','wb') as log:
                proc=subprocess.Popen(['ffmpeg','-nostdin','-v','error','-y','-ss',str(start),'-i',str(source),'-map','0:v:0','-an','-sn','-t',str(duration),'-vf',f'fps={fps},'+filters,'-frames:v',str(count),*args,'-movflags','+faststart','-progress','pipe:1','-nostats',str(tmp)],stdout=subprocess.PIPE,stderr=log,text=True)
                try:
                    for line in proc.stdout:
                        check()
                        if line.startswith('frame='):
                            n=int(line.split('=',1)[1].strip()); elapsed=time.monotonic()-began
                            update(processed=n,progress=min(95,round(95*n/count,2)),elapsed_seconds=round(elapsed,1))
                    ret=proc.wait(timeout=30)
                finally:
                    if proc.poll() is None: proc.kill(); proc.wait()
                    proc.stdout.close()
            if ret==0 and tmp.exists() and tmp.stat().st_size>0: break
        else: raise RuntimeError('Turbo không mã hóa được video. Kiểm tra encoder.log.')
        check(); tmp.replace(output); update(stage='Đang tạo ảnh nền',progress=97)
        make_images(output,folder,check); result=probe(output)
        actual=round(result['duration']*result['fps'])
        report=dict(model=None,mode='turbo',ai_applied=False,encoder=label,device='cuda' if gpu else 'cpu',source=info,output=result,frames=actual,muted=True,frame_interpolation=False,elapsed_seconds=round(time.monotonic()-began,2))
        (folder/'report.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
        update(processed=actual,total=actual,elapsed_seconds=report['elapsed_seconds']); return report
    finally: tmp.unlink(missing_ok=True)

def process(source,folder,start,duration,resolution,fps_choice,update,check,mode="quality"):
    began=time.monotonic()
    info=probe(source)
    if start+duration>info['duration']+.12: raise ValueError('Đoạn chọn vượt quá thời lượng video.')
    duration=min(duration,info['duration']-start)
    if duration<4.85: raise ValueError('Đoạn cinematic cần ít nhất 5 giây.')
    fps=min(info['fps'],60) if fps_choice=='original' else min(info['fps'],int(fps_choice))
    fps=round(fps,6)
    count=max(1,round(duration*fps))
    w,h=fit(info['width'],info['height'],1920 if info['width']>=info['height'] else 1080,1080 if info['width']>=info['height'] else 1920,False)
    target={'1080':(1920,1080),'2k':(2560,1440),'4k':(3840,2160)}[resolution]
    if h>w: target=target[::-1]
    ow,oh=fit(info['width'],info['height'],*target)
    update(stage='Đang chuẩn bị',total=count,source=info,output_width=ow,output_height=oh,mode=mode)
    if mode=='turbo': return turbo(source,folder,start,duration,fps,count,ow,oh,info,update,check,began)
    # Quality uses the original V3.7 input cap. Fast AI trades spatial detail for throughput.
    if mode=='ai_fast':
        limit=(384,216) if w>=h else (216,384)
        w,h=fit(w,h,*limit,False)
    update(stage='Đang nạp Nocturne-VideoSR',model_input=[w,h])
    net=model(); check()
    gpu_encode=nvenc_available()
    encoder='NVENC' if gpu_encode else 'CPU x264'
    update(encoder=encoder)
    tile=192 if DEVICE.type=='cuda' else 64
    last_update=0
    tmp=folder/'encoding.mp4'; output=folder/'intro.mp4'
    dec=enc=None
    actual=0
    with open(folder/'decoder.log','wb') as dl,open(folder/'encoder.log','wb') as el:
        try:
            dec=subprocess.Popen(['ffmpeg','-nostdin','-v','error','-ss',str(start),'-i',str(source),'-map','0:v:0','-an','-sn','-t',str(duration),'-vf',f'fps={fps},scale={w}:{h}:flags=lanczos,setsar=1','-frames:v',str(count),'-pix_fmt','rgb24','-f','rawvideo','pipe:1'],stdout=subprocess.PIPE,stderr=dl)
            enc=subprocess.Popen(['ffmpeg','-nostdin','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{ow}x{oh}','-r',str(fps),'-i','pipe:0','-an',*encoding_args(gpu_encode),'-movflags','+faststart',str(tmp)],stdin=subprocess.PIPE,stderr=el)
            while actual<count:
                check(); raw=dec.stdout.read(w*h*3)
                if not raw: break
                if len(raw)!=w*h*3: raise RuntimeError('Frame nguồn bị thiếu dữ liệu.')
                im=np.frombuffer(raw,np.uint8).reshape(h,w,3)
                while True:
                    try:
                        sr=enhance(im,net,tile,24,check); break
                    except torch.cuda.OutOfMemoryError:
                        if tile<=48: raise
                        tile=next(t for t in (192,128,96,64,48) if t<tile)
                    torch.cuda.empty_cache()
                out=cv2.resize(sr,(ow,oh),interpolation=cv2.INTER_AREA if ow<=sr.shape[1] and oh<=sr.shape[0] else cv2.INTER_LANCZOS4)
                enc.stdin.write(out.tobytes()); actual+=1
                now=time.monotonic()
                if now-last_update>=.5 or actual==count:
                    elapsed=now-began
                    update(stage='AI đang phục hồi từng frame',processed=actual,total=count,progress=round(95*actual/count,2),elapsed_seconds=round(elapsed,1),eta_seconds=round(elapsed*(count-actual)/actual,1),tile=tile)
                    last_update=now
            dec.stdout.close(); ret=dec.wait(timeout=60)
            enc.stdin.close(); er=enc.wait(timeout=120)
            if ret or er or actual<1: raise RuntimeError('FFmpeg xử lý thất bại. Kiểm tra decoder.log / encoder.log.')
            check(); update(stage='Đang tạo ảnh nền',progress=97)
            tmp.replace(output)
            make_images(output,folder,check)
            result=probe(output)
            report=dict(model='Nocturne-VideoSR',mode=mode,ai_applied=True,encoder=encoder,checkpoint_step=1250,device=str(DEVICE),source=info,model_input=[w,h],output=result,frames=actual,muted=True,frame_interpolation=False,elapsed_seconds=round(time.monotonic()-began,2))
            (folder/'report.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
            update(processed=actual,total=actual,elapsed_seconds=report['elapsed_seconds'],eta_seconds=0)
            return report
        finally:
            for p in (dec,enc):
                if p is not None and p.poll() is None: p.kill(); p.wait()
            tmp.unlink(missing_ok=True)

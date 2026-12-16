"""Local-only AI job API. Run with one Uvicorn worker, bound to 127.0.0.1."""
from pathlib import Path
from threading import Lock, Thread, Event
from urllib.parse import urlsplit
from uuid import uuid4, UUID
import json, math, shutil
from fastapi import FastAPI, File, Form, UploadFile, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse
from .processor import DEVICE, WEIGHTS, process, Cancelled

app=FastAPI(title='Nocturne VideoSR',docs_url=None,redoc_url=None)
ROOT=Path(__file__).parent/'jobs'; ROOT.mkdir(exist_ok=True)
LOCK=Lock(); JOBS={}; CANCEL={}
MAX=300*1024**2

@app.middleware('http')
async def local_only(request:Request,call_next):
    host=urlsplit('//'+request.headers.get('host','')).hostname
    origin=request.headers.get('origin')
    if host not in {'localhost','127.0.0.1','::1'} or (origin and urlsplit(origin).hostname not in {'localhost','127.0.0.1','::1'}):
        return JSONResponse({'detail':'Chỉ cho phép truy cập local.'},403)
    if request.method in {'POST','DELETE'} and request.headers.get('x-nocturne-local')!='1':
        return JSONResponse({'detail':'Thiếu header local.'},403)
    try:
        if int(request.headers.get('content-length','0'))>MAX+1024**2: return JSONResponse({'detail':'Video vượt 300 MiB.'},413)
    except ValueError: return JSONResponse({'detail':'Content-Length không hợp lệ.'},400)
    return await call_next(request)

def folder_for(job_id):
    try: uid=str(UUID(job_id))
    except (ValueError,TypeError): raise HTTPException(404,'Không tìm thấy tác vụ.')
    return ROOT/uid

def state(job_id):
    with LOCK:
        if job_id in JOBS: return dict(JOBS[job_id])
    f=folder_for(job_id)/'state.json'
    if f.exists():
        s=json.loads(f.read_text(encoding='utf-8'))
        if s['status'] in ['queued','running','cancelling','uploading']: s.update(status='error',error='Backend đã dừng trong lúc xử lý. Hãy tải lại video.')
        return s
    raise HTTPException(404,'Không tìm thấy tác vụ.')

def update(job_id,**kw):
    with LOCK:
        JOBS[job_id].update(kw)
        f=ROOT/job_id/'state.json'; tmp=f.with_suffix('.tmp')
        tmp.write_text(json.dumps(JOBS[job_id],ensure_ascii=False),encoding='utf-8'); tmp.replace(f)

def worker(job_id,source,start,duration,resolution,fps,mode):
    folder=ROOT/job_id
    def check():
        if CANCEL[job_id].is_set(): raise Cancelled()
    try:
        check(); update(job_id,status='running')
        report=process(source,folder,start,duration,resolution,fps,lambda **kw:update(job_id,**kw),check,mode=mode)
        check(); update(job_id,status='done',progress=100,stage='Hoàn thành',report=report,video=f'/api/ai/jobs/{job_id}/intro.mp4',poster=f'/api/ai/jobs/{job_id}/poster.jpg',final=f'/api/ai/jobs/{job_id}/final.jpg')
    except Cancelled:
        update(job_id,status='cancelled',stage='Đã hủy')
    except Exception as exc:
        update(job_id,status='error',error=str(exc)[:600],stage='Xử lý thất bại')
    finally:
        source.unlink(missing_ok=True)
        if state(job_id)['status']!='done':
            for name in ['intro.mp4','poster.jpg','final.jpg','report.json']: (folder/name).unlink(missing_ok=True)

@app.get('/api/ai/health')
def health():
    return {'ready': WEIGHTS.is_file() and bool(shutil.which('ffmpeg')) and bool(shutil.which('ffprobe')), 'device':str(DEVICE),'weights':WEIGHTS.is_file(),'ffmpeg':bool(shutil.which('ffmpeg')),'ffprobe':bool(shutil.which('ffprobe')),'model':'Nocturne-VideoSR'}

@app.post('/api/ai/jobs',status_code=202)
def submit(video:UploadFile=File(...),start:float=Form(0),duration:float=Form(8),resolution:str=Form('4k'),fps:str=Form('original'),mode:str=Form('quality')):
    if not health()['ready']: raise HTTPException(503,'Thiếu checkpoint hoặc FFmpeg/FFprobe.')
    if not math.isfinite(start) or not math.isfinite(duration) or start<0 or not 5<=duration<=9 or resolution not in {'1080','2k','4k'} or fps not in {'original','30','24'} or mode not in {'quality','ai_fast','turbo'}: raise HTTPException(422,'Cấu hình không hợp lệ.')
    suffix=Path(video.filename or '').suffix.lower()
    if suffix not in {'.mp4','.mov','.mkv','.webm'}: raise HTTPException(415,'Định dạng video không hỗ trợ.')
    job_id=str(uuid4()); folder=ROOT/job_id
    with LOCK:
        if any(s['status'] in {'queued','running','cancelling','uploading'} for s in JOBS.values()): raise HTTPException(409,'Một video đang được xử lý. Hãy chờ hoặc hủy tác vụ đó.')
        folder.mkdir(); JOBS[job_id]={'id':job_id,'status':'uploading','progress':0,'processed':0,'total':0,'stage':'Đang lưu video','name':Path(video.filename).name}; CANCEL[job_id]=Event()
    source=folder/('source'+suffix)
    try:
        size=0
        with source.open('wb') as f:
            while chunk:=video.file.read(1024*1024):
                size+=len(chunk)
                if size>MAX: raise HTTPException(413,'Video vượt 300 MiB.')
                f.write(chunk)
        if not size: raise HTTPException(422,'Video rỗng.')
        update(job_id,status='queued',stage='Đang chờ GPU/CPU')
        Thread(target=worker,args=(job_id,source,start,duration,resolution,fps,mode),daemon=True).start()
        return state(job_id)
    except Exception:
        source.unlink(missing_ok=True); update(job_id,status='error',error='Không lưu được video.'); raise
    finally: video.file.close()

@app.get('/api/ai/jobs/{job_id}')
def status(job_id:str): return state(job_id)

@app.post('/api/ai/jobs/{job_id}/cancel')
def cancel(job_id:str):
    s=state(job_id)
    with LOCK:
        if job_id in CANCEL and JOBS[job_id]['status'] in {'queued','running','cancelling'}:
            CANCEL[job_id].set()
    return {'requested':s['status'] in {'queued','running','cancelling'}}

@app.get('/api/ai/jobs/{job_id}/{name}')
def asset(job_id:str,name:str):
    if name not in {'intro.mp4','poster.jpg','final.jpg','report.json'} or state(job_id)['status']!='done': raise HTTPException(404,'Tài nguyên chưa sẵn sàng.')
    p=folder_for(job_id)/name
    if not p.is_file(): raise HTTPException(404,'Tài nguyên không tồn tại.')
    return FileResponse(p)

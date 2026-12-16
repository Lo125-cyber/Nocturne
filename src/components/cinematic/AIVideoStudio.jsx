import { useEffect, useState } from 'react';
import { getAIHealth, getAIJob, cancelAIJob, submitAIJob } from '../../services/aiVideoApi';

const active = s => ['uploading','queued','running','cancelling'].includes(s);
export default function AIVideoStudio({file,start,duration,novelId,onApply,disabled}) {
  const storageKey = `nocturne-ai-job-${novelId}`;
  const [health,setHealth] = useState(null);
  const [job,setJob] = useState(null);
  const [resolution,setResolution] = useState('4k');
  const [fps,setFps] = useState('original');
  const [mode,setMode] = useState('quality');
  const [submitting,setSubmitting] = useState(false);
  const [error,setError] = useState('');
  const [jobId,setJobId] = useState(() => sessionStorage.getItem(storageKey));
  const refresh = () => getAIHealth().then(setHealth).catch(() => setHealth({ready:false}));
  useEffect(() => { refresh(); }, []);
  useEffect(() => {
    if (!jobId) return;
    let stopped=false, timer;
    const poll=async()=>{
      try {
        const next=await getAIJob(jobId);
        if(stopped)return;
        setJob(next); setError('');
        if(active(next.status))timer=setTimeout(poll,1000);
      } catch(e) {
        if(stopped)return;
        setError(e.message || 'Mất kết nối backend. Đang thử lại.');
        timer=setTimeout(poll,3000);
      }
    };
    poll();return()=>{stopped=true;clearTimeout(timer);};
  },[jobId]);
  const run=async()=>{
    if(!file || disabled)return;
    setSubmitting(true);setError('');
    try {
      const next=await submitAIJob({file,start,duration,resolution,fps,mode});
      sessionStorage.setItem(storageKey,next.id);setJob(next);setJobId(next.id);
    } catch(e){setError(e.message || 'Không kết nối được backend AI.');}
    finally{setSubmitting(false);}
  };
  const stop=async()=>{try{await cancelAIJob(jobId);}catch(e){setError(e.message);}};
  const clear=()=>{sessionStorage.removeItem(storageKey);setJobId(null);setJob(null);setError('');};
  const busy=submitting || active(job?.status) || (!!jobId&&!job);
  return <section className="nc-ai-panel" aria-label="AI Video Studio">
    <div className="nc-ai-heading"><div><small>NOCTURNE / VIDEO SUPER RESOLUTION</small><h3>AI Video Studio</h3></div><button type="button" className="nc-quiet" onClick={refresh}>Kiểm tra AI ↻</button></div>
    <p className="nc-studio-help">Nocturne-VideoSR · checkpoint 1250. {health?.ready ? `Backend sẵn sàng · ${health.device==='cuda'?'GPU CUDA':'CPU (rất chậm)'}` : health===null?'Đang kiểm tra backend…':'Backend chưa sẵn sàng. Kiểm tra Python, FFmpeg và chạy FastAPI.'}</p>
    <p className="nc-studio-help">AI chỉ xử lý đoạn 5–9 giây đã chọn. Video được lưu trên máy chạy backend; không gửi lên Colab hay dịch vụ bên ngoài.</p>
    <label>Chế độ xử lý<select value={mode} disabled={busy} onChange={e=>setMode(e.target.value)}><option value="quality">AI chất lượng cao – Nocturne-VideoSR</option><option value="ai_fast">AI nhanh – xử lý ảnh nhỏ hơn</option><option value="turbo">Turbo – ưu tiên tốc độ, không chạy AI</option></select></label>
    <p className="nc-studio-help">{mode==='turbo'?'Turbo hướng tới dưới 30 giây cho clip ngắn trên GPU hỗ trợ NVENC, không đảm bảo thời gian và không phục hồi chi tiết bằng AI.':mode==='ai_fast'?'Vẫn chạy Nocturne-VideoSR trên mọi frame, nhưng đầu vào tối đa 384×216 (video ngang 16:9); xuất 4K bằng nội suy bổ sung. Nhanh hơn, có thể mất chi tiết; không cam kết dưới 30 giây.':'AI xử lý mọi khung hình với trọng số đã train; có thể mất nhiều phút, dù đã tối ưu GPU.'}</p>
    <div className="nc-ai-fields"><label>Độ phân giải<select value={resolution} disabled={busy} onChange={e=>setResolution(e.target.value)}><option value="1080">Full HD</option><option value="2k">2K QHD</option><option value="4k">4K UHD</option></select></label><label>Khung hình<select value={fps} disabled={busy} onChange={e=>setFps(e.target.value)}><option value="original">Giữ FPS nguồn (tối đa 60)</option><option value="30">Tối đa 30 FPS</option><option value="24">Tối đa 24 FPS – nhanh hơn</option></select></label></div>
    <p className="nc-studio-help">Giữ tỉ lệ gốc, không crop. Video 16:9 ở chế độ 4K đạt 3840×2160; tỉ lệ khác có kích thước tương ứng. Không nội suy thêm frame.</p>
    <button type="button" className="nc-quiet nc-studio-primary" disabled={busy||disabled||!file||!health?.ready} onClick={run}>{submitting?'Đang tải video…':(mode==='turbo'?'⚡ Xử lý Turbo':'✦ Phục hồi video bằng AI')}</button>
    {jobId&&!job&&<p className="nc-studio-help">Đang khôi phục trạng thái tác vụ…</p>}
    {job&&<div className="nc-ai-result" aria-live="polite"><div className="nc-ai-status"><strong>{job.stage}</strong><span>{Math.round(job.progress||0)}%</span></div><progress max="100" value={job.progress||0}/><p className="nc-studio-help">{job.processed||0}/{job.total||0} frame {job.elapsed_seconds!=null?`· Đã chạy ${Math.round(job.elapsed_seconds)}s`:""} {active(job.status)&&job.eta_seconds>0?`· Còn khoảng ${Math.round(job.eta_seconds)}s`:""} {job.output_width?`· ${job.output_width} × ${job.output_height}`:''}</p>{active(job.status)&&<button type="button" className="nc-quiet" onClick={stop}>Hủy xử lý</button>}{job.error&&<p className="nc-studio-error" role="alert">{job.error}</p>}
    {job.status==='done'&&<><p className="nc-studio-help">{job.report.ai_applied===false?'Turbo (không AI)':job.report.mode==='ai_fast'?'AI nhanh (giảm độ phân giải đầu vào)':'AI Nocturne-VideoSR'} · {job.report.encoder||''} · {job.report.elapsed_seconds!=null?`${job.report.elapsed_seconds}s · `:''}Đầu ra: {job.report.output.width}×{job.report.output.height} · {job.report.output.fps.toFixed(2)} FPS · {job.report.frames} frame.</p><video src={job.video} poster={job.poster} controls muted playsInline preload="metadata"/><div className="nc-studio-actions"><a className="nc-quiet" href={job.video} download="intro.mp4">Tải video ↓</a><button type="button" className="nc-quiet nc-studio-primary" onClick={()=>onApply(job)}>Áp dụng &amp; phát intro ↗</button></div></>}
    {!active(job.status)&&<button type="button" className="nc-quiet nc-studio-reset" onClick={clear}>Bỏ qua kết quả / chọn tác vụ mới</button>}</div>}
    {error&&<p role="alert" className="nc-studio-error">{error}</p>}
    {error&&jobId&&!job&&<button type="button" className="nc-quiet" onClick={clear}>Xóa tham chiếu tác vụ cũ</button>}
  </section>;
}

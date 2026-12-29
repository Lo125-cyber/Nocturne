import { useEffect, useRef, useState } from 'react';
import AIVideoStudio from './AIVideoStudio';
import { AI_STUDIO_ENABLED } from '../../services/aiVideoApi';

const format = (seconds) => `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(1).padStart(4, '0')}`;

export default function ClipStudio({ onApply, onReset, custom, novelId, onApplyAI }) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState(null);
  const [url, setUrl] = useState(null);
  const [length, setLength] = useState(0);
  const [start, setStart] = useState(0);
  const [duration, setDuration] = useState(8);
  const [error, setError] = useState('');
  const preview = useRef(null);
  const seekTimer = useRef(null);
  useEffect(() => () => clearTimeout(seekTimer.current), [url, open]);
  useEffect(() => {
    if (!file) { setUrl(null); return; }
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  const choose = (event) => {
    const next = event.target.files?.[0];
    if (!next) return;
    clearTimeout(seekTimer.current);
    preview.current?.pause();
    setError(''); setLength(0); setStart(0); setDuration(8);
    if (!/\.(mp4|webm|mov|mkv)$/i.test(next.name)) {
      setError('Vui lòng chọn MP4, WebM, MOV hoặc MKV.'); setFile(null); return;
    }
    setFile(next);
  };
  const metadata = (event) => {
    const seconds = event.currentTarget.duration;
    if (!Number.isFinite(seconds) || seconds < 5) { setError('Video cần dài ít nhất 5 giây.'); setLength(0); return; }
    setLength(seconds); setDuration(Math.min(8, seconds)); setStart(0);
  };
  const seek = (value) => {
    setStart(value);
    clearTimeout(seekTimer.current);
    preview.current?.pause();
    seekTimer.current = setTimeout(() => { if (preview.current?.readyState >= 1) preview.current.currentTime = value; }, 180);
  };
  const setWindow = (seconds) => {
    setDuration(seconds); seek(Math.min(start, Math.max(0, length - seconds)));
  };
  return <section className="nc-studio" aria-label="Cinematic Studio">
    <div className="nc-studio-head"><div><small>CINEMATIC STUDIO / LOCAL</small><h2>Phân cảnh của bạn</h2><p>{custom ? `Đang dùng: ${custom.name}` : 'Thay video mẫu bằng phân cảnh MP4 của bạn.'}</p></div><button className="nc-quiet" onClick={() => setOpen(v => !v)} aria-expanded={open}>{open ? 'Thu gọn' : 'Chọn video'}</button></div>
    {open && <div className="nc-studio-panel">
      <label className="nc-file-label">Chọn video<input type="file" accept="video/*,.mp4,.webm,.mov,.mkv" onChange={choose}/></label>
      <p className="nc-studio-help">{AI_STUDIO_ENABLED ? 'Xem trước trên thiết bị. Chỉ gửi tệp tới backend local khi bạn nhấn Phục hồi video bằng AI. MP4 H.264 được khuyến nghị.' : 'Video được xem trước và phát trên thiết bị của bạn, không tải lên máy chủ. MP4 H.264 được khuyến nghị.'}</p>
      {url && <video ref={preview} key={url} src={url} controls muted playsInline preload="metadata" onLoadedMetadata={metadata} onError={() => {setError('Không đọc được video. Hãy thử MP4 H.264.');setLength(0);}}/>}
      {error && <p role="alert" className="nc-studio-error">{error}</p>}
      {length >= 5 && <>
        <div className="nc-studio-range"><label>Điểm bắt đầu <strong>{format(start)}</strong><input aria-label="Điểm bắt đầu" type="range" min="0" max={Math.max(0,length-duration)} step="0.1" value={start} onChange={e=>seek(Number(e.target.value))}/></label>
        <label>Thời lượng <strong>{duration.toFixed(1)} giây</strong><input aria-label="Thời lượng" type="range" min="5" max={Math.min(9,length)} step="0.1" value={duration} onChange={e=>setWindow(Number(e.target.value))}/></label></div>
        <p className="nc-studio-help">Đoạn phát: {format(start)} – {format(start+duration)}. Khung hình ở cuối đoạn được giữ làm nền đọc.</p>
        <div className="nc-studio-actions"><button className="nc-quiet" onClick={() => { clearTimeout(seekTimer.current); if (preview.current) {preview.current.pause(); preview.current.currentTime = Math.max(start,start+duration-.05);} }}>Xem khung hình cuối</button><button className="nc-quiet nc-studio-primary" onClick={() => {clearTimeout(seekTimer.current); preview.current?.pause(); onApply({file,start,duration});}}>Dùng video gốc (không AI) ↗</button></div>
      </>}
      {AI_STUDIO_ENABLED ? <AIVideoStudio file={file} start={start} duration={duration} novelId={novelId} onApply={onApplyAI} disabled={length < 5}/> : <p className="nc-studio-help">Chế độ video gốc đang bật. Không cần AI Backend.</p>}
    </div>}
    {custom && <button className="nc-quiet nc-studio-reset" onClick={onReset}>Khôi phục cinematic mặc định</button>}
  </section>;
}

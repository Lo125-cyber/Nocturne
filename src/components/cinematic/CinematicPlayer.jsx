import { useCallback, useEffect, useRef, useState } from 'react';
import CinematicParticles from './CinematicParticles';
import './cinematic.css';

const captureFrame = async (video, maxWidth = 1920) => {
  if (!video || video.readyState < 2 || !video.videoWidth) return null;
  try {
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, maxWidth / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    return await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.94));
  } catch { return null; }
};

export default function CinematicPlayer({ config, novel, children, onExit }) {
  const [phase, setPhase] = useState('intro');
  const [frame, setFrame] = useState(null);
  const [videoActive, setVideoActive] = useState(false);
  const [videoLoaded, setVideoLoaded] = useState(false);
  const [holdVideo, setHoldVideo] = useState(false);
  const [progress, setProgress] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const videoRef = useRef(null);
  const frameUrl = useRef(null);
  const captureGeneration = useRef(0);
  const native = (config.custom || config.nativePlayback) && !config.aiProcessed;
  useEffect(() => () => { captureGeneration.current++; if (frameUrl.current) URL.revokeObjectURL(frameUrl.current); }, []);
  const readerRef = useRef(null);
  const worldRef = useRef(null);
  const phaseRef = useRef('intro');
  const fadeTimer = useRef(null);
  const startedPlaying = useRef(false);
  const failed = useRef(false);
  const reduced = useRef(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const clipStart = config.clipStart ?? 0;

  const finish = useCallback((instant = false) => {
    if (phaseRef.current !== 'intro') return;
    phaseRef.current = instant ? 'reading' : 'fade';
    const video = videoRef.current;
    video?.pause();
    const poster = (!config.custom || config.aiProcessed) && config.finalPoster;
    const canCapture = startedPlaying.current && video?.readyState >= 2;
    setFrame(poster || null); setHoldVideo(Boolean(canCapture)); setProgress(1);
    setPhase(phaseRef.current);
    if (!poster && canCapture) {
      const generation = ++captureGeneration.current;
      captureFrame(video, Math.min(3840, Math.max(1920, window.innerWidth * window.devicePixelRatio))).then(blob => {
        if (!blob || generation !== captureGeneration.current) return;
        if (frameUrl.current) URL.revokeObjectURL(frameUrl.current);
        frameUrl.current = URL.createObjectURL(blob);
        setFrame(frameUrl.current);
      });
    }
    if (!instant) fadeTimer.current = window.setTimeout(() => {
      phaseRef.current = 'reading'; setPhase('reading');
    }, 850);
  }, [config.custom, config.aiProcessed, config.finalPoster, config.preserveDetail]);

  useEffect(() => {
    if (reduced.current) { finish(true); return; }
    const start = performance.now();
    let raf, lastTime=0, lastChange=start, lastPaint=0;
    const tick = (now) => {
      if (phaseRef.current !== 'intro') return;
      const elapsed = (now-start)/1000;
      const video = videoRef.current;
      // The effect follows the decoded media clock. Wall-clock fallback keeps the reader accessible.
      const mediaTime = startedPlaying.current && video ? Math.max(0,video.currentTime-clipStart) : 0;
      const p = startedPlaying.current ? mediaTime/config.duration : failed.current || !config.video ? elapsed/config.duration : 0;
      if (now-lastPaint >= 100) { setProgress(Math.min(1,Math.max(0,p))); lastPaint=now; }
      if(mediaTime>lastTime+.005){lastTime=mediaTime;lastChange=now;}
      if ((startedPlaying.current && mediaTime >= config.duration - .025) || ((!config.video || failed.current) && elapsed >= config.duration) || (config.video && !startedPlaying.current && elapsed >= 15) || (startedPlaying.current && now-lastChange>12000)) finish();
      else raf=requestAnimationFrame(tick);
    };
    raf=requestAnimationFrame(tick);
    const cap=window.setTimeout(() => finish(),(config.video ? 35 : config.duration)*1000);
    const onKey=event=>{if(event.key==='Escape')finish(true);};
    window.addEventListener('keydown',onKey);
    return()=>{cancelAnimationFrame(raf);clearTimeout(cap);clearTimeout(fadeTimer.current);window.removeEventListener('keydown',onKey);};
  }, [config, clipStart, finish, attempt]);

  useEffect(() => {
    if (phase === 'reading') readerRef.current?.focus({ preventScroll: true });
    if (phase !== 'reading' || reduced.current) return;
    const world=worldRef.current;
    const update=()=>world?.style.setProperty('--nc-depth',`${Math.min(24,window.scrollY*.035)}px`);
    update();window.addEventListener('scroll',update,{passive:true});
    return()=>{window.removeEventListener('scroll',update);world?.style.removeProperty('--nc-depth');};
  }, [phase]);

  const failVideo = () => { if (phaseRef.current==='intro') { failed.current=true; setVideoActive(false); } };
  const play = (video) => { if (phaseRef.current==='intro') video.play().catch(failVideo); };
  const onMetadata = (event) => {
    const video=event.currentTarget;
    if (clipStart>0) video.currentTime=Math.min(clipStart,Math.max(0,video.duration-.05));
    else play(video);
  };
  const onSeeked = (event) => { if (!startedPlaying.current) play(event.currentTarget); };
  const onVideoEnded = () => finish();
  const replay = () => {
    clearTimeout(fadeTimer.current);captureGeneration.current++;if(frameUrl.current){URL.revokeObjectURL(frameUrl.current);frameUrl.current=null;}startedPlaying.current=false;failed.current=false;
    window.scrollTo({top:0,behavior:'instant'});
    phaseRef.current='intro';setPhase('intro');setFrame(null);setVideoActive(false);setVideoLoaded(false);setHoldVideo(false);setProgress(0);
    setAttempt(n=>n+1);
  };

  return (
    <section ref={worldRef} className={`nc-world nc-phase-${phase}${(config.sourceClip && !config.custom || config.aiProcessed) ? ' nc-source-clip' : ''}${config.preserveDetail ? ' nc-preserve-detail' : ''}`} style={{'--nc-accent':config.colors[0],'--nc-position':config.position}} aria-label={`Không gian đọc ${novel.title}`}>
      <div className="nc-backdrop" aria-hidden="true">
        {(frame || config.poster) && <img className={`nc-poster ${frame ? 'nc-captured' : ''}`} src={frame || config.poster} alt="" onLoad={()=>{if(frame){setHoldVideo(false);}}}/>}
        {config.video && (phase==='intro'||holdVideo) && !reduced.current && (
          <video key={attempt} ref={videoRef} className={`nc-video ${phase==='intro'&&videoActive ? 'nc-video-visible' : holdVideo ? 'nc-held' : ''}`} src={config.video}
            muted playsInline preload="metadata" onLoadedMetadata={onMetadata} onSeeked={onSeeked} onPlaying={()=>{if(phaseRef.current==='intro'){startedPlaying.current=true;setVideoActive(true);setVideoLoaded(true);}}} onEnded={onVideoEnded} onError={failVideo}/>
        )}
        <div className="nc-vignette"/>
        {!native && <CinematicParticles key={attempt} config={config} phase={phase} progress={progress}/>}
      </div>
      {phase==='intro'&&(
        <div className="nc-intro" key={attempt}>
          <div className="nc-topline"><span>✦ NOCTURNE / CINEMATIC</span><button className="nc-quiet" onClick={()=>finish(true)}>Bỏ qua intro ↗</button></div>
          <div className="nc-intro-title"><small className="nc-stage">{progress<.32?config.stages?.[0]:progress<.72?config.stages?.[1]:config.stages?.[2]}</small><span>{config.subtitle}</span><h1>{config.title}</h1><p>{novel.title}</p></div>
          <div className="nc-intro-footer"><span>{videoLoaded?(config.aiProcessed?'AI VIDEOSR · 3D':config.custom?'VIDEO CỦA BẠN · ORIGINAL':config.sourceClip?'VIDEO PHÂN CẢNH · 3D':'CINEMATIC · 2.5D + 3D'):native?'ĐANG MỞ VIDEO…':'ẢNH THAM KHẢO · HIỆU ỨNG 3D'}</span><div className="nc-progress" role="progressbar" aria-label="Tiến độ cinematic" aria-valuenow={Math.round(progress*100)} aria-valuemin={0} aria-valuemax={100}><i style={{transform:`scaleX(${progress})`}}/></div><span>{Math.max(0,Math.ceil(config.duration*(1-progress)))}s</span></div>
        </div>
      )}
      {phase!=='intro'&&(
        <div className="nc-reading" ref={readerRef} tabIndex={-1}>
          <header className="nc-reader-bar"><button className="nc-quiet" onClick={onExit}>← Thư viện</button><span>✦ NOCTURNE</span><button className="nc-quiet" onClick={replay}>Xem lại intro ↻</button></header>
          {children}
        </div>
      )}
    </section>
  );
}

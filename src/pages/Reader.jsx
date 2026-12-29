import { useEffect, useMemo, useRef, useState } from 'react';
import ClipStudio from '../components/cinematic/ClipStudio';
import CinematicPlayer from '../components/cinematic/CinematicPlayer';
import { getCinematicConfig } from '../data/cinematicConfig';
import { getAIJob, AI_STUDIO_ENABLED } from '../services/aiVideoApi';

// Original UI-test passages, not chapters from the published novels.
const demoChapters = [
  { title: 'Chương mẫu 1 · Mở lối', text: [
    'Mây sớm trôi qua những ngọn núi xa. Ánh sáng mỏng như tơ lặng lẽ phủ xuống mặt hồ, nơi gió đưa từng gợn sóng nhỏ đi về phía chân trời.',
    'Một người lữ hành dừng chân bên bậc đá. Trước mắt là con đường quanh co dẫn vào thung lũng. Tiếng lá khẽ xào xạc, như lời mời gọi từ một thế giới chưa từng được khám phá.',
    'Người ấy hít một hơi thật sâu rồi bước tiếp. Dẫu chưa biết điều gì đang chờ ở cuối con đường, mỗi bước đi đều mở ra một lựa chọn mới.'
  ] },
  { title: 'Chương mẫu 2 · Qua màn sương', text: [
    'Khi mặt trời lên cao, màn sương bắt đầu tan. Những vệt sáng rơi qua tán cây, tạo thành những hình thù đổi thay theo nhịp gió.',
    'Ở cuối con đường, một dòng suối trong vắt chảy qua những tảng đá phủ rêu. Người lữ hành ngồi nghỉ bên bờ, lắng nghe âm thanh của nước và nhìn những đám mây chuyển động.',
    'Hành trình còn dài. Nhưng vào khoảnh khắc ấy, thế giới trở nên tĩnh lặng, và mọi điều phía trước dường như đều có thể bắt đầu.'
  ] },
];

export default function Reader({ novel, onExit }) {
  const [chapter, setChapter] = useState(0);
  const [custom, setCustom] = useState(null);
  const sequence = useRef(0);
  const storageKey = `nocturne-ai-applied-${novel.id}`;
  const makeAIClip = (job) => ({id:++sequence.current, ai:true, name:`AI · ${job.name}`, url:job.video, poster:job.poster, final:job.final, start:0, duration:job.report.output.duration});
  const config = useMemo(() => ({...getCinematicConfig(novel), ...(custom ? {
    video: custom.url, clipStart: custom.start, duration: custom.duration, custom: true,
    preserveDetail: true, sourceClip: false, ...(custom.ai ? {aiProcessed:true, poster:custom.poster, finalPoster:custom.final, effectGain:0.30} : {aiProcessed:false, poster:null, finalPoster:null}),
  } : {})}), [novel, custom]);
  useEffect(() => () => { if (custom?.url?.startsWith("blob:")) URL.revokeObjectURL(custom.url); }, [custom]);
  useEffect(() => {
    if (!AI_STUDIO_ENABLED) return;
    let stale=false;
    const id=localStorage.getItem(storageKey);
    if(id)getAIJob(id).then(job=>{if(!stale&&job.status==='done')setCustom(makeAIClip(job));}).catch(()=>{});
    return()=>{stale=true;};
  },[storageKey]);
  const applyAI = job => {
    localStorage.setItem(storageKey,job.id);
    window.scrollTo({top:0,behavior:'instant'});
    setCustom(makeAIClip(job));
  };
  const applyClip = ({file,start,duration}) => {
    window.scrollTo({top:0,behavior:'instant'});
    localStorage.removeItem(storageKey);
    setCustom({id:++sequence.current, url:URL.createObjectURL(file), name:file.name, start,duration});
  };
  const current = demoChapters[chapter];
  const changeChapter = (next) => {
    setChapter(next);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  return (
    <CinematicPlayer key={custom?.id ?? 0} config={config} novel={novel} onExit={onExit}>
      <main className="nc-reader-body">
        <span className="nc-reader-eyebrow">{novel.category} · Thư viện Nocturne</span>
        <h1>{novel.title}</h1>
        <p className="nc-reader-author">Tác giả: {novel.author}</p>
        <aside className="nc-reader-note">{novel.description}<br/><strong>Chế độ thử nghiệm:</strong> Dự án chưa có nội dung chương truyện. Hai đoạn bên dưới là văn bản tự viết để kiểm tra giao diện, không phải nội dung nguyên tác.</aside>
        <ClipStudio custom={custom} novelId={novel.id} onApply={applyClip} onApplyAI={applyAI} onReset={() => {localStorage.removeItem(storageKey);window.scrollTo({top:0,behavior:'instant'});setCustom(null);}}/>
        <article className="nc-chapter">
          <h2>{current.title}</h2>
          {current.text.map((paragraph, i) => <p key={i}>{paragraph}</p>)}
          <nav className="nc-chapter-nav" aria-label="Điều hướng chương mẫu">
            <button className="nc-quiet" disabled={chapter === 0} onClick={() => changeChapter(chapter - 1)}>← Chương trước</button>
            <span>{chapter + 1} / {demoChapters.length}</span>
            <button className="nc-quiet" disabled={chapter === demoChapters.length - 1} onClick={() => changeChapter(chapter + 1)}>Chương sau →</button>
          </nav>
        </article>
      </main>
    </CinematicPlayer>
  );
}

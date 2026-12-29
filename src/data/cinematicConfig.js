import hero from '../assets/hero.png';

const base = import.meta.env.BASE_URL;
const asset = (folder, file) => `${base}cinematics/${folder}/${file}`;

export const cinematicConfig = {
  'han-li': {
    title: 'Kiếm trận khai mở', subtitle: 'HÀN LẬP · PHÀM NHÂN TU TIÊN', duration: 7.766667,
    video: asset('hanli', 'intro.mp4'), poster: asset('hanli', 'poster.jpg'),
    finalPoster: asset('hanli', 'final.jpg'), sourceClip: true, preserveDetail: true, effectGain: 0, nativePlayback: true,
    colors: ['#8de6a1', '#f7d486', '#d8ffcd'], mode: 'converge', stages: ['Kiếm trận khai mở', 'Linh lực giao phong', 'Vòng xoáy linh lực'], position: 'center',
  },
  'wang-lin': {
    title: 'Sinh Tử Ý Cảnh', subtitle: 'VƯƠNG LÂM · SINH TỬ', duration: 8,
    video: asset('wanglin', 'intro.mp4'), poster: asset('wanglin', 'poster.jpg'),
    colors: ['#ff785d', '#79ceff', '#e9edf7'], mode: 'duality', stages: ['Sinh tử phân giới', 'Ý cảnh khai mở', 'Vạn vật quy tịch'], position: 'center 42%',
  },
  default: {
    title: 'Khai mở thiên địa', subtitle: 'NOCTURNE · VẠN GIỚI', duration: 6,
    video: null, poster: hero, colors: ['#c9a45c', '#a1bbc9', '#f3e3b5'],
    mode: 'ambient', stages: ['Khai mở', 'Vạn giới hiện thân', 'Bước vào thế giới'], position: 'center',
  },
};

export function getCinematicConfig(novel) {
  return cinematicConfig[novel.effect] ?? cinematicConfig.default;
}

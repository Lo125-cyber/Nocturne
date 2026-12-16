"""Offline Real-ESRGAN NCNN + FFmpeg workflow; no npm dependencies.
Run from any folder; see README-AI.md. Existing assets are untouched until
all output files are produced and validated. AI executable is user supplied.
"""
import argparse
import json
import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'tools/source/hanli-576p.mp4'
DEST = ROOT / 'public/cinematics/hanli'
MODEL = 'realesr-animevideov3'


def run(*cmd, cwd=None):
    print('>', subprocess.list2cmdline([str(x) for x in cmd]), flush=True)
    subprocess.run([str(x) for x in cmd], cwd=cwd, check=True)


def probe(exe, path):
    result = subprocess.check_output([exe, '-v', 'error', '-select_streams', 'v:0',
        '-show_entries', 'stream=width,height,r_frame_rate,nb_frames,duration',
        '-of', 'json', str(path)], text=True)
    return json.loads(result)['streams'][0]


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--ncnn', type=Path, required=True, help='Path to realesrgan-ncnn-vulkan.exe')
    p.add_argument('--fps', type=int, choices=[30, 60], default=60)
    p.add_argument('--tile', type=int, default=128, help='Lower to 64 if GPU memory is insufficient')
    p.add_argument('--ffmpeg', default='ffmpeg')
    p.add_argument('--ffprobe', default='ffprobe')
    args = p.parse_args()
    ncnn = args.ncnn.resolve()
    if not ncnn.is_file(): p.error('NCNN executable not found')
    models = ncnn.parent / 'models'
    # Portable releases use a scale-specific model filename for AnimeVideo-v3.
    if not list(models.glob(MODEL + '*.param')) or not list(models.glob(MODEL + '*.bin')):
        p.error('Extract the entire official archive, including its models folder.')
    for exe in (args.ffmpeg, args.ffprobe):
        if not shutil.which(exe): p.error(f'{exe} not found in PATH')
    source = probe(args.ffprobe, SOURCE)
    if (source['width'], source['height'], int(source['nb_frames'])) != (1024, 576, 255):
        p.error('Expected the included original 255-frame edit.')
    expected = int(8.5 * args.fps)
    with tempfile.TemporaryDirectory(prefix='nocturne-ai-') as temp:
        tmp = Path(temp)
        frames, enhanced, out = [tmp / name for name in ('frames','enhanced','out')]
        for folder in (frames, enhanced, out): folder.mkdir()
        ff = args.ffmpeg
        if args.fps == 60:
            # Interpolate at source resolution; separate the two edited segments
            # so no synthesized motion crosses the hard cut at 3 seconds.
            graph = ('[0:v]split=2[a][b];'
                '[a]trim=start_frame=0:end_frame=90,setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=0.15,'
                'minterpolate=fps=60:mi_mode=mci:scd=fdiff:scd_threshold=8,tpad=stop_mode=clone:stop=12,trim=end_frame=180,setpts=PTS-STARTPTS[a1];'
                '[b]trim=start_frame=90:end_frame=255,setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=0.15,'
                'minterpolate=fps=60:mi_mode=mci:scd=fdiff:scd_threshold=8,tpad=stop_mode=clone:stop=12,trim=end_frame=330,setpts=PTS-STARTPTS[b1];'
                '[a1][b1]concat=n=2:v=1:a=0,setpts=N/(60*TB),fps=60,tpad=stop_mode=clone:stop=12,trim=end_frame=510[v]')
            run(ff, '-y', '-i', SOURCE, '-filter_complex', graph, '-map', '[v]', '-an', '-frames:v', expected, '-start_number', '1', frames / 'frame%06d.png')
        else:
            run(ff, '-y', '-i', SOURCE, '-map', '0:v:0', '-an', '-frames:v', expected, '-start_number', '1', frames / 'frame%06d.png')
        names = {f.name for f in frames.glob('*.png')}
        if len(names) != expected: raise RuntimeError('Unexpected number of input frames')
        run(ncnn, '-i', frames, '-o', enhanced, '-m', models, '-n', MODEL, '-s', '4', '-t', args.tile, '-f', 'png', cwd=ncnn.parent)
        if {f.name for f in enhanced.glob('*.png')} != names:
            raise RuntimeError('AI output frames missing; existing web assets unchanged.')
        video = out / 'intro.mp4'
        run(ff, '-y', '-framerate', args.fps, '-start_number', '1', '-i', enhanced / 'frame%06d.png',
            '-vf', 'scale=3840:2160:flags=lanczos', '-an', '-c:v', 'libx264', '-preset', 'fast', '-crf', '18',
            '-profile:v', 'high', '-level:v', '5.2' if args.fps == 60 else '5.1', '-pix_fmt', 'yuv420p',
            '-movflags', '+faststart', '-frames:v', expected, video)
        result = probe(args.ffprobe, video)
        if (result['width'], result['height'], int(result['nb_frames'])) != (3840, 2160, expected) or result['r_frame_rate'] != f'{args.fps}/1' or abs(float(result['duration'])-8.5) > 0.02:
            raise RuntimeError(f'Output validation failed: {result}')
        for index, name in [(0, 'poster.jpg'), (expected-1, 'final.jpg')]:
            run(ff, '-y', '-i', video, '-vf', f'select=eq(n\\,{index})', '-frames:v', '1', '-q:v', '2', out / name)
        run(ff, '-v', 'error', '-xerror', '-i', video, '-f', 'null', '-')
        backup = ROOT / 'tools/hanli-backup'
        backup.mkdir(exist_ok=True)
        for name in ('intro.mp4', 'poster.jpg', 'final.jpg'):
            if not (backup / name).exists(): shutil.copy2(DEST / name, backup / name)
        for name in ('intro.mp4', 'poster.jpg', 'final.jpg'):
            shutil.copy2(out / name, DEST / name)
        print('Complete: AI Real-ESRGAN x4, 3840x2160,', args.fps, 'FPS, 8.5 seconds. Restart Vite.')


if __name__ == '__main__':
    main()

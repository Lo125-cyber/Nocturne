"""Install a validated Colab export without modifying React or other stories."""
import argparse, json, shutil, subprocess, tempfile, zipfile
from datetime import datetime
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
DEST=ROOT/'public/cinematics/hanli'
NAMES=('intro.mp4','poster.jpg','final.jpg','report.json')
def probe(p):
    return json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=width,height,avg_frame_rate,nb_frames,codec_name:format=duration','-of','json',str(p)],text=True))
def main():
    ap=argparse.ArgumentParser(description=__doc__); ap.add_argument('archive',type=Path); args=ap.parse_args()
    if not shutil.which('ffprobe'): ap.error('Install FFmpeg (ffprobe) and add to PATH first.')
    with tempfile.TemporaryDirectory() as d:
        temp=Path(d)
        with zipfile.ZipFile(args.archive) as z:
            for name in NAMES:
                info=z.getinfo(name)
                if info.file_size>300_000_000: raise ValueError('File too large: '+name)
                with z.open(info) as src,(temp/name).open('wb') as dest: shutil.copyfileobj(src,dest)
        p=probe(temp/'intro.mp4'); v=p['streams'][0]
        if (v['width'],v['height'],v['codec_name'],v['avg_frame_rate'],int(v['nb_frames']))!=(3840,2160,'h264','30/1',255) or abs(float(p['format']['duration'])-8.5)>.06: raise ValueError('Unexpected video: '+str(p))
        for name in NAMES[1:3]:
            s=probe(temp/name)['streams'][0]
            if (s['width'],s['height'])!=(3840,2160): raise ValueError('Not 4K: '+name)
        report=json.loads((temp/'report.json').read_text())
        if report.get('model_used') not in ('finetuned','pretrained'): raise ValueError('Unknown model')
        backup=ROOT/'tools/backups'/datetime.now().strftime('%Y%m%d-%H%M%S-%f'); backup.mkdir(parents=True)
        for name in NAMES:
            if (DEST/name).exists(): shutil.copy2(DEST/name,backup/name)
        try:
            for name in NAMES: shutil.copy2(temp/name,DEST/name)
        except BaseException:
            for name in NAMES:
                if (backup/name).exists(): shutil.copy2(backup/name,DEST/name)
                elif (DEST/name).exists(): (DEST/name).unlink()
            raise
        print('Installed model:',report['model_used'],'Training steps:',report.get('training_steps'))
        print('Backup:',backup)
if __name__=='__main__': main()

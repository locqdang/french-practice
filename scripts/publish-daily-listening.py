import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
import fcntl
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / 'listening-media'
STATE = MEDIA / '.daily'
DB = ROOT / 'scripts' / 'daily-listening-db.mjs'
VOICES = {'fr-CA-SylvieNeural', 'fr-CA-AntoineNeural', 'fr-FR-DeniseNeural', 'fr-FR-HenriNeural'}
TODAY = datetime.now(ZoneInfo('America/Toronto')).date().isoformat()


def run(args, timeout=60, **kwargs):
    return subprocess.run(args, cwd=ROOT, check=True, timeout=timeout, **kwargs)


def atomic(dest, data):
    with tempfile.NamedTemporaryFile(dir=dest.parent, delete=False) as f:
        temp = Path(f.name)
        f.write(data)
        f.flush()
        os.fsync(f.fileno())
    try:
        temp.chmod(0o644 if dest.parent == MEDIA else 0o600)
        os.replace(temp, dest)
    finally:
        temp.unlink(missing_ok=True)


def render(item, lines, scratch):
    target = MEDIA / item['audio']
    folder = scratch / item['id']
    folder.mkdir()
    if target.exists():
        checked = target
    else:
        files = []
        for i, (voice, text) in enumerate(lines):
            out = folder / f'{i}.mp3'
            for attempt in range(2):
                try:
                    run(['edge-tts', '--voice', voice, '--text', text, '--write-media', str(out)], timeout=25, capture_output=True)
                    if out.stat().st_size:
                        break
                except (subprocess.SubprocessError, OSError):
                    if attempt:
                        raise RuntimeError('French TTS failed') from None
            else:
                raise RuntimeError('French TTS emitted no audio')
            files.append(out)
        checked = files[0]
        if len(files)>1:
            playlist = folder / 'audio.txt'
            playlist.write_text(''.join(f"file '{f.name}'\n" for f in files))
            checked = folder / 'mixed.mp3'
            run(['ffmpeg','-nostdin','-v','error','-f','concat','-safe','1','-i',str(playlist),'-c:a','libmp3lame','-b:a','64k',str(checked)])
    run(['ffmpeg','-nostdin','-v','error','-xerror','-i',str(checked),'-f','null','-'])
    duration = run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(checked)],capture_output=True,text=True)
    if not 5 < float(duration.stdout) < 180:
        raise ValueError('Unexpected clip duration')
    return target, checked


def publish(args):
    STATE.mkdir(mode=0o700, exist_ok=True)
    with (STATE / 'publish.lock').open('a') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        stamp = STATE / f'{args.day}.json'
        asset_binding = STATE / f'{args.day}-voices.json'
        author = json.loads(args.author.read_text())
        pack, voices = author['pack'], author['voices']
        if set(voices)!=set(d['id'] for d in pack['drills']):
            raise ValueError('Each clip needs matching voice lines')
        for d in pack['drills']:
            lines = voices[d['id']]
            if not 1<=len(lines)<=8 or any(v not in VOICES or not 1<=len(s)<=1500 for v,s in lines):
                raise ValueError('Invalid spoken lines')
            if d['transcript']!='\n\n'.join(s for _,s in lines):
                raise ValueError('Staged transcript differs from spoken lines')
        body = (json.dumps(pack,ensure_ascii=False,sort_keys=True,indent=2)+'\n').encode()
        spoken = (json.dumps(voices,ensure_ascii=False,sort_keys=True)+'\n').encode()
        for path,data in [(stamp,body),(asset_binding,spoken)]:
            if path.exists() and path.read_bytes()!=data:
                raise ValueError('A different batch was already staged for this day')
        created = not stamp.exists()
        if created:
            atomic(stamp,body)
        try:
            with DB.open('rb') as code:
                run(['node','--input-type=module','-','validate',args.day],stdin=code)
        except Exception:
            if created:
                stamp.unlink(missing_ok=True)
            raise
        if not asset_binding.exists():
            atomic(asset_binding,spoken)
        for item in pack['drills']:
            for q in item['questions']:
                for choice in q['choices']:
                    if 'image' in choice:
                        name=choice['image']
                        dst=MEDIA/name
                        src=args.author.parent/name
                        if not dst.exists() and not src.is_file():
                            raise ValueError('Missing visual option: '+name)
                        candidate=dst if dst.exists() else src
                        if dst.exists() and src.exists() and dst.read_bytes()!=src.read_bytes():
                            raise ValueError('Image differs from previously staged asset')
                        run(['ffmpeg','-nostdin','-v','error','-xerror','-i',str(candidate),'-frames:v','1','-f','null','-'])
                        if not dst.exists(): atomic(dst,src.read_bytes())
        with tempfile.TemporaryDirectory(dir=STATE) as tmp, ThreadPoolExecutor(max_workers=4) as pool:
            pending=[pool.submit(render,item,voices[item['id']],Path(tmp)) for item in pack['drills']]
            ready=[f.result() for f in pending]
            for target,checked in ready:
                if not target.exists(): atomic(target,checked.read_bytes())
        with DB.open('rb') as code:
            if args.test_uri:
                env={**os.environ,'MONGODB_URI':args.test_uri,'MONGODB_DB':args.test_db}
                run(['node','--input-type=module','-','insert',args.day],stdin=code,env=env)
            elif args.live:
                cmd=['docker','compose','exec','-T','app','node','--env-file=/run/french-practice/runtime.env','--input-type=module','-','insert',args.day]
                run(cmd,stdin=code)
            else:
                print('Validation et médias terminés; aucune publication.')


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('author',type=Path)
    parser.add_argument('--day',default=TODAY)
    mode=parser.add_mutually_exclusive_group()
    mode.add_argument('--live',action='store_true')
    mode.add_argument('--test-uri')
    parser.add_argument('--test-db')
    args=parser.parse_args()
    args.author=args.author.resolve()
    if not re.fullmatch(r'\d{4}-\d{2}-\d{2}',args.day): parser.error('Use a Toronto ISO date')
    if args.live:
        if args.day!=TODAY: parser.error('Live publication is limited to the current Toronto date')
        source=run(['docker','inspect','--format','{{range .Mounts}}{{if eq .Destination "/app/listening-media"}}{{.Source}}:{{.RW}}{{end}}{{end}}','french-practice-app-1'],capture_output=True,text=True).stdout.strip()
        if source!=f'{MEDIA}:false':parser.error('Required read-only live media mount not active')
    if args.test_uri and (not re.fullmatch(r'mongodb://127\.0\.0\.1:[0-9]{1,5}',args.test_uri) or not re.fullmatch(r'french_practice_test_daily_[a-z0-9]+',args.test_db or '')):
        parser.error('A disposable loopback MongoDB and test database are required')
    publish(args)


if __name__=='__main__': main()

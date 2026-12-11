# Builds the spoken lines for story Acts 2 and 3 and adds them to the game.
#
#   python3 tools/voice/story_build.py <repo> <kokoro model folder> <work folder> [gen|join|all]
#
# gen : one raw Kokoro wav per line (skips lines already made), then tone and loudness matched to the Act 1 lines.
# join: per speaker, the new lines are joined with 0.25 s of silence, encoded as MP3 (mono, 44.1 kHz, 48 kbps) and added to the
#       END of sfx/story_<who>.mp3 with an ffmpeg stream copy, so every older line keeps its position. Each new line is then
#       found in the joined file, and src/story_vox.json gets its text, its [start, length] and the scenes.
# The script reads tools/voice/story_acts23.json. Run tools/check_voice.js afterwards.
#
# Voices: found by comparing the shipped Act 1 lines with every Kokoro v1.0 voice saying the same words (MFCC distance):
# Hale bf_emma, Vex af_bella, Kade bm_george at 0.82 speed, D.E.N.I.S.E. af_heart. The two new speakers are new picks.
# Tone: the Act 1 lines measure about -14 dB RMS with peaks just under full scale, a low cut near 150 Hz and a 3 dB lift round 3 kHz.
import sys, os, json, subprocess, numpy as np, soundfile as sf

repo, model, work = sys.argv[1], sys.argv[2], sys.argv[3]
step = sys.argv[4] if len(sys.argv) > 4 else 'all'
VOICES = {
    'denise': ('af_heart', 1.0, 'en-us'),
    'hale': ('bf_emma', 1.0, 'en-gb'),
    'vex': ('af_bella', 1.0, 'en-us'),
    'kade': ('bm_george', 0.82, 'en-gb'),
    'arden': ('af_sarah', 0.95, 'en-us'),
    'vera': ('af_kore', 0.92, 'en-us'),
}
SR, GAP, TARGET_RMS, PEAK = 44100, 0.25, -14.2, 0.94
S = json.load(open(repo + '/tools/voice/story_acts23.json'))
os.makedirs(work + '/raw', exist_ok=True); os.makedirs(work + '/proc', exist_ok=True)

# every line, in script order: (who, key, text shown, text spoken)
LINES = []
for ch in sorted(S['chapters'], key=int):
    for part in ('start', 'mid', 'end'):
        for n, l in enumerate(S['chapters'][ch].get(part, [])):
            LINES.append((l[0], f'c{ch}{part[0]}{n}', l[1], l[2] if len(l) > 2 else l[1], ch, part))

def run(*a): subprocess.run(a, check=True)
def active(x, th=0.006):
    e = np.abs(x) > th * max(1e-9, np.abs(x).max()); i = int(np.argmax(e)); j = len(e) - int(np.argmax(e[::-1])); return i, j
def db(v): return 20 * np.log10(max(v, 1e-9))

def gen():
    from kokoro_onnx import Kokoro
    k = Kokoro(model + '/kokoro-v1.0.onnx', model + '/voices-v1.0.bin')
    for who, key, txt, spoken, ch, part in LINES:
        raw, out = f'{work}/raw/{who}_{key}.wav', f'{work}/proc/{who}_{key}.wav'
        if not os.path.exists(raw):
            v, sp, lang = VOICES[who]; a, sr = k.create(spoken, voice=v, speed=sp, lang=lang); sf.write(raw, a, sr)
        tmp = f'{work}/proc/_t.wav'
        run('ffmpeg', '-v', 'error', '-y', '-i', raw, '-af', 'aresample=44100,highpass=f=150,equalizer=f=3200:t=q:w=0.7:g=3,acompressor=threshold=-24dB:ratio=3:attack=4:release=80:makeup=1', '-ac', '1', '-ar', str(SR), tmp)
        x, _ = sf.read(tmp); i, j = active(x); x = x[i:j]
        # loudness: bring the spoken part to the target, soft-limit the few peaks that pass the ceiling, and check again
        for _ in range(3):
            g = 10 ** ((TARGET_RMS - db(np.sqrt((x ** 2).mean()))) / 20); x = x * g
            over = np.abs(x) > PEAK * 0.8
            x[over] = np.sign(x[over]) * (PEAK * 0.8 + (PEAK * 0.2) * np.tanh((np.abs(x[over]) - PEAK * 0.8) / (PEAK * 0.2)))
        fade = int(SR * 0.004); x[:fade] *= np.linspace(0, 1, fade); x[-fade:] *= np.linspace(1, 0, fade)
        sf.write(out, x, SR, subtype='PCM_16')
        print(key, who, round(len(x) / SR, 2), 's rms', round(db(np.sqrt((x ** 2).mean())), 1), 'peak', round(db(np.abs(x).max()), 1), flush=True)

def decode(path):
    run('ffmpeg', '-v', 'error', '-y', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), work + '/_d.f32')
    return np.fromfile(work + '/_d.f32', dtype=np.float32)

def join():
    V = json.load(open(repo + '/src/story_vox.json'))
    for who, c in S['cast'].items(): V['cast'][who] = c
    for who in VOICES:
        mine = [l for l in LINES if l[0] == who]
        if not mine: continue
        spk = V['spk'].setdefault(who, {'t': {}, 'i': {}})
        if all(l[1] in spk['i'] for l in mine): print(who, 'already in the sprite'); continue
        # the new block: silence, line, silence, line, ... silence
        gap = np.zeros(int(SR * GAP)); parts = [gap]; starts = []; pos = len(gap)
        for l in mine:
            x, _ = sf.read(f'{work}/proc/{who}_{l[1]}.wav'); starts.append((pos, len(x))); parts += [x, gap]; pos += len(x) + len(gap)
        sf.write(f'{work}/new_{who}.wav', np.concatenate(parts), SR, subtype='PCM_16')
        run('ffmpeg', '-v', 'error', '-y', '-i', f'{work}/new_{who}.wav', '-c:a', 'libmp3lame', '-b:a', '48k', '-ar', str(SR), '-ac', '1', f'{work}/new_{who}.mp3')
        old = f'{repo}/sfx/story_{who}.mp3'; out = f'{work}/story_{who}.mp3'
        if os.path.exists(old):
            open(work + '/list.txt', 'w').write(f"file '{os.path.abspath(old)}'\nfile '{os.path.abspath(work)}/new_{who}.mp3'\n")
            run('ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', work + '/list.txt', '-c', 'copy', out)
            a = decode(old); b = decode(out); n = len(a) - SR // 2
            # the old lines must sit exactly where they were
            assert np.abs(a[:n] - b[:n]).max() < 2e-3, f'{who}: old lines moved or changed'
            base = len(a)
        else:
            run('cp', f'{work}/new_{who}.mp3', out); b = decode(out); base = 0
        # find each new line in the joined file (cross-correlation round where it should be)
        for l, (p, n) in zip(mine, starts):
            x, _ = sf.read(f'{work}/proc/{who}_{l[1]}.wav'); x = x.astype(np.float32)
            lo = max(0, base + p - int(SR * 0.2)); seg = b[lo:lo + n + int(SR * 0.4)]
            m = min(len(x), SR)  # the first second is plenty to place it
            cc = np.correlate(seg[:m + int(SR * 0.4)], x[:m], 'valid'); at = lo + int(np.argmax(cc))
            off, dur = round(at / SR - 0.035, 3), round(n / SR + 0.07, 3)  # 35 ms of quiet each side: an MP3 smears a little sound ahead of a start
            assert off + dur < len(b) / SR, f'{who} {l[1]} runs past the end'
            spk['t'][l[1]] = [l[2]]; spk['i'][l[1]] = [[off, dur]]
        run('cp', out, old)
        print(who, len(mine), 'lines added; sprite is now', round(len(b) / SR, 1), 's', flush=True)
    for who, key, txt, spoken, ch, part in LINES:
        sc = V['scenes'].setdefault(ch, {}); sc.setdefault(part, [])
        if [who, key] not in sc[part]: sc[part].append([who, key])
    json.dump(V, open(repo + '/src/story_vox.json', 'w'), separators=(',', ':'), ensure_ascii=False)
    print('story_vox.json written:', sum(len(v['i']) for v in V['spk'].values()), 'lines in all')

if step in ('gen', 'all'): gen()
if step in ('join', 'all'): join()

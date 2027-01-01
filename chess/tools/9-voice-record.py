"""Records the sentences in voice.json with the Kokoro voice. rec.py <part> <parts> <out>"""
import json, os, re, subprocess, sys
os.environ["OMP_NUM_THREADS"]="1"
import numpy as np, onnxruntime as ort
from kokoro_onnx import Kokoro
part, parts, out = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
o = ort.SessionOptions(); o.intra_op_num_threads = 1; o.inter_op_num_threads = 1
k = Kokoro.from_session(ort.InferenceSession("model/kokoro-v1.0.onnx", o, providers=["CPUExecutionProvider"]), "model/voices-v1.0.bin")
R, H = 24000, 240
def rms(x): return np.sqrt(np.mean(x[:len(x)//H*H].reshape(-1, H)**2, axis=1) + 1e-12)
def trim(x):
    v = np.where(rms(x) > 0.008)[0]
    return x[max(0, v[0]*H-480):min(len(x), (v[-1]+1)*H+960)]
def gaps(x):
    q = rms(x) < 0.008; r=[]; s=None
    for i, b in enumerate(list(q)+[False]):
        if b and s is None: s=i
        if not b and s is not None:
            if s > 0 and i < len(q): r.append((i-s, s, i))
            s=None
    return r
log=[]
for i, (key, text, g) in enumerate(json.load(open("work/voice.json"))):
    f = f"{out}/{key}.mp3"
    if i % parts != part or os.path.exists(f): continue
    # Very short sentences sound clipped alone, so they are spoken with a second sentence that is then cut off.
    short = len(text) < 36
    # The a-file is the letter, not the word "a": give its sound.
    full = k.tokenizer.phonemize(text + (" Now look at the whole board." if short else ""), "en-us")
    if text.startswith("A pawn takes"): full = re.sub(r"^ɐ", "ˈeɪ", full)
    x, _ = k.create(full, voice="af_heart", speed=1.0, lang="en-us", is_phonemes=True)
    x = np.asarray(x).flatten()
    if short:
        x = trim(x); gs = [y for y in gaps(x) if y[1]*H > 0.35*R]; best = max(gs) if gs else (0,0,0)
        if best[0] < 12: log.append((text, "gap", best)); x = trim(np.asarray(k.create(text, voice="af_heart", speed=1.0, lang="en-us")[0]).flatten())
        else: x = x[:best[1]*H]
    x = trim(x); loud = np.sqrt(np.mean(x[np.abs(x) > 0.01]**2)); x = x * min(0.11/loud, 0.97/np.max(np.abs(x)))
    n = 240; x[:n] *= np.linspace(0,1,n); x[-n:] *= np.linspace(1,0,n)
    sec = len(x)/R; x = np.concatenate([x, np.zeros(int(0.22*R))])
    if not 0.045 < sec/len(text) < 0.13: log.append((text, "pace", round(sec/len(text),3)))
    subprocess.run(["ffmpeg","-loglevel","error","-y","-f","f32le","-ar","24000","-ac","1","-i","-","-c:a","libmp3lame","-b:a","32k","-reservoir","0","-write_xing","0","-id3v2_version","0","-map_metadata","-1",f+".tmp.mp3"], input=x.astype("<f4").tobytes(), check=True)
    os.rename(f+".tmp.mp3", f)
json.dump(log, open(f"{out}/../log{part}.json","w"))
print("done", part, len(log))

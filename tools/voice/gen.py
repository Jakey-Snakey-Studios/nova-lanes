import sys, json, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
k = Kokoro(sys.argv[3] + '/kokoro-v1.0.onnx', sys.argv[3] + '/voices-v1.0.bin')  # folder holding the Kokoro v1.0 model files
lines = json.load(open(sys.argv[1])); speed = float(sys.argv[2])  # usage: gen.py lines.json 1.0 <model folder>
for key, text in lines.items():
    a, sr = k.create(text, voice='af_heart', speed=speed, lang='en-us')
    sf.write(f'raw_{key}.wav', a, sr); print(key, sr, round(len(a) / sr, 3))

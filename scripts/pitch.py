"""Median voice pitch (Hz) of audio files, to check voices without ears: adult men ~85-155 Hz, women ~165-255 Hz.
Decodes with macOS afconvert. Usage: python scripts/pitch.py a.mp3 b.mp3 ..."""
import subprocess, sys, tempfile, wave
import numpy as np

def pitch(path: str) -> float:
    with tempfile.NamedTemporaryFile(suffix='.wav') as t:
        subprocess.run(['afconvert', '-f', 'WAVE', '-d', 'LEI16@16000', '-c', '1', path, t.name], check=True)
        w = wave.open(t.name); x = np.frombuffer(w.readframes(w.getnframes()), np.int16) / 32768
    f0, n = [], 640  # 40 ms frames
    for i in range(0, len(x) - n, n // 2):
        fr = x[i:i + n] - x[i:i + n].mean()
        if np.sqrt((fr ** 2).mean()) < 0.02: continue  # silence
        ac = np.correlate(fr, fr, 'full')[n - 1:]
        lo, hi = 16000 // 400, 16000 // 70  # 70-400 Hz
        k = lo + ac[lo:hi].argmax()
        if ac[k] > 0.5 * ac[0]: f0.append(16000 / k)  # clearly voiced only
    return float(np.median(f0)) if f0 else 0.0

if __name__ == '__main__':
    for p in sys.argv[1:]: print(f'{pitch(p):6.0f} Hz  {p}')

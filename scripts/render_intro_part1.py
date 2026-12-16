"""
Renders Part 1 (first 10.00 seconds) of the CHAI EMPIRE cinematic opening intro:
- 1920x1080 (16:9), H.264 High Profile, exact 10.00s duration
- Synchronized 48kHz stereo soundtrack (street ambience, birds, scooters/auto,
  boiling tea, pouring chai, and swelling South Indian instrumental score)

Usage:
  python scripts/render_intro_part1.py --keyframes-only   # Fast visual inspection of 7 key timestamps
  python scripts/render_intro_part1.py --fps 30           # Full 10.00s 1920x1080 MP4 render (300 frames)
  python scripts/render_intro_part1.py --fps 60           # Full 10.00s 1920x1080 60fps MP4 render (600 frames)
"""

import argparse
import io
import math
import os
import subprocess
import sys
import time
import urllib.request
import wave
from pathlib import Path

import av
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

SAMPLE_RATE = 48000
DURATION_SEC = 10.0
WIDTH = 1920
HEIGHT = 1080


def smoothstep(edge0: float, edge1: float, x: np.ndarray | float) -> np.ndarray | float:
    t = np.clip((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def one_pole_lowpass(x: np.ndarray, cutoff_hz: float, sr: int = SAMPLE_RATE) -> np.ndarray:
    rc = 1.0 / (2.0 * math.pi * cutoff_hz)
    dt = 1.0 / sr
    alpha = dt / (rc + dt)
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc += alpha * (x[i] - acc)
        y[i] = acc
    return y


def biquad_bandpass(x: np.ndarray, center_hz: float, q: float, sr: int = SAMPLE_RATE) -> np.ndarray:
    w0 = 2.0 * math.pi * center_hz / sr
    alpha = math.sin(w0) / (2.0 * q)
    cos_w0 = math.cos(w0)
    b0 = alpha
    b1 = 0.0
    b2 = -alpha
    a0 = 1.0 + alpha
    a1 = -2.0 * cos_w0
    a2 = 1.0 - alpha

    b0 /= a0
    b1 /= a0
    b2 /= a0
    a1 /= a0
    a2 /= a0

    y = np.zeros_like(x)
    x1 = x2 = y1 = y2 = 0.0
    for i in range(len(x)):
        xi = float(x[i])
        yi = b0 * xi + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
        x2, x1 = x1, xi
        y2, y1 = y1, yi
        y[i] = yi
    return y


def karplus_strong(freq_hz: float, dur_sec: float, brightness: float = 0.48, sr: int = SAMPLE_RATE) -> np.ndarray:
    n = int(dur_sec * sr)
    period = max(2, int(round(sr / freq_hz)))
    rng = np.random.default_rng(int(freq_hz * 100))
    buf = rng.uniform(-1.0, 1.0, period).astype(np.float64)
    # Soften initial pluck transient for warm sitar/veena tone
    buf = np.convolve(buf, np.array([0.25, 0.5, 0.25]), mode="same")
    out = np.zeros(n, dtype=np.float64)
    decay = 0.9965
    for i in range(n):
        idx = i % period
        nxt = (idx + 1) % period
        val = decay * (brightness * buf[idx] + (1.0 - brightness) * buf[nxt])
        buf[idx] = val
        out[i] = val
    fade_in = np.minimum(1.0, np.arange(n) / (0.008 * sr))
    fade_out = np.minimum(1.0, (n - np.arange(n)) / (0.08 * sr))
    return out * fade_in * fade_out


def synthesize_audio(wav_path: Path) -> np.ndarray:
    n = int(DURATION_SEC * SAMPLE_RATE)
    t = np.arange(n, dtype=np.float64) / SAMPLE_RATE
    rng = np.random.default_rng(42)

    left = np.zeros(n, dtype=np.float64)
    right = np.zeros(n, dtype=np.float64)

    def add_mono(sig: np.ndarray, pan: float = 0.0, gain: float = 1.0) -> None:
        # Equal-power stereo pan (-1 left .. +1 right)
        angle = (np.clip(pan, -1.0, 1.0) + 1.0) * (math.pi / 4.0)
        left[:] += sig * (math.cos(angle) * gain)
        right[:] += sig * (math.sin(angle) * gain)

    def add_segment(start_s: float, sig: np.ndarray, pan: float = 0.0, gain: float = 1.0) -> None:
        i0 = int(start_s * SAMPLE_RATE)
        if i0 >= n:
            return
        i1 = min(n, i0 + len(sig))
        seg = sig[: i1 - i0]
        angle = (np.clip(pan, -1.0, 1.0) + 1.0) * (math.pi / 4.0)
        left[i0:i1] += seg * (math.cos(angle) * gain)
        right[i0:i1] += seg * (math.sin(angle) * gain)

    # 1. Soft Indian Morning Street Ambience (0.0s -> 4.5s, fading gently inside shop)
    pink = rng.normal(0.0, 1.0, n)
    breeze_l = one_pole_lowpass(pink, 380.0)
    breeze_r = one_pole_lowpass(np.roll(pink, 173), 360.0)
    amb_env = (1.0 - smoothstep(2.6, 5.2, t)) * smoothstep(0.0, 0.35, t)
    left += breeze_l * amb_env * 0.14
    right += breeze_r * amb_env * 0.14

    # Distant Indian Koel & Morning Sparrow calls (0.2s -> 3.4s)
    koel_calls = [(0.35, 760.0, -0.45), (1.35, 810.0, 0.38), (2.25, 855.0, -0.25)]
    for start_t, base_f, pan in koel_calls:
        dur = 0.42
        m = int(dur * SAMPLE_RATE)
        kt = np.arange(m) / SAMPLE_RATE
        # Rising melodic "ku-oo" glide
        freq = base_f * (1.0 + 0.34 * smoothstep(0.05, 0.34, kt))
        phase = 2.0 * math.pi * np.cumsum(freq) / SAMPLE_RATE
        env = np.sin(math.pi * (kt / dur)) ** 1.3
        call = (np.sin(phase) + 0.22 * np.sin(2.0 * phase)) * env
        add_segment(start_t, call, pan=pan, gain=0.055)
        add_segment(start_t + 0.12, call * 0.35, pan=-pan * 0.5, gain=0.04)  # gentle morning street echo

    for start_t, pan in [(0.75, 0.55), (1.05, 0.6), (1.85, -0.62), (2.7, 0.3)]:
        dur = 0.11
        m = int(dur * SAMPLE_RATE)
        ct = np.arange(m) / SAMPLE_RATE
        f_chirp = 2900.0 + 1100.0 * np.sin(2.0 * math.pi * 18.0 * ct)
        chirp = np.sin(2.0 * math.pi * np.cumsum(f_chirp) / SAMPLE_RATE) * (np.sin(math.pi * ct / dur) ** 1.5)
        add_segment(start_t, chirp, pan=pan, gain=0.028)

    # 2. Auto-Rickshaw purr & Scooter pass-bys (0.4s -> 3.5s)
    # Auto-rickshaw cruising L -> R
    auto_env = smoothstep(0.2, 1.1, t) * (1.0 - smoothstep(2.4, 3.7, t))
    auto_pan = np.linspace(-0.75, 0.65, n)
    auto_f = 54.0 + 8.0 * smoothstep(0.4, 2.2, t) - 6.0 * smoothstep(2.2, 3.6, t)
    auto_ph = 2.0 * math.pi * np.cumsum(auto_f) / SAMPLE_RATE
    auto_raw = (np.sin(auto_ph) + 0.55 * np.sin(2.0 * auto_ph) + 0.3 * np.sin(3.0 * auto_ph))
    auto_raw = one_pole_lowpass(auto_raw + rng.normal(0, 0.12, n), 320.0) * auto_env * 0.085
    for idx_pan, pan_fn in [(left, np.cos((auto_pan + 1.0) * math.pi / 4.0)), (right, np.sin((auto_pan + 1.0) * math.pi / 4.0))]:
        idx_pan[:] += auto_raw * pan_fn

    # Scooter pass-by R -> L around 1.1s..2.8s
    sc_env = smoothstep(0.9, 1.65, t) * (1.0 - smoothstep(2.1, 3.0, t))
    sc_doppler = 1.08 - 0.16 * smoothstep(1.4, 2.3, t)
    sc_ph = 2.0 * math.pi * np.cumsum(112.0 * sc_doppler) / SAMPLE_RATE
    sc_sig = one_pole_lowpass(np.sin(sc_ph) + 0.4 * np.sin(2.0 * sc_ph), 550.0) * sc_env * 0.055
    sc_pan = np.linspace(0.8, -0.8, n)
    left += sc_sig * np.cos((sc_pan + 1.0) * math.pi / 4.0)
    right += sc_sig * np.sin((sc_pan + 1.0) * math.pi / 4.0)

    # 3. Gas Stove Flame & Boiling Milk-Tea Simmer (2.7s -> 6.3s)
    stove_env = smoothstep(2.7, 3.3, t) * (1.0 - smoothstep(5.75, 6.25, t))
    flame_noise = biquad_bandpass(rng.normal(0.0, 1.0, n), 680.0, 0.8)
    add_mono(flame_noise * stove_env, pan=-0.12, gain=0.11)

    # Realistic boiling tea bubbles (2.9s -> 6.1s)
    boil_sig = np.zeros(n, dtype=np.float64)
    for k in range(110):
        bt = 2.85 + k * 0.029 + rng.uniform(-0.01, 0.01)
        if bt >= 6.05:
            break
        bdur = rng.uniform(0.022, 0.045)
        bm = int(bdur * SAMPLE_RATE)
        b_t = np.arange(bm) / SAMPLE_RATE
        f0 = rng.uniform(240.0, 520.0)
        bf = f0 * (1.0 + 0.8 * (b_t / bdur))
        pop = np.sin(2.0 * math.pi * np.cumsum(bf) / SAMPLE_RATE) * np.exp(-b_t * 65.0)
        i0 = int(bt * SAMPLE_RATE)
        i1 = min(n, i0 + bm)
        boil_sig[i0:i1] += pop[: i1 - i0] * rng.uniform(0.4, 1.0)
    boil_bed = biquad_bandpass(rng.normal(0, 1.0, n), 1350.0, 1.2) * 0.05
    add_mono((boil_sig * 0.14 + boil_bed) * stove_env, pan=0.05, gain=0.85)

    # 4. Dramatic Slow-Motion Pouring Chai Sound (5.95s -> 9.6s)
    pour_env = smoothstep(5.95, 6.35, t) * (1.0 - smoothstep(9.15, 9.65, t))
    pour_noise = rng.normal(0.0, 1.0, n)
    # Glass cavity resonance rises gently in pitch as the cutting chai glass fills!
    low_pour = biquad_bandpass(pour_noise, 520.0, 2.2)
    high_pour = biquad_bandpass(pour_noise, 1180.0, 2.4)
    fill_mix = smoothstep(6.2, 9.3, t)
    pour_tone = (low_pour * (1.0 - fill_mix * 0.65) + high_pour * (0.35 + fill_mix * 0.85))
    # Add warm liquid splash shimmer
    splash_fizz = biquad_bandpass(pour_noise, 2800.0, 1.1) * 0.28
    add_mono((pour_tone + splash_fizz) * pour_env, pan=0.14, gain=0.22)

    # 5. Gentle South Indian Instrumental Music (1.8s -> 10.0s, swelling cinematically at 8.5s -> 10.0s!)
    # Dynamic musical swell envelope: soft & intimate at 2s, warm at 5s, rising cinematically toward 10s
    music_env = smoothstep(1.8, 3.4, t) * (0.48 + 0.52 * smoothstep(5.8, 9.85, t))

    # Tanpura Drone in D (D2=73.42, A2=110.0, D3=146.83) with warm jivari overtone shimmer
    tanpura = (
        0.45 * np.sin(2.0 * math.pi * 73.42 * t)
        + 0.32 * np.sin(2.0 * math.pi * 110.0 * t + 0.2 * np.sin(2.0 * math.pi * 0.4 * t))
        + 0.28 * np.sin(2.0 * math.pi * 146.83 * t)
        + 0.14 * np.sin(2.0 * math.pi * 220.0 * t)
        + 0.08 * np.sin(2.0 * math.pi * 293.66 * t)
    )
    tanpura = one_pole_lowpass(tanpura, 950.0)
    add_mono(tanpura * music_env, pan=-0.05, gain=0.12)

    # Delicate Sitar / Veena plucked notes in Raga Bhupali (D4=293.66, E4=329.63, F#4=369.99, A4=440.0, B4=493.88, D5=587.33)
    sitar_notes = [
        (2.3, 293.66, 1.6, -0.22),
        (3.15, 369.99, 1.5, 0.22),
        (3.95, 440.00, 1.8, -0.18),
        (4.85, 329.63, 1.4, 0.24),
        (5.65, 293.66, 1.6, -0.15),
        (6.45, 440.00, 1.9, 0.18),
        (7.25, 493.88, 1.8, -0.2),
        (8.05, 587.33, 2.1, 0.16),
        (8.85, 440.00, 1.8, -0.12),
        (9.35, 587.33, 2.0, 0.08),
    ]
    for st, freq, dur, pan in sitar_notes:
        pluck = karplus_strong(freq, dur, brightness=0.52)
        g_swell = 0.085 * (0.75 + 0.55 * smoothstep(6.0, 9.8, st))
        add_segment(st, pluck, pan=pan, gain=g_swell)

    # Warm Bamboo Bansuri Flute expressive morning phrases (3.4s -> 9.95s)
    bansuri_phrases = [
        (3.45, 587.33, 659.25, 1.25, 0.15),   # D5 -> E5
        (4.85, 739.99, 880.00, 1.45, -0.12),  # F#5 -> A5
        (6.55, 880.00, 987.77, 1.55, 0.12),   # A5 -> B5
        (8.15, 987.77, 1174.66, 1.85, 0.0),   # B5 -> D6 triumphant sunrise swell
    ]
    for st, f_start, f_end, dur, pan in bansuri_phrases:
        m = int(dur * SAMPLE_RATE)
        ft = np.arange(m) / SAMPLE_RATE
        glide = f_start + (f_end - f_start) * smoothstep(0.08, 0.45, ft)
        vibrato = 1.0 + 0.006 * np.sin(2.0 * math.pi * 5.2 * ft) * smoothstep(0.25, 0.7, ft)
        ph = 2.0 * math.pi * np.cumsum(glide * vibrato) / SAMPLE_RATE
        flute_tone = 0.78 * np.sin(ph) + 0.18 * np.sin(2.0 * ph) + 0.04 * np.sin(3.0 * ph)
        breath = biquad_bandpass(rng.normal(0, 1, m), float(f_end * 1.4), 1.8) * 0.07
        f_env = smoothstep(0.0, 0.22, ft) * (1.0 - smoothstep(dur - 0.35, dur, ft))
        gain_f = 0.095 * (0.7 + 0.75 * smoothstep(6.0, 9.5, st))
        add_segment(st, (flute_tone + breath) * f_env, pan=pan, gain=gain_f)

    # Gentle Mridangam / Tabla pulse + Warm Cinematic Swell towards 10s (5.8s -> 10.0s)
    for beat_t, pitch, g in [
        (5.9, 146.83, 0.08),
        (6.4, 220.0, 0.06),
        (6.9, 146.83, 0.09),
        (7.4, 220.0, 0.07),
        (7.9, 146.83, 0.11),
        (8.4, 220.0, 0.09),
        (8.9, 146.83, 0.14),
        (9.35, 146.83, 0.16),
        (9.65, 220.0, 0.14),
    ]:
        dm = int(0.32 * SAMPLE_RATE)
        dt_arr = np.arange(dm) / SAMPLE_RATE
        df = pitch * (1.0 + 0.35 * np.exp(-dt_arr * 28.0))
        drum = np.sin(2.0 * math.pi * np.cumsum(df) / SAMPLE_RATE) * np.exp(-dt_arr * 11.0)
        add_segment(beat_t, drum, pan=0.08, gain=g)

    # Warm orchestral string/harmonium swell in final 2.5 seconds (7.5s -> 10.0s)
    swell_env = smoothstep(7.4, 9.9, t)
    chord = (
        0.35 * np.sin(2.0 * math.pi * 146.83 * t)
        + 0.30 * np.sin(2.0 * math.pi * 220.00 * t)
        + 0.28 * np.sin(2.0 * math.pi * 293.66 * t)
        + 0.24 * np.sin(2.0 * math.pi * 369.99 * t)
        + 0.20 * np.sin(2.0 * math.pi * 440.00 * t)
        + 0.18 * np.sin(2.0 * math.pi * 587.33 * t)
    )
    chord = one_pole_lowpass(chord, 1600.0)
    left += chord * swell_env * 0.14
    right += chord * swell_env * 0.14

    # Soft mastering limiter & clean edge fades (5ms start, keep musical sustain at 10s with tiny 15ms click-guard)
    edge_in = np.minimum(1.0, np.arange(n) / (0.02 * SAMPLE_RATE))
    edge_out = np.minimum(1.0, (n - np.arange(n)) / (0.015 * SAMPLE_RATE))
    left *= edge_in * edge_out
    right *= edge_in * edge_out

    stereo = np.stack([left, right], axis=1)
    peak = float(np.max(np.abs(stereo)))
    if peak > 0.92:
        stereo *= 0.92 / peak
    # Soft tanh warmth
    stereo = np.tanh(stereo * 1.08) * 0.92

    pcm16 = np.clip(stereo * 32767.0, -32768, 32767).astype(np.int16)
    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(pcm16.tobytes())

    return stereo


def wait_for_server(url: str, timeout: float = 30.0) -> None:
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=2.0) as resp:
                if resp.status == 200:
                    return
        except Exception:
            time.sleep(0.3)
    raise RuntimeError(f"Vite server failed to become ready at {url}")


def launch_browser(playwright):
    for channel in ("msedge", "chrome"):
        try:
            return playwright.chromium.launch(
                channel=channel,
                headless=True,
                args=[
                    "--use-gl=angle",
                    "--use-angle=d3d11",
                    "--enable-webgl",
                    "--ignore-gpu-blocklist",
                    "--disable-gpu-vsync",
                ],
            )
        except Exception:
            continue
    return playwright.chromium.launch(headless=True)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--fps", type=int, default=30, help="Frames per second (30 or 60)")
    parser.add_argument("--keyframes-only", action="store_true", help="Only render keyframe PNGs for visual inspection")
    parser.add_argument("--port", type=int, default=4177)
    args = parser.parse_args()

    repo_root = Path(__file__).resolve().parent.parent
    out_dir = repo_root / "output"
    frames_dir = out_dir / "keyframes"
    out_dir.mkdir(parents=True, exist_ok=True)
    frames_dir.mkdir(parents=True, exist_ok=True)

    wav_path = out_dir / "chai_empire_intro_part1_audio.wav"
    mp4_path = out_dir / "chai_empire_intro_part1.mp4"

    print("[1/3] Synthesizing 10.00s 48kHz stereo audio...")
    stereo_audio = synthesize_audio(wav_path)
    print(f"      Saved {wav_path} ({len(stereo_audio) / SAMPLE_RATE:.2f}s)")

    # Start Vite dev server
    vite_cmd = ["npx.cmd" if os.name == "nt" else "npx", "vite", "--port", str(args.port), "--strictPort"]
    server_proc = subprocess.Popen(
        vite_cmd,
        cwd=str(repo_root),
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    try:
        url = f"http://localhost:{args.port}/?cinematic=part1"
        wait_for_server(f"http://localhost:{args.port}/")
        print(f"[2/3] Launching headless browser at {WIDTH}x{HEIGHT} -> {url}")

        with sync_playwright() as p:
            browser = launch_browser(p)
            page = browser.new_page(viewport={"width": WIDTH, "height": HEIGHT}, device_scale_factor=1)
            page.on("pageerror", lambda err: print("PAGEERROR:", err, file=sys.stderr))
            page.goto(url, wait_until="domcontentloaded")

            print("      Waiting for 3D GLB assets & textures to finish loading...")
            page.wait_for_function("() => window.__chaiIntro && window.__chaiIntro.isReady()", timeout=60000)
            # Warmup render
            page.evaluate("() => window.__chaiIntro.setTime(0.0)")
            time.sleep(0.3)

            if args.keyframes_only:
                key_ts = [0.4, 1.8, 3.4, 4.8, 6.4, 8.0, 9.7]
                for t in key_ts:
                    page.evaluate(f"() => window.__chaiIntro.setTime({t:.4f})")
                    png_path = frames_dir / f"kf_{t:04.1f}s.png"
                    page.screenshot(path=str(png_path), type="png")
                    print(f"      Captured keyframe {png_path.name}")
                browser.close()
                return

            total_frames = int(round(DURATION_SEC * args.fps))
            print(f"[3/3] Rendering {total_frames} frames @ {args.fps} fps & encoding {mp4_path}...")

            container = av.open(str(mp4_path), mode="w")
            vstream = container.add_stream("libx264", rate=args.fps)
            vstream.width = WIDTH
            vstream.height = HEIGHT
            vstream.pix_fmt = "yuv420p"
            vstream.options = {"crf": "15", "preset": "medium", "profile": "high", "movflags": "+faststart"}

            astream = container.add_stream("aac", rate=SAMPLE_RATE)
            astream.layout = "stereo"
            astream.bit_rate = 256000

            t0 = time.time()
            key_indices = {
                int(round(0.4 * args.fps)): "0.4s",
                int(round(1.8 * args.fps)): "1.8s",
                int(round(3.8 * args.fps)): "3.8s",
                int(round(5.4 * args.fps)): "5.4s",
                int(round(7.0 * args.fps)): "7.0s",
                int(round(8.6 * args.fps)): "8.6s",
                int(round(9.8 * args.fps)): "9.8s",
            }

            for idx in range(total_frames):
                t_sec = idx / args.fps
                page.evaluate(f"() => window.__chaiIntro.setTime({t_sec:.6f})")
                png_bytes = page.screenshot(type="png")
                if idx in key_indices:
                    (frames_dir / f"render_{key_indices[idx]}.png").write_bytes(png_bytes)

                img = Image.open(io.BytesIO(png_bytes)).convert("RGB")
                frame = av.VideoFrame.from_image(img)
                frame.pts = idx
                for pkt in vstream.encode(frame):
                    container.mux(pkt)

                if (idx + 1) % 30 == 0 or idx == total_frames - 1:
                    elapsed = time.time() - t0
                    rate = (idx + 1) / max(0.01, elapsed)
                    print(f"      Frame {idx + 1}/{total_frames} ({rate:.1f} fps capture)")

            # Flush video encoder
            for pkt in vstream.encode():
                container.mux(pkt)

            # Encode 48kHz stereo audio into AAC stream in 1024-sample frames
            pcm_i16 = np.clip(stereo_audio * 32767.0, -32768, 32767).astype(np.int16)
            chunk_size = 1024
            pts_audio = 0
            for start in range(0, len(pcm_i16), chunk_size):
                chunk = pcm_i16[start : start + chunk_size]
                if len(chunk) < chunk_size:
                    pad = np.zeros((chunk_size - len(chunk), 2), dtype=np.int16)
                    chunk = np.vstack([chunk, pad])
                # Planar s16p or packed s16 for PyAV AAC encoder
                aframe = av.AudioFrame.from_ndarray(chunk.T.copy(), format="s16p", layout="stereo")
                aframe.sample_rate = SAMPLE_RATE
                aframe.pts = pts_audio
                pts_audio += chunk_size
                for pkt in astream.encode(aframe):
                    container.mux(pkt)

            for pkt in astream.encode():
                container.mux(pkt)

            container.close()
            browser.close()
            print(f"DONE! Output written to {mp4_path}")
    finally:
        server_proc.terminate()
        try:
            server_proc.wait(timeout=5)
        except Exception:
            server_proc.kill()


if __name__ == "__main__":
    main()

"""Read the pitch of each syllable of each recording the game Tones would use.

Needs the tools of scripts/tones/requirements.txt, which CI does not install; tone_check.py imports
this only when a recording has to be measured.
"""

from pathlib import Path
from typing import Any

import av
import numpy as np
import parselmouth
import torch
import torchaudio

import vocab_check as V

RATE = 16000
STEP = 0.005  # seconds between pitch readings
FLOOR, CEILING = 75.0, 500.0  # Hz: the range searched for a voice
POINTS = 10  # the points a syllable's shape is kept as
QUIET = 30.0  # dB under the loudest reading: below it there is no syllable
JUMP = 5.0  # semitones from the readings around it: an octave error, not the voice


def decode(path: Path) -> np.ndarray:
    with av.open(str(path)) as file:
        resample = av.AudioResampler(format="flt", layout="mono", rate=RATE)
        parts = [
            out.to_ndarray()[0]
            for frame in file.decode(audio=0)
            for out in resample.resample(frame)
        ]
        parts += [out.to_ndarray()[0] for out in resample.resample(None)]
    return np.concatenate(parts).astype(np.float64)


class Aligner:
    """Where each syllable starts, from a local forced aligner (torchaudio MMS_FA)."""

    def __init__(self) -> None:
        torch.set_num_threads(4)
        bundle = torchaudio.pipelines.MMS_FA
        self.model = bundle.get_model()
        self.tokenizer = bundle.get_tokenizer()
        self.aligner = bundle.get_aligner()

    def starts(self, sound: np.ndarray, syllables: list[str]) -> list[float]:
        spelled = [V.syl(s)[0].replace("v", "u") for s in syllables]
        with torch.inference_mode():
            emission, _ = self.model(torch.from_numpy(sound).float()[None])
            spans = self.aligner(emission[0], self.tokenizer(spelled))
        seconds = len(sound) / RATE / emission.shape[1]
        return [span[0].start * seconds for span in spans]


def semitones(hz: np.ndarray) -> np.ndarray:
    with np.errstate(divide="ignore", invalid="ignore"):
        return np.where(hz > 0, 12 * np.log2(hz / 100), np.nan)


def praat(sound: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Times and semitones by Praat's cross-correlation; nan where there is no voice. Its
    autocorrelation loses most of a fast fall."""
    wave = parselmouth.Sound(sound, RATE)
    pitch = wave.to_pitch_cc(time_step=STEP, pitch_floor=FLOOR, pitch_ceiling=CEILING)
    times = pitch.xs()
    return times, semitones(pitch.selected_array["frequency"])


def shs(sound: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """The same by subharmonic summation, which looks at the spectrum instead of at the wave's
    repeats. It finds a pitch in noise too, so it is read only where Praat's first way hears a
    voice."""
    wave = parselmouth.Sound(sound, RATE)
    pitch = wave.to_pitch_shs(time_step=STEP, minimum_pitch=FLOOR, ceiling=CEILING)
    times = pitch.xs()
    hz = pitch.selected_array["frequency"]
    at, heard = praat(sound)
    voiced = np.interp(times, at, (~np.isnan(heard)).astype(float), left=0, right=0) > 0.5
    return times, semitones(np.where(voiced, hz, 0))


def clean(sound: np.ndarray, times: np.ndarray, pitch: np.ndarray) -> np.ndarray:
    """Without the readings in silence and the ones that jump away from their neighbours."""
    half = int(RATE * 0.02)
    centres = (times * RATE).astype(int)
    loud = np.array(
        [10 * np.log10(np.mean(sound[max(c - half, 0) : c + half] ** 2) + 1e-12) for c in centres]
    )
    pitch = np.where(loud > loud.max() - QUIET, pitch, np.nan)
    kept = pitch.copy()
    voiced = np.flatnonzero(~np.isnan(pitch))
    for n, i in enumerate(voiced):
        near = pitch[voiced[max(n - 8, 0) : n + 9]]
        if abs(pitch[i] - np.median(near)) > JUMP:
            kept[i] = np.nan
    return kept


def shape(times: np.ndarray, pitch: np.ndarray, start: float, end: float) -> dict[str, Any] | None:
    """The voiced part between two times: POINTS semitone values, how long it is, and how much of
    it had a pitch. None with too little voice to have a shape."""
    inside = (times >= start) & (times < end)
    at, value = times[inside], pitch[inside]
    voiced = ~np.isnan(value)
    if voiced.sum() < 8:
        return None
    at, value, voiced = at[voiced], value[voiced], voiced
    first, last = at[0], at[-1]
    length = last - first
    # the edges glide from and into the sounds beside them
    grid = np.linspace(first + 0.05 * length, last - 0.05 * length, POINTS)
    return {
        "points": [round(float(x), 2) for x in np.interp(grid, at, value)],
        "seconds": round(float(length), 3),
        "voiced": round(float(len(at) * STEP / max(length, STEP)), 2),
    }


def measure(sound: np.ndarray, syllables: list[str], aligner: Aligner) -> dict[str, Any]:
    starts = [0.0] + aligner.starts(sound, syllables)[1:]
    ends = starts[1:] + [len(sound) / RATE]
    found: dict[str, Any] = {"starts": [round(s, 3) for s in starts]}
    for name, track in (("praat", praat), ("shs", shs)):
        times, pitch = track(sound)
        pitch = clean(sound, times, pitch)
        found[name] = [shape(times, pitch, a, b) for a, b in zip(starts, ends, strict=True)]
        found[f"{name}_hz"] = round(float(100 * 2 ** (np.nanmedian(pitch) / 12)), 1)
    return found

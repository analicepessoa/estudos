"""Convert consecutive narration WAVs and align recognized words with the chapter.

Usage: python prepare-1984-narration.py WEEK INPUT_DIRECTORY OUTPUT_DIRECTORY MODEL_DIRECTORY
Requires locally installed PyAV and faster-whisper with a local small model.
"""
import sys, os, json, re, difflib, wave, unicodedata
from pathlib import Path
sys.path.insert(0, os.environ.get('READING_AUDIO_DEPS', ''))
import av
from faster_whisper import WhisperModel

week, input_dir, output_dir, model_dir = sys.argv[1:]
week = int(week)
input_dir, output_dir = Path(input_dir), Path(output_dir)
parts = sorted(input_dir.glob(f'1984 semana {week} audio *.wav'))
if len(parts) != {1: 2, 2: 3, 3: 3, 4: 3, 5: 3}[week]:
    raise ValueError(f'Unexpected audio part count for week {week}: {len(parts)}')
output_dir.mkdir(parents=True, exist_ok=True)
chapter = json.loads((output_dir.parent / f'week{week}_app_content.json').read_text(encoding='utf-8'))['week']
texts = [chapter['chapter_opening']['intro'], *chapter['story']['paragraphs'], *chapter['end_of_chapter']]
pattern = re.compile(r"[A-Za-z]+(?:['’][A-Za-z]+)*")
def normalize(word):
    return re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFKD', word.lower()).replace('’', "'"))
story = [normalize(m.group()) for line in texts for m in pattern.finditer(line)]
recorded = []
offset = 0.0
mp3 = output_dir / f'week{week}-complete.mp3'
model = WhisperModel('small', device='cpu', compute_type='int8', cpu_threads=4,
                     download_root=model_dir, local_files_only=True)
with av.open(str(mp3), 'w', format='mp3') as output:
    stream = output.add_stream('libmp3lame', rate=24000)
    stream.layout = 'mono'
    stream.bit_rate = 64000
    for part in parts:
        print(f'Preparing {part.name}', flush=True)
        segments, info = model.transcribe(str(part), language='en', beam_size=1,
                                          vad_filter=True, word_timestamps=True)
        for segment in segments:
            for word in segment.words or []:
                key = normalize(word.word)
                if key and word.end > word.start:
                    recorded.append((key, round(offset + word.start, 3), round(offset + word.end, 3)))
        with av.open(str(part)) as audio_input:
            for frame in audio_input.decode(audio=0):
                frame.pts = None
                for packet in stream.encode(frame):
                    output.mux(packet)
        with wave.open(str(part), 'rb') as wav:
            offset += wav.getnframes() / wav.getframerate()
    for packet in stream.encode(None):
        output.mux(packet)
matches = difflib.SequenceMatcher(None, story, [item[0] for item in recorded], autojunk=False)
timings = []
for a, b, size in matches.get_matching_blocks():
    for i in range(size):
        _, start, end = recorded[b+i]
        timings.append([a+i, start, end])
coverage = len(timings) / max(1, len(story))
data = {'version': 1, 'week': week, 'duration': round(offset, 3), 'wordCount': len(story),
        'matched': len(timings), 'timings': timings}
(output_dir / f'week{week}-timings.json').write_text(json.dumps(data, separators=(',', ':')), encoding='utf-8')
print(f'Week {week}: {len(timings)}/{len(story)} words matched ({coverage:.1%}); duration {offset:.1f}s', flush=True)

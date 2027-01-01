# このPCの中で動く VOICEVOX（127.0.0.1:50021）で、せりふの音声（mp3）を作る。
# 使い方（~/dev-venvs/ajuna-voice/bin/python で動かす。lameenc が要る）:
#   make_voice.py speakers                          … 使える声の一覧（名前・スタイル・番号）
#   make_voice.py try <出力フォルダ> <文> <番号,番号,…> … 同じ文をいろいろな声で作る（聞き比べ用）
#   make_voice.py lines <lines.json> <出力フォルダ> girl=<番号> clerk=<番号> [speed=0.95]
#                                                   … 一覧のせりふを作り、voices.json も書く
import json
import os
import sys
import urllib.parse
import urllib.request
import wave
import io

import lameenc

ENGINE = 'http://127.0.0.1:50021'


def call(path, body=None):
    request = urllib.request.Request(ENGINE + path, data=None if body is None else json.dumps(body).encode('utf-8'),
                                     method='GET' if body is None and path.startswith('/speakers') else 'POST',
                                     headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(request, timeout=120) as response:
        return response.read()


def speak(text, speaker, speed=0.95, pitch=0.0, intonation=1.15):
    """文を読み上げて、mp3 のバイト列を返す。"""
    query = json.loads(call('/audio_query?speaker=%d&text=%s' % (speaker, urllib.parse.quote(text)), {}))
    query['speedScale'] = speed
    query['pitchScale'] = pitch
    query['intonationScale'] = intonation
    query['prePhonemeLength'] = 0.08
    query['postPhonemeLength'] = 0.15
    query['outputSamplingRate'] = 24000
    query['outputStereo'] = False
    sound = wave.open(io.BytesIO(call('/synthesis?speaker=%d' % speaker, query)))
    encoder = lameenc.Encoder()
    encoder.set_bit_rate(64)
    encoder.set_in_sample_rate(sound.getframerate())
    encoder.set_channels(sound.getnchannels())
    encoder.set_quality(2)
    return bytes(encoder.encode(sound.readframes(sound.getnframes())) + encoder.flush())


def main():
    mode = sys.argv[1]
    if mode == 'speakers':
        for person in json.loads(call('/speakers')):
            print(person['name'], ' '.join('%s=%d' % (style['name'], style['id']) for style in person['styles']))
    elif mode == 'try':
        folder, text = sys.argv[2], sys.argv[3]
        os.makedirs(folder, exist_ok=True)
        for number in sys.argv[4].split(','):
            path = os.path.join(folder, 'voice-%s.mp3' % number)
            open(path, 'wb').write(speak(text, int(number)))
            print(path)
    elif mode == 'lines':
        lines = json.load(open(sys.argv[2], encoding='utf-8'))
        folder = sys.argv[3]
        options = dict(item.split('=') for item in sys.argv[4:])
        speed = float(options.get('speed', 0.95))
        table = {}
        for line in lines:
            name = line['file'] + '.mp3'
            data = speak(line.get('yomi') or line['text'], int(options[line['who']]), speed)
            open(os.path.join(folder, name), 'wb').write(data)
            table[line['text']] = name
            print(name, len(data) // 1024, 'KB')
        json.dump(table, open(os.path.join(folder, 'voices.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)


main()

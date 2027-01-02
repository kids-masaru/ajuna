// 端末まかせの読み上げ（機械の声）を、録音した声（VOICEVOX:春日部つむぎ）に差し替える共通の部品。
// 各ゲームは今までどおり speechSynthesis.speak() を呼ぶだけでよい。
// voices.json（せりふ → 音声ファイル）にあるせりふは録音を流し、無いせりふ・流せなかったときは今までの読み上げに戻る。
//
// スマホは「指でさわった瞬間」以外に音を出し始めることを止める決まりがある。
// そこで、最初にさわったときに音の出口（AudioContext）を開けておき、
// そのあとは、時間がたってから自動で話すせりふ（「もうすぐ ふりむくよ」など）も録音の声で流せるようにする。
(function () {
  if (!('speechSynthesis' in window) || !document.currentScript) return;
  var synth = window.speechSynthesis;
  var base = new URL('./', document.currentScript.src);
  var deviceSpeak = synth.speak.bind(synth);
  var deviceCancel = synth.cancel.bind(synth);
  var AudioContextClass = window.AudioContext || window.webkitAudioContext;
  var context = null;
  var buffers = {};      // ファイル名 → 読み込み中・読み込み済みの音
  var playing = null;    // いま流している音
  var turn = 0;          // 新しいせりふ・取り消しのたびに進める番号（古いせりふを流さないため）
  var touched = false;   // 一度でも指でさわったか
  var waiting = null;    // さわる前に頼まれた、いちばん新しいせりふ

  var table = fetch(new URL('voices.json', base)).then(function (response) {
    return response.ok ? response.json() : null;
  }).catch(function () { return null; });

  function openContext() {
    if (!AudioContextClass) return null;
    try {
      if (!context) context = new AudioContextClass();
      if (context.state === 'suspended') context.resume().catch(function () {});
    } catch (error) {
      context = null;
    }
    return context;
  }

  function load(file) {
    if (!buffers[file]) {
      buffers[file] = fetch(new URL(file, base)).then(function (response) {
        if (!response.ok) throw new Error('音声ファイルがありません: ' + file);
        return response.arrayBuffer();
      }).then(function (data) {
        return new Promise(function (resolve, reject) { context.decodeAudioData(data, resolve, reject); });
      });
      buffers[file].catch(function () { delete buffers[file]; });
    }
    return buffers[file];
  }

  function stopRecorded() {
    if (!playing) return;
    var old = playing;
    playing = null;
    old.onended = null;
    try { old.stop(); } catch (error) { /* もう終わっている */ }
  }

  function finish(utterance) {
    if (typeof utterance.onend === 'function') {
      try { utterance.onend(new Event('end')); } catch (error) { console.warn('読み上げの後処理に失敗しました。', error); }
    }
  }

  function playRecorded(utterance, file, mine) {
    var output = openContext();
    if (!output) { deviceSpeak(utterance); return; }
    // 音の出口が開ききるのを少しだけ待つ（さわった直後は、まだ開いている途中のことがある）。
    var opened = output.state === 'running' ? Promise.resolve() : Promise.race([
      output.resume().catch(function () {}),
      new Promise(function (resolve) { setTimeout(resolve, 800); })
    ]);
    Promise.all([load(file), opened]).then(function (results) {
      var buffer = results[0];
      if (mine !== turn) return;
      if (output.state !== 'running') { deviceSpeak(utterance); return; }
      var source = output.createBufferSource();
      var gain = output.createGain();
      gain.gain.value = typeof utterance.volume === 'number' ? Math.max(0, Math.min(1, utterance.volume)) : 1;
      source.buffer = buffer;
      source.connect(gain).connect(output.destination);
      source.onended = function () {
        if (playing === source) playing = null;
        finish(utterance);
      };
      playing = source;
      source.start();
    }).catch(function () {
      // 録音を流せなかったら、今までの読み上げで代わりに話す。
      if (mine === turn) deviceSpeak(utterance);
    });
  }

  function speak(utterance) {
    var mine = ++turn;
    stopRecorded();
    table.then(function (loaded) {
      if (mine !== turn) return;
      var file = loaded && utterance && loaded[utterance.text];
      if (!file) { deviceSpeak(utterance); return; }
      if (!touched) {
        // まださわっていない間は音を出せないので、さわったときに流す（古くなったら流さない）。
        waiting = { utterance: utterance, file: file, mine: mine, at: Date.now() };
        return;
      }
      playRecorded(utterance, file, mine);
    });
  }

  function onTouch() {
    openContext();
    if (touched) return;
    touched = true;
    var held = waiting;
    waiting = null;
    if (held && held.mine === turn && Date.now() - held.at < 20000) playRecorded(held.utterance, held.file, held.mine);
  }
  ['pointerdown', 'touchend', 'mousedown', 'keydown', 'click'].forEach(function (name) {
    window.addEventListener(name, onTouch, true);
  });

  try {
    synth.cancel = function () {
      turn += 1;
      waiting = null;
      stopRecorded();
      deviceCancel();
    };
    synth.speak = speak;
  } catch (error) {
    console.warn('録音した声への切り替えができませんでした。今までの読み上げを使います。', error);
  }
})();

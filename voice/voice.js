// 端末まかせの読み上げ（機械の声）を、録音した声（VOICEVOX:春日部つむぎ）に差し替える共通の部品。
// 各ゲームは今までどおり speechSynthesis.speak() を呼ぶだけでよい。
// voices.json（せりふ → 音声ファイル）にあるせりふは録音を流し、無いせりふ・流せなかったときは今までの読み上げに戻る。
(function () {
  if (!('speechSynthesis' in window) || !document.currentScript) return;
  var synth = window.speechSynthesis;
  var base = new URL('./', document.currentScript.src);
  var table = null;
  var player = null;
  var deviceSpeak = synth.speak.bind(synth);
  var deviceCancel = synth.cancel.bind(synth);

  fetch(new URL('voices.json', base)).then(function (response) {
    return response.ok ? response.json() : null;
  }).then(function (loaded) {
    table = loaded;
  }).catch(function () {
    table = null;
  });

  function stopRecorded() {
    if (!player) return;
    player.pause();
    player = null;
  }

  function finish(utterance, audio) {
    if (player === audio) player = null;
    if (typeof utterance.onend === 'function') {
      try { utterance.onend(new Event('end')); } catch (error) { console.warn('読み上げの後処理に失敗しました。', error); }
    }
  }

  try {
    synth.cancel = function () {
      stopRecorded();
      deviceCancel();
    };
    synth.speak = function (utterance) {
      var file = table && utterance && table[utterance.text];
      if (!file) { deviceSpeak(utterance); return; }
      stopRecorded();
      var audio = new Audio(new URL(file, base).href);
      if (typeof utterance.volume === 'number') audio.volume = Math.max(0, Math.min(1, utterance.volume));
      player = audio;
      audio.onended = function () { finish(utterance, audio); };
      var started = audio.play();
      if (started && started.catch) {
        started.catch(function () {
          // 録音を流せなかったら、今までの読み上げで代わりに話す。
          if (player === audio) player = null;
          deviceSpeak(utterance);
        });
      }
    };
  } catch (error) {
    console.warn('録音した声への切り替えができませんでした。今までの読み上げを使います。', error);
  }
})();

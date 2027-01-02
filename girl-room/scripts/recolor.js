// 服の色かえ：服の形ごとの絵（もとの色）から、服の部分だけ色を変えた絵を、その場で作る。
// 服の色あい（色相）のはんいにある点だけを変えるので、顔・髪・肌はそのまま。
// 「わたしのおへや」と、公園のブランコ・すべりだいの両方から使う。
(function () {
  'use strict';

  // 服の形（0〜5）ごとの、もとの服の色あいのはんい（度）と、その平均（色あい・あざやかさ・明るさ）。
  var BANDS = [[300, 356], [33, 68], [245, 305], [120, 170], [190, 230], [325, 356]];
  var SOURCE = [[337.1, 0.255, 0.952], [45.2, 0.649, 0.959], [275.8, 0.247, 0.879], [147.8, 0.211, 0.845], [213.1, 0.336, 0.852], [346.9, 0.324, 0.971]];
  // えらべる色（0ピンク・1きいろ・2むらさき・3みどり・4そらいろ・5あか）。
  var TARGET = [SOURCE[0], SOURCE[1], SOURCE[2], SOURCE[3], SOURCE[4], [356, 0.6, 0.95]];
  var NAMES = ['ピンク', 'きいろ', 'むらさき', 'みどり', 'そらいろ', 'あか'];
  var SWATCHES = ['#f7a9c6', '#f8cf4f', '#c3a6ee', '#9fdcc0', '#8fbcec', '#ef5f6c'];
  // 服の形ごとの、もとの色。
  var NATURAL = [0, 1, 2, 3, 4, 0];
  var done = {};
  var pending = {};

  function paint(image, outfit, color, leftHalf) {
    var canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    var context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0);
    // 立ち絵は左半分が女の子、右半分は靴の重ね絵なので、左半分だけ変える。
    var width = leftHalf ? canvas.width >> 1 : canvas.width;
    var pixels = context.getImageData(0, 0, width, canvas.height);
    var data = pixels.data;
    var band = BANDS[outfit], source = SOURCE[outfit], target = TARGET[color];
    var vivid = target[1] / source[1], bright = target[2] / source[2];
    for (var i = 0; i < data.length; i += 4) {
      if (!data[i + 3]) continue;
      var r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
      var max = Math.max(r, g, b), min = Math.min(r, g, b), spread = max - min;
      if (max <= 0 || spread / max <= 0.1) continue;
      var hue = max === r ? ((g - b) / spread + 6) % 6 : max === g ? (b - r) / spread + 2 : (r - g) / spread + 4;
      hue *= 60;
      if (hue < band[0] || hue > band[1]) continue;
      // 色あいを新しい色へ移す。もとの濃淡（かげ・もよう）は少し残す。
      var h = (((target[0] + (hue - source[0]) * 0.6) % 360) + 360) % 360 / 60;
      var s = Math.min(1, spread / max * vivid), v = Math.min(1, max * bright);
      var c = v * s, x = c * (1 - Math.abs(h % 2 - 1)), m = v - c;
      var part = Math.floor(h);
      r = part === 0 || part === 5 ? c : part === 1 || part === 4 ? x : 0;
      g = part === 1 || part === 2 ? c : part === 0 || part === 3 ? x : 0;
      b = part === 3 || part === 4 ? c : part === 2 || part === 5 ? x : 0;
      data[i] = Math.round((r + m) * 255);
      data[i + 1] = Math.round((g + m) * 255);
      data[i + 2] = Math.round((b + m) * 255);
    }
    context.putImageData(pixels, 0, 0);
    return new Promise(function (resolve) {
      canvas.toBlob(function (blob) { resolve(blob ? URL.createObjectURL(blob) : ''); }, 'image/png');
    });
  }

  function key(url, outfit, color, leftHalf) { return url + '|' + outfit + '|' + color + '|' + (leftHalf ? 1 : 0); }
  function isNatural(outfit, color) { return !(color >= 0 && color < TARGET.length) || !BANDS[outfit] || NATURAL[outfit] === color; }

  // 色を変えた絵の場所を返す。もとの色のとき・作れなかったときは、もとの絵の場所を返す。
  function tint(url, outfit, color, leftHalf) {
    if (isNatural(outfit, color)) return Promise.resolve(url);
    var name = key(url, outfit, color, leftHalf);
    if (done[name]) return Promise.resolve(done[name]);
    if (!pending[name]) {
      pending[name] = new Promise(function (resolve) {
        var image = new Image();
        image.onload = function () {
          paint(image, outfit, color, leftHalf).then(function (made) {
            done[name] = made || url;
            resolve(done[name]);
          }).catch(function (error) {
            console.warn('服の色を変えられませんでした。もとの色で表示します。', error);
            resolve(url);
          });
        };
        image.onerror = function () { resolve(url); };
        image.src = url;
      });
    }
    return pending[name];
  }

  window.GirlColor = {
    names: NAMES,
    swatches: SWATCHES,
    natural: NATURAL,
    tint: tint,
    // もう作ってある絵なら、待たずにその場所を返す（無ければ空）。
    ready: function (url, outfit, color, leftHalf) {
      return isNatural(outfit, color) ? url : (done[key(url, outfit, color, leftHalf)] || '');
    }
  };
})();

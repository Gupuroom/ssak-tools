// 한국 전화번호 정리 로직. 브라우저와 Node(테스트) 양쪽에서 사용.
(function (root) {
  'use strict';

  var AREA3 = ['031', '032', '033', '041', '042', '043', '044', '051', '052', '053', '054', '055', '061', '062', '063', '064'];
  var MOBILE_OLD = ['011', '016', '017', '018', '019'];

  // 숫자만 남긴 번호를 [앞, 가운데, 끝] 으로 나눈다. 알 수 없는 형식이면 null.
  function split(d) {
    var n = d.length;
    // 대표번호 1588-1234
    if (n === 8 && /^1[5-8]\d\d/.test(d)) return [d.slice(0, 4), d.slice(4)];
    if (d.slice(0, 2) === '02') {
      if (n === 9) return ['02', d.slice(2, 5), d.slice(5)];
      if (n === 10) return ['02', d.slice(2, 6), d.slice(6)];
      return null;
    }
    var p3 = d.slice(0, 3);
    if (p3 === '010') {
      return n === 11 ? [p3, d.slice(3, 7), d.slice(7)] : null;
    }
    if (p3 === '050') {
      // 안심번호 0502~0508
      if (n === 11) return [d.slice(0, 4), d.slice(4, 7), d.slice(7)];
      if (n === 12) return [d.slice(0, 4), d.slice(4, 8), d.slice(8)];
      return null;
    }
    if (p3 === '070') {
      return n === 11 ? [p3, d.slice(3, 7), d.slice(7)] : null;
    }
    if (p3 === '080' || MOBILE_OLD.indexOf(p3) !== -1 || AREA3.indexOf(p3) !== -1) {
      if (n === 10) return [p3, d.slice(3, 6), d.slice(6)];
      if (n === 11) return [p3, d.slice(3, 7), d.slice(7)];
      return null;
    }
    return null;
  }

  // 한 줄을 정리한다. 반환: { ok, parts, digits, restoredZero }
  function parse(raw) {
    var s = String(raw).trim();
    if (!s) return { ok: false, empty: true };
    if (/[A-Za-z가-힣]/.test(s)) return { ok: false };
    var d = s.replace(/\D/g, '');
    // 국가번호 +82 / 0082 / 82
    if (/^\s*\+\s*82/.test(s)) d = d.slice(2);
    else if (d.slice(0, 4) === '0082') d = d.slice(4);
    else if (d.slice(0, 2) === '82' && d.length >= 11) d = d.slice(2);

    var parts = split(d);
    var restored = false;
    if (!parts && d.charAt(0) !== '0') {
      // 엑셀에서 맨 앞 0이 사라진 경우 (1012345678 → 01012345678)
      parts = split('0' + d);
      if (parts) {
        d = '0' + d;
        restored = /^\s*\+?\s*(00)?82/.test(s) ? false : true;
      }
    }
    if (!parts) return { ok: false };
    return { ok: true, parts: parts, digits: d, restoredZero: restored };
  }

  function render(r, format) {
    switch (format) {
      case 'digits': return r.digits;
      case 'dot': return r.parts.join('.');
      case 'space': return r.parts.join(' ');
      case 'intl':
        if (r.parts.length === 2) return r.parts.join('-'); // 대표번호는 국제 표기 없음
        return '+82 ' + r.parts[0].slice(1) + '-' + r.parts.slice(1).join('-');
      default: return r.parts.join('-');
    }
  }

  // text: 줄마다 번호 하나. options: { format, dedupe, dropInvalid }
  function formatAll(text, options) {
    options = options || {};
    var lines = String(text).replace(/\r\n?/g, '\n').split('\n');
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    var out = [], invalid = [], seen = {}, okCount = 0, restored = 0, dupes = 0;
    for (var i = 0; i < lines.length; i++) {
      var r = parse(lines[i]);
      if (r.empty) {
        if (!options.dedupe && !options.dropInvalid) out.push('');
        continue;
      }
      if (!r.ok) {
        invalid.push({ line: i + 1, value: lines[i].trim() });
        if (!options.dropInvalid) out.push(lines[i].trim());
        continue;
      }
      if (options.dedupe) {
        if (seen[r.digits]) { dupes++; continue; }
        seen[r.digits] = true;
      }
      okCount++;
      if (r.restoredZero) restored++;
      out.push(render(r, options.format));
    }
    return { output: out.join('\n'), ok: okCount, invalid: invalid, restoredZero: restored, duplicates: dupes };
  }

  var api = { parse: parse, formatAll: formatAll };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PhoneFormat = api;
})(typeof window !== 'undefined' ? window : this);

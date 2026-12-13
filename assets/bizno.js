// 사업자등록번호 정리·검증 로직. 브라우저와 Node(테스트) 양쪽에서 사용.
(function (root) {
  'use strict';

  var WEIGHTS = [1, 3, 7, 1, 3, 7, 1, 3, 5];

  // 10자리 숫자 문자열의 검증번호(마지막 자리)가 맞는지 확인한다.
  function checksumOk(d) {
    var sum = 0;
    for (var i = 0; i < 9; i++) sum += (d.charCodeAt(i) - 48) * WEIGHTS[i];
    sum += Math.floor(((d.charCodeAt(8) - 48) * 5) / 10);
    return (10 - (sum % 10)) % 10 === d.charCodeAt(9) - 48;
  }

  // 반환: { empty } | { status: 'ok' | 'length' | 'checksum' | 'text', digits }
  function parse(raw) {
    var s = String(raw).trim();
    if (!s) return { empty: true };
    if (/[A-Za-z가-힣]/.test(s)) return { status: 'text' };
    var d = s.replace(/\D/g, '');
    if (d.length !== 10) return { status: 'length', digits: d };
    return { status: checksumOk(d) ? 'ok' : 'checksum', digits: d };
  }

  var LABEL = { ok: '정상', length: '자릿수 오류', checksum: '검증번호 오류', text: '번호 아님' };

  function render(d, format) {
    return format === 'digits' ? d : d.slice(0, 3) + '-' + d.slice(3, 5) + '-' + d.slice(5);
  }

  // options: { format, dedupe, dropInvalid, withLabel }
  function formatAll(text, options) {
    options = options || {};
    var lines = String(text).replace(/\r\n?/g, '\n').split('\n');
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    var out = [], invalid = [], seen = {}, okCount = 0, dupes = 0;
    for (var i = 0; i < lines.length; i++) {
      var r = parse(lines[i]);
      if (r.empty) {
        if (!options.dedupe && !options.dropInvalid) out.push('');
        continue;
      }
      var value;
      if (r.status === 'ok' || r.status === 'checksum') {
        if (options.dedupe) {
          if (seen[r.digits]) { dupes++; continue; }
          seen[r.digits] = true;
        }
        value = render(r.digits, options.format);
      } else {
        value = lines[i].trim();
      }
      if (r.status === 'ok') {
        okCount++;
      } else {
        invalid.push({ line: i + 1, value: lines[i].trim(), reason: LABEL[r.status] });
        if (options.dropInvalid) continue;
      }
      out.push(options.withLabel ? value + '\t' + LABEL[r.status] : value);
    }
    return { output: out.join('\n'), ok: okCount, invalid: invalid, duplicates: dupes };
  }

  var api = { parse: parse, formatAll: formatAll, checksumOk: checksumOk };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BizNo = api;
})(typeof window !== 'undefined' ? window : this);

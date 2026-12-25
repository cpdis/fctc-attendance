// Saved laps that nobody in their right mind would write: old, half written, broken, hostile. $WHO is somebody on the list.
const ok = '"seen":[],"passed":[],"read":[],"ran":[],"skipped":[],"said":[],"been":[]'
export const SAVES = {
  half: '{"who":"$WHO","s":2000,"passed":["a","b', empty: '', word: 'null', number: '7', list: '[]', text: '"$WHO"', only: '{"who":"$WHO"}',
  bare: '{"who":"$WHO","s":3000}', old: '{"who":"$WHO","stop":"centre","s":40,"passed":["$WHO"],"animals":{"swans":"Swans"}}', gone: '{"who":"$WHO","stop":"the moon","s":40}',
  far: `{"who":"$WHO","s":1e9,"pace":1,${ok}}`, back: `{"who":"$WHO","s":-1e9,"pace":1,${ok}}`, endless: `{"who":"$WHO","s":1e999,${ok}}`, words: `{"who":"$WHO","s":"2000",${ok}}`,
  pace: `{"who":"$WHO","s":2000,"pace":7,${ok}}`, paces: `{"who":"$WHO","s":2000,"pace":"constructor",${ok}}`, half2: `{"who":"$WHO","s":2000,"pace":.5,${ok}}`,
  kinds: '{"who":"$WHO","s":2000,"seen":"swans","passed":{"length":3},"read":7,"ran":true,"skipped":{},"said":"door4","been":null,"book":"yes","moving":"x"}',
  twice: '{"who":"$WHO","s":2000,"seen":["swans","swans"],"passed":["$WHO","$WHO","$WHO","Nobody"],"read":["$WHO","Nobody","$WHO"],"said":["a","a"],"been":["hide","hide"]}',
  loop: '{"who":"$WHO","s":2000,"ran":[["a","b"],[0,1e999],[null,null],[5],[-1e300,1e300],[900,100]],"skipped":[["0",{}],[1e999,3]]}',
  animals: '{"who":"$WHO","s":2000,"animals":{"dragon":7,"swans":null,"__proto__":{"x":1}},"seen":["dragon","__proto__","constructor"]}',
  many: `{"who":"$WHO","s":2000,"said":[${Array.from({length: 3000}, (_, i) => `"w${i}"`)}],"ran":[${Array.from({length: 5000}, (_, i) => `[${i % 7000},${i % 7000 + 3}]`)}]}`,
  proto: '{"who":"$WHO","s":2000,"__proto__":{"passed":["x"]},"constructor":1,"trip":{},"mode":"free","free":true,"ended":true}'
}

// Hard boundary: only this RTDB namespace may be used for V3 data.
export const V3_DATABASE = Object.freeze({
  databaseURL: 'https://csupply-fb75b-default-rtdb.asia-southeast1.firebasedatabase.app',
  root: '/Versions/Version3_0',
  // Read/write integration intentionally disabled until existing Firebase Auth and rules are audited.
  mode: 'local-demo',
});
export function v3Path(relative='') {
  if (typeof relative !== 'string' || relative.includes('..') || relative.includes('//') || relative.startsWith('/') || /[.#$\[\]]/.test(relative)) throw new Error('Invalid V3 relative path');
  return `${V3_DATABASE.root}${relative ? '/' + relative : ''}`;
}

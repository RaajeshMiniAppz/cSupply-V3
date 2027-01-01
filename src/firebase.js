// The supplied Firebase web configuration identifies the existing Firebase project.
// It is NOT an authorization credential. Firestore/RTDB access depends on Auth and rules.
// By design this V3 preview does not initialize Firebase, read remote data or write anything.
// See docs/FIREBASE-INTEGRATION.md before enabling access.
export const firebaseConfig = Object.freeze({
  apiKey: 'AIzaSyBKaYp5Z1JE5ANI9FO6l4_sE-bfY-cdRWs',
  authDomain: 'csupply-fb75b.firebaseapp.com',
  databaseURL: 'https://csupply-fb75b-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'csupply-fb75b',
  storageBucket: 'csupply-fb75b.firebasestorage.app',
  messagingSenderId: '373968529329',
  appId: '1:373968529329:web:fc9509c7bdfa1453723f90',
  measurementId: 'G-R4M17HJSTQ'
});
export const V3_ROOT = '/Versions/Version3_0';
export function allowedV3Path(path) {
  if (typeof path !== 'string' || !/^\/Versions\/Version3_0(?:\/[A-Za-z0-9_-]+)*$/.test(path)) throw new Error('Outside V3 namespace');
  return path;
}

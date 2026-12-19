// Settings. The client id is public by design (Google OAuth web client, no secret).
export const CLIENT_ID = '181624984633-ljorra3q0duqk2j3elm2jnh64ve88ql0.apps.googleusercontent.com';
export const SCOPE = 'https://www.googleapis.com/auth/drive.file'; // only files Korong apps created
export const DB = 'kolong-visit';      // IndexedDB on this device
export const FOLDER = '코롱이 임장노트';  // Drive folder
// homes: {name, date, made, deposit, rent, fee (all in 만원), memo, checks: {itemId: {s: 'ok'|'bad', note}}, photos: [{k, w, h, at, id?}]}
export const COLLECTIONS = [{ name: 'homes', re: /^homes$/, fileOf: () => 'homes' }];
export const PHOTO_FOLDER = '사진';
export const PHOTO_MAX = 15;      // per home
export const PHOTO_EDGE = 1600;   // longest side in px after shrinking
export const SP = Object.fromEntries(['main', 'front', 'curious', 'surprised', 'sulky', 'love', 'lying'].map(n => [n, `sprites/${n}.webp`]));

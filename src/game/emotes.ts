import type { L10n } from '../core/schema';
import type { Face } from './assets/chibi';

/** Things you can do just for fun. Friends see them, and customers nearby join in. */
export const EMOTE_IDS = ['wave', 'wai', 'sorry', 'love', 'kiss', 'clap', 'cheer', 'dance', 'twirl', 'laugh', 'cry', 'angry', 'shy', 'think', 'sleepy', 'yes', 'no', 'come', 'hungry', 'shock'] as const;
export type EmoteId = (typeof EMOTE_IDS)[number];
export type Fx = 'hearts' | 'notes' | 'tears' | 'zzz' | 'sparks' | 'steam' | 'dots';
export interface Emote { id: EmoteId; name: L10n; /** What it says in the bubble. */ say: L10n; face: Face; seconds: number; fx?: Fx; /** People nearby do something back. */ friendly?: boolean; /** The moment its picture is taken. */ at: number }
const e = (id: EmoteId, en: string, th: string, sayEn: string, sayTh: string, face: Face, seconds: number, at: number, more: Partial<Emote> = {}): Emote => ({ id, name: { en, th }, say: { en: sayEn, th: sayTh }, face, seconds, at, ...more });

export const EMOTES: Emote[] = [
  e('wave', 'Wave', 'โบกมือ', 'Hello!', 'หวัดดี!', 'happy', 2.8, 0.1, { friendly: true }),
  e('wai', 'Wai', 'ไหว้', 'Sawasdee', 'สวัสดี', 'happy', 2.4, 1, { friendly: true }),
  e('sorry', 'Sorry', 'ขอโทษ', 'I’m sorry!', 'ขอโทษน้า', 'sad', 2.8, 1),
  e('love', 'Love you', 'รักน้า', 'Love you!', 'รักน้า', 'love', 3.2, 0.6, { fx: 'hearts', friendly: true }),
  e('kiss', 'Blow a kiss', 'ส่งจูบ', 'Mwah!', 'จุ๊บ ๆ', 'happy', 2.6, 0.2, { fx: 'hearts', friendly: true }),
  e('clap', 'Clap', 'ปรบมือ', 'Well done!', 'เก่งมาก!', 'happy', 2.8, 0.05, { fx: 'sparks' }),
  e('cheer', 'Hooray', 'เย้', 'Hooray!', 'เย้!', 'happy', 2.8, 0.2, { fx: 'sparks', friendly: true }),
  e('dance', 'Dance', 'เต้น', 'La la la', 'ลั้นลา', 'happy', 6, 0.25, { fx: 'notes', friendly: true }),
  e('twirl', 'Twirl', 'หมุนตัว', 'Wheee!', 'ฟิ้ว!', 'happy', 2.6, 0.12, { fx: 'sparks' }),
  e('laugh', 'Laugh', 'หัวเราะ', 'Hahaha', '55555', 'happy', 2.8, 0.1),
  e('cry', 'Cry', 'ร้องไห้', 'Waaah', 'ฮือออ', 'sad', 3, 0.1, { fx: 'tears' }),
  e('angry', 'Sulk', 'งอน', 'Hmph!', 'งอนแล้ว!', 'angry', 3, 0.3, { fx: 'steam' }),
  e('shy', 'Shy', 'เขิน', 'Oh, stop it', 'เขินจัง', 'happy', 3, 0.4, { fx: 'hearts' }),
  e('think', 'Think', 'คิด', 'Hmm…', 'อืม…', 'normal', 3, 0.3, { fx: 'dots' }),
  e('sleepy', 'Sleepy', 'ง่วง', 'So sleepy', 'ง่วงจัง', 'blink', 3.4, 0.5, { fx: 'zzz' }),
  e('yes', 'Okay', 'โอเค', 'Okay!', 'โอเค!', 'happy', 2.2, 0.15),
  e('no', 'No way', 'ไม่เอา', 'No, no', 'ไม่เอา', 'sad', 2.4, 0.1),
  e('come', 'Over here', 'มานี่', 'Come here!', 'มานี่หน่อย', 'happy', 2.8, 0.1),
  e('hungry', 'Hungry', 'หิว', 'I’m hungry', 'หิวแล้ว', 'sad', 2.8, 0.2, { fx: 'dots' }),
  e('shock', 'Surprised', 'ตกใจ', 'What?!', 'ห๊ะ!', 'wow', 2, 0.2),
];
export const emote = (id: string): Emote | undefined => EMOTES.find((x) => x.id === id);

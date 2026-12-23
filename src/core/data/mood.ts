import type { L10n, Mood } from '../schema';

/** The light and air of the shop. `clock` follows the time of day; the others hold still. */
export const SKIES = ['clock', 'day', 'sunset', 'cloudy', 'night'] as const;
export const EFFECTS = ['none', 'petals', 'leaves', 'rain', 'snow', 'fireflies'] as const;

export const DEFAULT_MOOD: Mood = { preset: 'natural', sky: 'clock', effect: 'none', tone: '#ffffff', strength: 0, warmth: 0, bright: 1, glow: 0.25 };
const m = (id: string, en: string, th: string, look: Partial<Mood>): { id: string; name: L10n; mood: Mood } => ({ id, name: { en, th }, mood: { ...DEFAULT_MOOD, ...look, preset: id } });
export const MOODS = [
  m('natural', 'Follows the day', 'ตามเวลาจริง', {}),
  m('morning', 'Bright morning', 'เช้าสดใส', { sky: 'day', bright: 1.12, warmth: 0.1, tone: '#fff3d6', strength: 0.3, glow: 0 }),
  m('golden', 'Golden hour', 'แดดทองยามเย็น', { sky: 'sunset', warmth: 0.45, tone: '#ffcf9a', strength: 0.35, glow: 0.45 }),
  m('cosy', 'Cosy lamplight', 'ไฟส้มอบอุ่น', { sky: 'sunset', bright: 0.92, warmth: 0.7, tone: '#ffc48f', strength: 0.35, glow: 1 }),
  m('night', 'Late-night café', 'คาเฟ่ยามดึก', { sky: 'night', bright: 1.05, warmth: 0.2, glow: 1, effect: 'fireflies' }),
  m('sakura', 'Sakura', 'ซากุระ', { sky: 'day', bright: 1.04, tone: '#ffb0cb', strength: 0.7, glow: 0.2, effect: 'petals' }),
  m('lilac', 'Dreamy lilac', 'ฝันสีม่วง', { sky: 'sunset', warmth: -0.25, tone: '#c3a4ff', strength: 0.6, glow: 0.55 }),
  m('mint', 'Cool mint', 'มินต์เย็นตา', { sky: 'day', warmth: -0.2, tone: '#a9ecd0', strength: 0.6, glow: 0 }),
  m('rainy', 'Rainy day', 'วันฝนพรำ', { sky: 'cloudy', bright: 0.96, warmth: -0.15, glow: 0.8, effect: 'rain' }),
  m('autumn', 'Autumn', 'ใบไม้ร่วง', { sky: 'sunset', warmth: 0.35, tone: '#ffb877', strength: 0.45, glow: 0.4, effect: 'leaves' }),
  m('snowy', 'Snow day', 'วันหิมะตก', { sky: 'cloudy', bright: 1.08, warmth: -0.05, tone: '#d3e4ff', strength: 0.5, glow: 0.8, effect: 'snow' }),
  m('film', 'Old film', 'ฟิล์มเก่า', { sky: 'cloudy', bright: 0.98, warmth: 0.55, tone: '#d9c29a', strength: 0.55, glow: 0.35 }),
];

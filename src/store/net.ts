import { create } from 'zustand';
import { HOST } from '../core/game';

export type NetStatus = 'solo' | 'joining' | 'online' | 'lost';
export interface Friend { id: string; name: string; host: boolean; here: boolean }
/** Who we are in this bakery. Playing alone, we're the host of our own. */
export const useNet = create<{ status: NetStatus; code: string | null; me: string; friends: Friend[]; chat: { id: number; name: string; text: string }[] }>(() => ({ status: 'solo', code: null, me: HOST, friends: [], chat: [] }));
export const me = () => useNet.getState().me;
export const isHost = () => me() === HOST;
export const isOnline = () => useNet.getState().status !== 'solo';

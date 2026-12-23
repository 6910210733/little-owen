import { z } from 'zod';
import type { Agent } from './customers';
import { customer } from './data/customers';
import { HOST_ONLY, SERVER_ONLY, type CommandName, type GameEvent, type Patch } from './game';
import { decoSchema, difficultySchema, equipmentSchema, frostSchema, furnitureSchema, lookSchema, moodSchema, recipeVersionSchema, themeSchema, type GameState, type Look } from './schema';

/** What goes between a player and the bakery's server. Everything a player sends is checked against these. */
export const PROTOCOL = 5;
export const SEND_HZ = 12;

const id = z.string().max(40), num = z.number().finite();
const item = furnitureSchema.omit({ boxed: true });
const none = z.object({}).strict();
export const commandSchemas: Partial<Record<CommandName, z.ZodType>> = {
  buy: z.object({ lines: z.array(z.object({ id, packs: num })).max(60) }),
  upgrade: z.object({ id: equipmentSchema }),
  saveRecipe: z.object({ recipeId: id.nullable(), recipe: recipeVersionSchema.omit({ v: true }) }),
  deleteRecipe: z.object({ id }), unlockRecipe: z.object({ id }), favorite: z.object({ id }), signature: z.object({ id }),
  claimSpot: z.object({ kind: z.enum(['prep', 'decor']), spot: z.number().int() }), releaseSpot: none, leavePlain: z.object({ workId: id }),
  startWork: z.object({ recipeId: id, measured: z.record(id, num), spot: z.number().int().optional(), tag: z.string().regex(/^[a-z0-9]{4,16}$/).optional() }),
  completeStage: z.object({ workId: id, stage: z.enum(['mix', 'knead', 'shape']), score: num }),
  decorate: z.object({ workId: id, deco: z.array(decoSchema).max(220), frost: frostSchema }),
  moveWork: z.object({ workId: id, to: z.enum(['hands', 'decor', 'prep', 'oven', 'fryer', 'waffle', 'steamer', 'mixer', 'sheeter']), spot: z.number().int().optional() }),
  discardWork: z.object({ workId: id }), setOvenTemp: z.object({ temp: num }),
  stockDisplay: z.object({ workId: id, price: num }), setPrice: z.object({ productId: id, price: num }), removeProduct: z.object({ productId: id }),
  openShop: none, closeDay: none, nextDay: none, finishTutorial: none, expandShop: none,
  acceptOrder: z.object({ id }), declineOrder: z.object({ id }), serveOrder: z.object({ id }),
  renameShop: z.object({ name: z.string().max(40) }), setTheme: z.object({ theme: themeSchema }), setMood: z.object({ mood: moodSchema }),
  buyFurniture: z.object({ item: item.omit({ id: true }) }), changeFurniture: z.object({ item }), boxFurniture: z.object({ id }), sellFurniture: z.object({ id }),
  setDifficulty: z.object({ difficulty: difficultySchema }), setLook: z.object({ look: lookSchema }),
};
export function mayRun(name: string, host: boolean): name is CommandName {
  return Object.hasOwn(commandSchemas, name) && !SERVER_ONLY.includes(name as CommandName) && (host || !HOST_ONLY.includes(name as CommandName));
}

export const joinSchema = z.object({ protocol: z.literal(PROTOCOL), name: z.string().trim().min(1).max(16), look: lookSchema, host: z.boolean().optional() });
export const commandMessage = z.object({ seq: z.number().int(), n: z.string().max(24), a: z.unknown() });
export const moveMessage = z.tuple([num, num, num, num, z.string().max(12), num]);
export const chatMessage = z.string().trim().min(1).max(120);

export interface PlayerInfo { id: string; name: string; look: Look; host: boolean; here: boolean }
export type AgentRow = [id: string, who: string, state: Agent['state'], x: number, z: number, heading: number, moving: 0 | 1, mood: Agent['mood'], t: number, order: string | null, food: string | null, bubble: string | null];
export const packAgent = (a: Agent): AgentRow => [a.id, a.profile.id, a.state, Math.round(a.pos.x * 100) / 100, Math.round(a.pos.z * 100) / 100, Math.round(a.heading * 100) / 100, a.moving ? 1 : 0, a.mood, Math.round(a.t * 10) / 10, a.orderId, a.food, a.bubble];
export const unpackAgent = (r: AgentRow): Agent => ({ id: r[0], profile: customer(r[1]), state: r[2], pos: { x: r[3], z: r[4] }, heading: r[5], moving: r[6] === 1, mood: r[7], t: r[8], orderId: r[9], food: r[10], bubble: r[11], seat: -1, spot: -1, path: [], goal: null, joined: 0, wish: null });

export interface ServerMessages {
  sync: { state: GameState; me: string; ack: number };
  /** `by` and `ack` tell the player who sent the command that it has been counted. */
  patch: { p: Patch[]; ev: GameEvent[]; by?: string; ack?: number };
  no: { ack: number; code: string; detail?: string };
  players: PlayerInfo[];
  pos: Record<string, [number, number, number, number, string, number]>;
  agents: AgentRow[];
  chat: { from: string; name: string; text: string };
  closed: string;
}

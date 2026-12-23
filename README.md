# Little Oven

*Bake Something Wonderful.* A cosy 3D bakery life game for the browser, in Thai and English.

Version 0.6: four places to bake and two to decorate, so nobody gets in anyone's way online; a mixer, a dough sheeter, a fryer, a waffle iron and a steamer; heat lamps over the display case; a glass cake fridge guests open themselves; no more waiting for things to cool; and a softer walk. Version 0.5: boys as well as girls, colours tried on the shop as you point at them, a stock room with real shelves, an oven with doors, trays and a knob that turn and slide, and twenty gestures. Version 0.4: always sideways on phones and tablets, larger see-through messages, and a name of your own over the door. Version 0.3 added a wardrobe of over a hundred pieces, moods for the shop's light and weather, a bell on the door, and people strolling past. On top of 0.2's furnishing, computer, 3D baking bench, cake studio and online play for three. [docs/ROADMAP.md](docs/ROADMAP.md) lists what is done and what is not.

## วิธีเล่น (ภาษาไทย)

ต้องมี Node.js 20.19 ขึ้นไป

```bash
npm install     # ครั้งแรก หรือหลังอัปเดตไฟล์
npm run dev     # เปิดเกมและเซิร์ฟเวอร์ออนไลน์พร้อมกัน แล้วเข้า http://localhost:5173
```

**เล่นกับเพื่อนใน Wi-Fi เดียวกัน (ไม่เกิน 3 คน)**

1. เครื่องเจ้าของร้านรัน `npm run dev` ในหน้าต่างคำสั่งจะมีบรรทัด `Friends on the same Wi-Fi: http://...:5173` ส่งลิงก์นั้นให้เพื่อน
2. ถ้า Windows ถามเรื่อง Firewall ให้กดอนุญาตสำหรับเครือข่ายส่วนตัว
3. เจ้าของร้านเปิดคอมในร้าน กดแอพ "เล่นกับเพื่อน" จะได้รหัส 6 หลัก
4. เพื่อนเปิดลิงก์ กด "เข้าร้านเพื่อน" แล้วพิมพ์รหัส

**เล่นกับเพื่อนคนละบ้าน** ต้องมีที่อยู่ที่เข้าจากอินเทอร์เน็ตได้ รัน `npm run online` เกมกับเซิร์ฟเวอร์จะอยู่ที่พอร์ต 2567 พอร์ตเดียว จากนั้นนำขึ้นโฮสต์ที่รัน Node.js ได้ หรือใช้โปรแกรมทำอุโมงค์ เช่น `cloudflared tunnel --url http://localhost:2567` แล้วส่งลิงก์ https ที่ได้ให้เพื่อน (วิธีอุโมงค์ยังไม่ได้ทดสอบ)

ร้านจะบันทึกในเบราว์เซอร์ของเจ้าของร้านเท่านั้น ร้านเดิมจากเวอร์ชันก่อนเปิดต่อได้ ถ้าเข้าจากที่อยู่เดิมและเบราว์เซอร์เดิม

## Run it

Needs Node 20.19 or newer.

```bash
npm install
npm run dev          # the game on 5173 and the multiplayer server on 2567
npm run online       # build, then serve game and multiplayer together on 2567 (PORT changes it)
npm test             # rule and server tests
npm run build        # static site in dist/ (single-player unless a server is reachable)
npm run build:single # the whole game as one HTML file in dist-single/
```

Browser tests, including three people sharing a bakery:

```bash
npx playwright install chromium
npm run test:e2e     # or set CHROME_PATH to use a Chrome you already have
```

`npm audit` reports low and moderate notices from optional parts of `@colyseus/core` (accounts, process manager) that this game does not use.

## Controls

| | Keyboard and mouse | Touch |
|---|---|---|
| Move, run | WASD or arrows, Shift | Left joystick, push to the edge to run |
| Look | Click the game to hide the pointer, then move the mouse. Esc gives it back | Drag |
| Use | E or left click | Hand button |
| Jump | Space | Arrow button |
| Camera | V first person, C next view, wheel to zoom | Camera button, pinch to zoom |
| Storage, recipes, orders, chat, menu | I, B, O, T, Esc | On-screen buttons |
| Gestures | G for the list, 1 to 0 for the first ten | Smiley button |
| Oven | Turn the knob by dragging round it or with the wheel, click a door to look in | The same, with a finger |
| Arranging the shop | Click a piece to pick it up, R turns it, Enter places it, Delete stores it | Tap and drag, buttons below |

## How the code is laid out

```
src/core/         The rules. Plain TypeScript: no React, no Three.js, no browser.
  schema.ts         Zod schemas for everything saved. All types come from here.
  game.ts           Every change to a bakery, as commands with JSON arguments.
  baking.ts         Food quality engine. Same input, same result.
  recipe.ts         Validation, cost, forecast, fair price.
  customers.ts      Customer state machine. pathfinding.ts finds their way.
  protocol.ts       What players may send each other, checked by the server.
  layout.ts         Room sizes, where things stand, what fits where.
  market.ts save.ts data/
server/           Colyseus room. Runs src/core and is the authority.
src/game/         The 3D world.
  input.ts          One input layer for keyboard, mouse and touch.
  assets/registry.ts  Swap a temporary shape for a GLB here.
  scene/
  bowl.ts           Where things lie in the mixing bowl, worked out from its shape.
  emotes.ts pose.ts Gestures, and how a character stands for each.
src/net/          The browser's side of playing together.
src/ui/           HUD, windows, the shop computer, icons.
src/store/ src/persistence/ src/audio/ src/i18n/
tests/ e2e/
```

`src/screen.ts` is the only place that knows the size and direction of the screen. On an upright phone or tablet the page is drawn turned a quarter, and touches are translated to match. Use its `useView`, `boxOf` and the `--vw`, `--vh` and `--in-*` CSS variables instead of `innerWidth`, `getBoundingClientRect`, `vw` and `env()`.

Two decisions matter for later work:

- **Commands are the only way to change a bakery.** `execute(state, name, args)` returns a new state or a reason it said no, and never applies half a change. The Colyseus room calls the same function with the same JSON. A friend's browser shows its own action at once, then follows what the server decided.
- **Coins only move through `pay()`**, which gives every transaction a unique key and refuses repeats and overdrafts.

Alone, the browser runs the rules, so a determined player can edit their own save, and a host can bring an edited one into their room. Guests cannot change anything the server does not allow. There are no accounts yet: the six-digit code is the only key to a room, and it stops working when the host leaves.

## Replacing a model

Every current model is a **temporary shape built in code**, not final art. To replace the oven:

1. Export `oven.glb` from Blender: origin at floor level in the centre, front facing +Z, in metres.
2. Put it in `public/models/`.
3. In `registry.ts`, change the entry to `oven: { kind: 'glb', url: 'models/oven.glb' }`.

If its footprint differs, update that station's size in `layout.ts`.

## Putting it online

Multiplayer needs a host that runs Node.js and allows WebSockets. Install with `npm install`, build with `npm run build`, start with `npm run server`. It serves `dist/` and the rooms on `PORT` (2567 by default); put HTTPS in front. To host the site and the server apart, build with `VITE_SERVER_URL=https://your-server`.

For single-player only, `dist/` is a static site with relative paths and works from any host.

Fonts: Mali and Mitr, SIL Open Font License. All sound is synthesised in `src/audio/audio.ts`.

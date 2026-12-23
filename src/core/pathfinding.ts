export interface Rect { x: number; z: number; w: number; d: number }
export interface Point { x: number; z: number }

/** Walkable grid over the bakery floor, with furniture grown by the walker's radius. */
export class NavGrid {
  readonly cols: number;
  readonly rows: number;
  private readonly blocked: Uint8Array;

  constructor(readonly bounds: { minX: number; maxX: number; minZ: number; maxZ: number }, obstacles: Rect[], radius = 0.26, readonly cell = 0.3) {
    this.cols = Math.ceil((bounds.maxX - bounds.minX) / cell);
    this.rows = Math.ceil((bounds.maxZ - bounds.minZ) / cell);
    this.blocked = new Uint8Array(this.cols * this.rows);
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
      const p = this.center(c, r);
      if (obstacles.some((o) => Math.abs(p.x - o.x) < o.w / 2 + radius && Math.abs(p.z - o.z) < o.d / 2 + radius)) this.blocked[r * this.cols + c] = 1;
    }
  }
  center(c: number, r: number): Point { return { x: this.bounds.minX + (c + 0.5) * this.cell, z: this.bounds.minZ + (r + 0.5) * this.cell }; }
  private toCell(p: Point): [number, number] {
    return [
      Math.min(this.cols - 1, Math.max(0, Math.floor((p.x - this.bounds.minX) / this.cell))),
      Math.min(this.rows - 1, Math.max(0, Math.floor((p.z - this.bounds.minZ) / this.cell))),
    ];
  }
  isBlocked(p: Point): boolean { const [c, r] = this.toCell(p); return this.blocked[r * this.cols + c] === 1; }

  private nearestFree(c0: number, r0: number): number {
    for (let ring = 0; ring < 12; ring++) for (let dr = -ring; dr <= ring; dr++) for (let dc = -ring; dc <= ring; dc++) {
      if (Math.max(Math.abs(dr), Math.abs(dc)) !== ring) continue;
      const c = c0 + dc, r = r0 + dr;
      if (c >= 0 && r >= 0 && c < this.cols && r < this.rows && !this.blocked[r * this.cols + c]) return r * this.cols + c;
    }
    return -1;
  }

  lineClear(a: Point, b: Point): boolean {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (this.cell * 0.4));
    for (let i = 1; i < n; i++) if (this.isBlocked({ x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n })) return false;
    return true;
  }

  /** A* with corner cutting blocked, then straightened. Returns null when there is no way through. */
  find(from: Point, to: Point): Point[] | null {
    const [sc, sr] = this.toCell(from), [tc, tr] = this.toCell(to);
    const start = this.nearestFree(sc, sr), goal = this.nearestFree(tc, tr);
    if (start < 0 || goal < 0) return null;
    const g = new Float32Array(this.blocked.length).fill(Infinity);
    const f = new Float32Array(this.blocked.length).fill(Infinity);
    const came = new Int32Array(this.blocked.length).fill(-1);
    const done = new Uint8Array(this.blocked.length);
    const gc = goal % this.cols, gr = Math.floor(goal / this.cols);
    const h = (i: number) => { const dx = Math.abs((i % this.cols) - gc), dy = Math.abs(Math.floor(i / this.cols) - gr); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
    const heap: number[] = [];
    const push = (i: number) => {
      heap.push(i);
      let k = heap.length - 1;
      while (k > 0) { const p = (k - 1) >> 1; if (f[heap[p]!]! <= f[heap[k]!]!) break; [heap[p], heap[k]] = [heap[k]!, heap[p]!]; k = p; }
    };
    const pop = () => {
      const top = heap[0]!, last = heap.pop()!;
      if (heap.length) {
        heap[0] = last;
        for (let k = 0; ;) {
          const l = k * 2 + 1, r = l + 1;
          let m = k;
          if (l < heap.length && f[heap[l]!]! < f[heap[m]!]!) m = l;
          if (r < heap.length && f[heap[r]!]! < f[heap[m]!]!) m = r;
          if (m === k) break;
          [heap[m], heap[k]] = [heap[k]!, heap[m]!];
          k = m;
        }
      }
      return top;
    };
    g[start] = 0; f[start] = h(start); push(start);
    while (heap.length) {
      const i = pop();
      if (done[i]) continue;
      done[i] = 1;
      if (i === goal) break;
      const c = i % this.cols, r = Math.floor(i / this.cols);
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nc = c + dc, nr = r + dr;
        if (nc < 0 || nr < 0 || nc >= this.cols || nr >= this.rows) continue;
        const j = nr * this.cols + nc;
        if (this.blocked[j] || done[j]) continue;
        if (dr && dc && (this.blocked[r * this.cols + nc] || this.blocked[nr * this.cols + c])) continue;
        const cost = g[i]! + (dr && dc ? 1.414 : 1);
        if (cost < g[j]!) { g[j] = cost; f[j] = cost + h(j); came[j] = i; push(j); }
      }
    }
    if (!done[goal]) return null;
    const cells: Point[] = [];
    for (let i = goal; i !== -1; i = came[i]!) cells.push(this.center(i % this.cols, Math.floor(i / this.cols)));
    cells.reverse();
    const out: Point[] = [];
    let anchor: Point = cells[0]!;
    for (let k = 1; k < cells.length; k++) {
      if (k + 1 < cells.length && this.lineClear(anchor, cells[k + 1]!)) continue;
      out.push(cells[k]!);
      anchor = cells[k]!;
    }
    if (!out.length) out.push(cells[cells.length - 1]!);
    if (!this.isBlocked(to)) out[out.length - 1] = { ...to };
    return out;
  }
}

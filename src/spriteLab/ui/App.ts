import type { PreviewScene } from '../scene/PreviewScene';
import { SPRITE_REGISTRY, listSlotsOf, getAnimation } from '../registry';
import type { SpriteEntry } from '../registry/types';

const LABELS: Record<string, string> = {
  idle: 'Idle', walk: 'Walk', attack: 'Attack', attacked: 'Attacked', death: 'Death',
  flight: '비행', impact: '피격', dissipate: '소멸',
};

interface AppState {
  entryId: string | null;
  slot: string | null;
  fps: number;
  loop: boolean;
  flipX: boolean;
  scale: number;
  showOrigin: boolean;
  showBBox: boolean;
  bgDark: boolean;
}

export class App {
  private state: AppState = {
    entryId: null, slot: null,
    fps: 10, loop: true, flipX: false, scale: 2,
    showOrigin: false, showBBox: false, bgDark: true,
  };

  private searchFilter = '';

  constructor(private readonly scene: PreviewScene) {}

  init(): void {
    this.renderTree();
    this.bindControls();
    this.scene.onUpdate((status) => {
      const slider = $<HTMLInputElement>('#sl-frame');
      const label = $('#sl-frame-val');
      if (slider && status.totalFrames > 0) {
        slider.max = String(status.totalFrames - 1);
        slider.disabled = false;
        if (document.activeElement !== slider) {
          slider.value = String(status.frame);
        }
      }
      if (label) label.textContent = `${status.frame} / ${Math.max(0, status.totalFrames - 1)}`;
    });
  }

  // ── tree ───────────────────────────────────────────────
  private renderTree(): void {
    const root = $('#sl-tree')!;
    root.innerHTML = '';

    const byCategory = new Map<string, Map<string, SpriteEntry[]>>([
      ['유닛', new Map()],
      ['투사체', new Map()],
    ]);

    for (const entry of SPRITE_REGISTRY) {
      if (!this.matchesFilter(entry)) continue;
      const catKey = entry.kind === 'unit' ? '유닛' : '투사체';
      const group = (entry.kind === 'unit' ? entry.group : entry.group) ?? '기타';
      const map = byCategory.get(catKey)!;
      if (!map.has(group)) map.set(group, []);
      map.get(group)!.push(entry);
    }

    for (const [cat, groupMap] of byCategory) {
      if (groupMap.size === 0) continue;
      const catEl = document.createElement('div');
      catEl.className = 'sl-tree-category';
      catEl.textContent = cat;
      root.appendChild(catEl);

      for (const [group, entries] of groupMap) {
        const gEl = document.createElement('div');
        gEl.className = 'sl-tree-group';
        gEl.textContent = group;
        root.appendChild(gEl);

        for (const entry of entries) {
          const btn = document.createElement('button');
          btn.className = 'sl-tree-entry';
          btn.dataset.id = entry.id;
          if (this.state.entryId === entry.id) btn.classList.add('active');
          btn.innerHTML = `${escapeHtml(entry.displayName)}<small>${escapeHtml(entry.id)}</small>`;
          btn.addEventListener('click', () => this.selectEntry(entry));
          root.appendChild(btn);
        }
      }
    }
  }

  private matchesFilter(entry: SpriteEntry): boolean {
    if (!this.searchFilter) return true;
    const q = this.searchFilter.toLowerCase();
    return (
      entry.id.toLowerCase().includes(q) ||
      entry.displayName.toLowerCase().includes(q) ||
      (entry.group ?? '').toLowerCase().includes(q)
    );
  }

  // ── selection ──────────────────────────────────────────
  private selectEntry(entry: SpriteEntry): void {
    this.state.entryId = entry.id;
    const slots = listSlotsOf(entry);
    this.state.slot = slots[0] ?? null;
    this.renderTree();
    this.renderMeta(entry);
    this.renderStates(entry);
    this.playCurrent();
  }

  private renderMeta(entry: SpriteEntry): void {
    $('#sl-title')!.textContent = entry.displayName;
    const sub = $('#sl-subtitle')!;
    const kindLabel = entry.kind === 'unit' ? '유닛' : '투사체';
    const group = entry.group ?? '';
    sub.textContent = `${kindLabel} · ${group} · ${entry.id}${entry.note ? ` — ${entry.note}` : ''}`;
    $('#sl-empty-hint')!.classList.add('hidden');
    this.updateMetaJson(entry);
  }

  private renderStates(entry: SpriteEntry): void {
    const container = $('#sl-state-buttons')!;
    container.innerHTML = '';
    const slots = listSlotsOf(entry);
    for (const slot of slots) {
      const btn = document.createElement('button');
      btn.className = 'sl-chip' + (this.state.slot === slot ? ' active' : '');
      btn.textContent = LABELS[slot] ?? slot;
      btn.addEventListener('click', () => {
        this.state.slot = slot;
        this.renderStates(entry);
        this.playCurrent();
      });
      container.appendChild(btn);
    }
  }

  private updateMetaJson(entry: SpriteEntry): void {
    const el = $('#sl-meta-json');
    if (!el) return;
    el.textContent = JSON.stringify(entry, null, 2);
  }

  // ── controls ───────────────────────────────────────────
  private bindControls(): void {
    $<HTMLInputElement>('#sl-search-input')!.addEventListener('input', (e) => {
      this.searchFilter = (e.target as HTMLInputElement).value;
      this.renderTree();
    });

    const fps = $<HTMLInputElement>('#sl-fps')!;
    fps.addEventListener('input', () => {
      this.state.fps = Number(fps.value);
      $('#sl-fps-val')!.textContent = String(this.state.fps);
      this.scene.setOptions({ fps: this.state.fps });
    });

    const scale = $<HTMLInputElement>('#sl-scale')!;
    scale.addEventListener('input', () => {
      this.state.scale = Number(scale.value);
      $('#sl-scale-val')!.textContent = `${this.state.scale.toFixed(1)}x`;
      this.scene.setOptions({ scale: this.state.scale });
    });

    const loop = $<HTMLInputElement>('#sl-loop')!;
    loop.addEventListener('change', () => {
      this.state.loop = loop.checked;
      this.scene.setOptions({ loop: this.state.loop });
    });

    const flip = $<HTMLInputElement>('#sl-flip')!;
    flip.addEventListener('change', () => {
      this.state.flipX = flip.checked;
      this.scene.setOptions({ flipX: this.state.flipX });
    });

    const origin = $<HTMLInputElement>('#sl-origin')!;
    origin.addEventListener('change', () => {
      this.state.showOrigin = origin.checked;
      this.scene.setOptions({ showOrigin: this.state.showOrigin });
    });

    const bbox = $<HTMLInputElement>('#sl-bbox')!;
    bbox.addEventListener('change', () => {
      this.state.showBBox = bbox.checked;
      this.scene.setOptions({ showBBox: this.state.showBBox });
    });

    const bg = $<HTMLInputElement>('#sl-bg-dark')!;
    bg.addEventListener('change', () => {
      this.state.bgDark = bg.checked;
      this.scene.setOptions({ bgDark: this.state.bgDark });
    });

    $('#sl-replay')!.addEventListener('click', () => this.scene.replay());
    $('#sl-pause')!.addEventListener('click', () => this.scene.pause());
    $('#sl-step-next')!.addEventListener('click', () => this.scene.stepFrame(1));
    $('#sl-step-prev')!.addEventListener('click', () => this.scene.stepFrame(-1));

    // FPS 프리셋 칩
    document.querySelectorAll<HTMLButtonElement>('#sl-fps-presets .sl-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const v = Number(chip.dataset.fps);
        if (!v) return;
        this.state.fps = v;
        fps.value = String(v);
        $('#sl-fps-val')!.textContent = String(v);
        this.scene.setOptions({ fps: v });
      });
    });

    // 키보드 단축키: ← → (프레임 스텝), Space (재생/일시정지), R (replay)
    document.addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return;
      if (e.key === 'ArrowRight') { e.preventDefault(); this.scene.stepFrame(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); this.scene.stepFrame(-1); }
      else if (e.key === ' ') { e.preventDefault(); this.togglePause(); }
      else if (e.key === 'r' || e.key === 'R') { this.scene.replay(); }
    });

    const frame = $<HTMLInputElement>('#sl-frame')!;
    frame.addEventListener('input', () => {
      this.scene.gotoFrame(Number(frame.value));
    });
  }

  private paused = false;
  private togglePause(): void {
    if (this.paused) { this.scene.resume(); this.paused = false; }
    else { this.scene.pause(); this.paused = true; }
  }

  private playCurrent(): void {
    if (!this.state.entryId || !this.state.slot) return;
    const entry = SPRITE_REGISTRY.find((e) => e.id === this.state.entryId);
    if (!entry) return;
    const anim = getAnimation(entry, this.state.slot);
    if (!anim) return;

    // 새 엔트리 선택 시 등록된 fps/loop 를 UI 에 반영.
    this.state.fps = anim.fps;
    this.state.loop = anim.loop;
    $<HTMLInputElement>('#sl-fps')!.value = String(anim.fps);
    $('#sl-fps-val')!.textContent = String(anim.fps);
    $<HTMLInputElement>('#sl-loop')!.checked = anim.loop;

    this.scene.show(entry, this.state.slot, {
      fps: this.state.fps,
      loop: this.state.loop,
      flipX: this.state.flipX,
      scale: this.state.scale,
      showOrigin: this.state.showOrigin,
      showBBox: this.state.showBBox,
      bgDark: this.state.bgDark,
    }).catch((err) => {
      const hint = $('#sl-empty-hint');
      if (hint) {
        hint.classList.remove('hidden');
        hint.textContent = `로드 실패: ${err.message ?? err}`;
      }
    });
  }
}

function $<T extends HTMLElement = HTMLElement>(sel: string): T | null {
  return document.querySelector(sel) as T | null;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c] as string));
}

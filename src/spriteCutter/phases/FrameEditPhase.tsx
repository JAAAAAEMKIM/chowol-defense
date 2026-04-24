import { useState, useRef, useEffect } from 'react';
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, arrayMove, rectSortingStrategy } from '@dnd-kit/sortable';
import { FrameCard } from '../components/FrameCard';
import { AnimationPlayer } from '../components/AnimationPlayer';
import { buildPlan, drawSheet, type FrameSelection } from '../core/frameBuilder';
import { saveSprite } from '../core/saveSprite';
import type { CellRect } from '../core/sliceMath';
import type { CutterSource } from '../types';

interface Props {
  source: CutterSource;
  cells: readonly CellRect[];
  onBack: () => void;
}

interface OrderedEntry {
  id: string;          // "cell-<index>"
  cellIndex: number;
  used: boolean;
}

export function FrameEditPhase({ source, cells, onBack }: Props) {
  const [entries, setEntries] = useState<OrderedEntry[]>(() =>
    cells.map((_, i) => ({ id: `cell-${i}`, cellIndex: i, used: true })),
  );
  const [name, setName] = useState(source.label.replace(/\..+$/, '').replace(/[^a-z0-9_]/gi, '_').toLowerCase());
  const [slot, setSlot] = useState('flight');
  const [fps, setFps] = useState(10);
  const [loop, setLoop] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveResult, setSaveResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setEntries((prev) => {
        const oldIdx = prev.findIndex((e) => e.id === active.id);
        const newIdx = prev.findIndex((e) => e.id === over.id);
        return arrayMove(prev, oldIdx, newIdx);
      });
    }
  };

  const toggleUse = (cellIndex: number) => {
    setEntries((prev) => prev.map((e) => e.cellIndex === cellIndex ? { ...e, used: !e.used } : e));
  };

  const selections: FrameSelection[] = entries.map((e, i) => ({
    cellIndex: e.cellIndex,
    used: e.used,
    order: i,
  }));
  const plan = buildPlan(cells, selections);

  // Preview 업데이트
  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas) return;
    if (plan.ordered.length === 0) {
      canvas.width = 0;
      canvas.height = 0;
      return;
    }
    drawSheet(source.image, plan, canvas);
  }, [source.image, plan]);

  const usedCount = entries.filter((e) => e.used).length;

  const onSave = async () => {
    if (!name.trim()) { setSaveResult({ ok: false, msg: 'name 필요' }); return; }
    setSaving(true);
    setSaveResult(null);
    const r = await saveSprite({
      name: name.trim(), slot: slot.trim() || 'flight', fps, loop,
      sourceImage: source.image, cells, selections,
      sourcePath: source.assetPath,
    });
    setSaving(false);
    if (r.ok) {
      setSaveResult({ ok: true, msg: `저장 성공: ${r.pngPath} (${plan.ordered.length}f, ${plan.cellW}×${plan.cellH})` });
    } else {
      setSaveResult({ ok: false, msg: `저장 실패: ${r.error}` });
    }
  };

  return (
    <>
      <aside className="panel left">
        <div className="form-group">
          <button className="btn" onClick={onBack}>↩ 슬라이스 단계로</button>
        </div>
        <div className="form-group">
          <label>Name</label>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="firen_ball" />
        </div>
        <div className="form-group">
          <label>Slot</label>
          <select value={slot} onChange={(e) => setSlot(e.target.value)}>
            <option value="flight">flight</option>
            <option value="impact">impact</option>
            <option value="dissipate">dissipate</option>
            <option value="idle">idle</option>
            <option value="walk">walk</option>
            <option value="attack">attack</option>
            <option value="attacked">attacked</option>
            <option value="death">death</option>
          </select>
        </div>
        <div className="form-row">
          <div>
            <label>FPS</label>
            <input type="number" value={fps} min={1} max={60} onChange={(e) => setFps(Number(e.target.value) || 10)} />
          </div>
          <div>
            <label>Loop</label>
            <select value={loop ? '1' : '0'} onChange={(e) => setLoop(e.target.value === '1')}>
              <option value="1">loop</option>
              <option value="0">one-shot</option>
            </select>
          </div>
        </div>

        <hr style={{ border: 0, borderTop: '1px solid var(--border)', margin: '12px 0' }} />

        <div className="form-group">
          <label>사용 프레임</label>
          <div className="helper">
            <b>{usedCount}</b> / {entries.length} used<br />
            Sheet: <b>{plan.cellW}×{plan.cellH}</b> cell × <b>{plan.ordered.length}</b> frames
          </div>
        </div>

        <div className="form-group">
          <button className="btn primary" style={{ width: '100%' }} disabled={saving || usedCount === 0} onClick={onSave}>
            {saving ? '저장 중...' : '💾 저장'}
          </button>
          {saveResult && (
            <div className={`save-result ${saveResult.ok ? 'ok' : 'err'}`}>{saveResult.msg}</div>
          )}
        </div>
      </aside>

      <div className="stage" style={{ overflow: 'auto' }}>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={entries.map((e) => e.id)} strategy={rectSortingStrategy}>
            <div className="frames-grid">
              {entries.map((e, i) => (
                <FrameCard
                  key={e.id}
                  id={e.id}
                  index={i}
                  cell={cells[e.cellIndex]}
                  image={source.image}
                  used={e.used}
                  onToggleUse={() => toggleUse(e.cellIndex)}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      </div>

      <aside className="panel right">
        <h3 style={{ margin: '0 0 8px', fontSize: 14 }}>애니메이션 미리보기</h3>
        <AnimationPlayer image={source.image} plan={plan} initialFps={fps} />

        <hr style={{ border: 0, borderTop: '1px solid var(--border)', margin: '16px 0' }} />
        <h3 style={{ margin: '0 0 8px', fontSize: 14 }}>최종 Sheet</h3>
        <div className="helper">
          cellW=<b>{plan.cellW}</b> cellH=<b>{plan.cellH}</b> · {plan.ordered.length}f<br />
          sheet {plan.cellW * plan.ordered.length}×{plan.cellH}
        </div>
        <div style={{ marginTop: 6, background: '#000', padding: 8, borderRadius: 4, overflow: 'auto' }}>
          <canvas ref={previewRef} style={{ imageRendering: 'pixelated', display: 'block' }} />
        </div>

        <hr style={{ border: 0, borderTop: '1px solid var(--border)', margin: '16px 0' }} />
        <h3 style={{ margin: '0 0 8px', fontSize: 14 }}>도움말</h3>
        <ul className="helper" style={{ paddingLeft: 18 }}>
          <li>frame card 드래그 → 순서 변경</li>
          <li>체크박스 → use 토글 (unused 는 sheet 제외)</li>
          <li>저장 = <code>public/assets/sprites/cut/&lt;name&gt;_&lt;slot&gt;.png</code></li>
          <li>Sprite Lab 새로고침 시 반영</li>
        </ul>
      </aside>
    </>
  );
}

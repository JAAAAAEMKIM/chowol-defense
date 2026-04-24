import { useState, useEffect } from 'react';
import { SpriteCanvas } from '../components/SpriteCanvas';
import { FrameThumbnails } from '../components/FrameThumbnails';
import { CropRect } from '../components/CropRect';
import { computeCells, type CellRect, type SliceSpec } from '../core/sliceMath';
import type { CutterSource } from '../types';

interface Props {
  source: CutterSource;
  spec: SliceSpec;
  onSpecChange: (s: SliceSpec) => void;
  onReset: () => void;
  onConfirm: (cells: CellRect[]) => void;
}

export function SlicePhase({ source, spec, onSpecChange, onReset, onConfirm }: Props) {
  const [scale, setScale] = useState(1);
  const cells = computeCells(spec);

  const set = <K extends keyof SliceSpec>(k: K, v: SliceSpec[K]) => onSpecChange({ ...spec, [k]: v });

  useEffect(() => {
    // 원본 이미지 크기 자동 주입
    if (spec.imageW !== source.image.naturalWidth || spec.imageH !== source.image.naturalHeight) {
      onSpecChange({ ...spec, imageW: source.image.naturalWidth, imageH: source.image.naturalHeight });
    }
  }, [source.image.naturalWidth, source.image.naturalHeight]); // eslint-disable-line react-hooks/exhaustive-deps

  const nf = (v: string): number => Math.max(0, Number(v) || 0);

  return (
    <>
      <aside className="panel left">
        <div className="form-group">
          <button className="btn" onClick={onReset}>↩ 다른 소스 선택</button>
        </div>
        <div className="form-group">
          <label>소스</label>
          <div className="helper">{source.label}<br />{source.image.naturalWidth}×{source.image.naturalHeight}</div>
        </div>
        <hr style={{ border: 0, borderTop: '1px solid var(--border)', margin: '12px 0' }} />

        <div className="form-group">
          <label>Offset (px)</label>
          <div className="form-row">
            <div>
              <label>Top</label>
              <input type="number" value={spec.offsetTop} onChange={(e) => set('offsetTop', nf(e.target.value))} />
            </div>
            <div>
              <label>Bottom</label>
              <input type="number" value={spec.offsetBottom} onChange={(e) => set('offsetBottom', nf(e.target.value))} />
            </div>
          </div>
          <div className="form-row" style={{ marginTop: 6 }}>
            <div>
              <label>Left</label>
              <input type="number" value={spec.offsetLeft} onChange={(e) => set('offsetLeft', nf(e.target.value))} />
            </div>
            <div>
              <label>Right</label>
              <input type="number" value={spec.offsetRight} onChange={(e) => set('offsetRight', nf(e.target.value))} />
            </div>
          </div>
        </div>

        <div className="form-group">
          <label>Grid</label>
          <div className="form-row">
            <div>
              <label>Rows</label>
              <input type="number" value={spec.rows} min={0} onChange={(e) => set('rows', nf(e.target.value))} />
            </div>
            <div>
              <label>Cols</label>
              <input type="number" value={spec.cols} min={0} onChange={(e) => set('cols', nf(e.target.value))} />
            </div>
          </div>
        </div>

        <div className="form-group">
          <label>Gap (px)</label>
          <div className="form-row">
            <div>
              <label>gapX</label>
              <input type="number" value={spec.gapX} onChange={(e) => set('gapX', nf(e.target.value))} />
            </div>
            <div>
              <label>gapY</label>
              <input type="number" value={spec.gapY} onChange={(e) => set('gapY', nf(e.target.value))} />
            </div>
          </div>
        </div>

        <div className="form-group">
          <label>Zoom</label>
          <input
            type="range"
            min="0.25"
            max="8"
            step="0.05"
            value={scale}
            onChange={(e) => setScale(Number(e.target.value))}
            style={{ width: '100%' }}
          />
          <div className="helper">{(scale * 100).toFixed(0)}% (Ctrl/⌘+Wheel 로도 조절)</div>
        </div>

        <div className="form-group">
          <button
            className="btn primary"
            style={{ width: '100%' }}
            disabled={cells.length === 0}
            onClick={() => onConfirm(cells)}
          >
            ✂ {cells.length} cells 자르기 → 프레임 편집으로
          </button>
        </div>
      </aside>

      <div className="stage">
        <SpriteCanvas
          image={source.image}
          cells={cells}
          scale={scale}
          onScaleChange={setScale}
          overlay={<CropRect spec={spec} onSpecChange={onSpecChange} scale={scale} />}
        />
      </div>

      <aside className="panel right">
        <h3 style={{ margin: '0 0 8px', fontSize: 14 }}>잘린 Frame 미리보기</h3>
        <div className="helper" style={{ marginBottom: 8 }}>
          총 <b>{cells.length}</b> cells{cells[0] && <> · <b>{cells[0].w}×{cells[0].h}</b></>}
        </div>
        <FrameThumbnails image={source.image} cells={cells} scale={2} maxThumbWidth={140} />

        <hr style={{ border: 0, borderTop: '1px solid var(--border)', margin: '16px 0' }} />
        <h3 style={{ margin: '0 0 8px', fontSize: 14 }}>정보</h3>
        <div className="helper">
          usable 영역:<br />
          <code style={{ fontSize: 11 }}>
            x={spec.offsetLeft}, y={spec.offsetTop},<br />
            w={spec.imageW - spec.offsetLeft - spec.offsetRight},<br />
            h={spec.imageH - spec.offsetTop - spec.offsetBottom}
          </code>
        </div>
        <hr style={{ border: 0, borderTop: '1px solid var(--border)', margin: '16px 0' }} />
        <h3 style={{ margin: '0 0 8px', fontSize: 14 }}>가이드</h3>
        <ul className="helper" style={{ paddingLeft: 18 }}>
          <li>좌측 입력으로 grid 맞추기</li>
          <li>빨간 박스 = 잘릴 cell</li>
          <li>우측 썸네일 = 실제 잘린 모양</li>
          <li>맞으면 ✂ 버튼으로 다음 phase</li>
        </ul>
      </aside>
    </>
  );
}

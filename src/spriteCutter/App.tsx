import { useState, useEffect } from 'react';
import { SlicePhase } from './phases/SlicePhase';
import { FrameEditPhase } from './phases/FrameEditPhase';
import type { CutterSource, Phase } from './types';
import type { CellRect, SliceSpec } from './core/sliceMath';

const DEFAULT_SPEC: SliceSpec = {
  imageW: 0, imageH: 0,
  offsetLeft: 0, offsetTop: 0, offsetRight: 0, offsetBottom: 0,
  rows: 1, cols: 4, gapX: 0, gapY: 0,
};

async function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`failed to load: ${url}`));
    img.src = url;
  });
}

function SourcePicker({ onPick }: { onPick: (s: CutterSource) => void }) {
  const [assets, setAssets] = useState<string[]>([]);
  const [selected, setSelected] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    fetch('/api/list-assets')
      .then((r) => r.ok ? r.json() : [])
      .then((list) => setAssets(list.filter((p: string) => p.endsWith('.png'))))
      .catch(() => {});
  }, []);

  const loadAsset = async (path: string) => {
    setLoading(true);
    setErr('');
    try {
      const image = await loadImage(`/${path}`);
      onPick({ label: path.split('/').pop() ?? path, image, origin: 'asset', assetPath: path });
    } catch (e) {
      setErr(String(e));
    }
    setLoading(false);
  };

  const loadUpload = async (file: File) => {
    setLoading(true);
    setErr('');
    try {
      const url = URL.createObjectURL(file);
      const image = await loadImage(url);
      onPick({ label: file.name, image, origin: 'upload' });
    } catch (e) {
      setErr(String(e));
    }
    setLoading(false);
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1, padding: 40 }}>
      <div style={{ maxWidth: 560, width: '100%' }}>
        <h2 style={{ margin: '0 0 16px' }}>Sprite 선택</h2>
        <div className="form-group">
          <label>프로젝트 Asset 선택</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <select value={selected} onChange={(e) => setSelected(e.target.value)} style={{ flex: 1 }}>
              <option value="">-- 파일 선택 --</option>
              {assets.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            <button className="btn primary" disabled={!selected || loading} onClick={() => loadAsset(selected)}>열기</button>
          </div>
          <div className="helper">{assets.length} PNG 발견</div>
        </div>

        <div className="form-group">
          <label>또는 로컬 PNG 업로드</label>
          <input type="file" accept="image/png" onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) loadUpload(f);
          }} />
          <div className="helper warn">업로드 본은 저장 시 "원본 경로" 없이 기록됨</div>
        </div>

        {loading && <div className="helper">로드 중...</div>}
        {err && <div className="error">{err}</div>}
      </div>
    </div>
  );
}

export function App() {
  const [source, setSource] = useState<CutterSource | null>(null);
  const [phase, setPhase] = useState<Phase>('slice');
  const [spec, setSpec] = useState<SliceSpec>(DEFAULT_SPEC);
  const [confirmedCells, setConfirmedCells] = useState<readonly CellRect[]>([]);

  return (
    <>
      <header className="cutter-header">
        <h1>✂ Sprite Cutter</h1>
        <nav>
          <a href="/sprite-lab.html">← Sprite Lab</a>
        </nav>
      </header>

      {source && (
        <div className="phase-tabs">
          <button className={`phase-tab ${phase === 'slice' ? 'active' : ''}`} onClick={() => setPhase('slice')}>
            1. Slice
          </button>
          <button
            className={`phase-tab ${phase === 'frame' ? 'active' : ''}`}
            disabled={confirmedCells.length === 0}
            onClick={() => setPhase('frame')}
          >
            2. Frame Edit {confirmedCells.length > 0 && `(${confirmedCells.length})`}
          </button>
        </div>
      )}

      <div className="phase-body">
        {!source && <SourcePicker onPick={setSource} />}
        {source && phase === 'slice' && (
          <SlicePhase
            source={source}
            spec={spec}
            onSpecChange={setSpec}
            onReset={() => { setSource(null); setConfirmedCells([]); setSpec(DEFAULT_SPEC); }}
            onConfirm={(cells) => { setConfirmedCells(cells); setPhase('frame'); }}
          />
        )}
        {source && phase === 'frame' && confirmedCells.length > 0 && (
          <FrameEditPhase
            source={source}
            cells={confirmedCells}
            onBack={() => setPhase('slice')}
          />
        )}
      </div>
    </>
  );
}

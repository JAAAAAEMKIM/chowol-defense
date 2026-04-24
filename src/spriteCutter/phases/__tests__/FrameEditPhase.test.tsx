import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FrameEditPhase } from '../FrameEditPhase';
import type { CutterSource } from '../../types';
import type { CellRect } from '../../core/sliceMath';

function makeFakeImage(w = 320, h = 80): HTMLImageElement {
  const img = new Image();
  Object.defineProperty(img, 'naturalWidth', { value: w });
  Object.defineProperty(img, 'naturalHeight', { value: h });
  return img;
}

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
    drawImage: vi.fn(), clearRect: vi.fn(), imageSmoothingEnabled: false,
  })) as unknown as HTMLCanvasElement['getContext'];
  // 보장: matchMedia 는 없을 수도
});

const CELLS: CellRect[] = [
  { row: 0, col: 0, x: 0,   y: 0, w: 80, h: 80 },
  { row: 0, col: 1, x: 80,  y: 0, w: 80, h: 80 },
  { row: 0, col: 2, x: 160, y: 0, w: 80, h: 80 },
  { row: 0, col: 3, x: 240, y: 0, w: 80, h: 80 },
];

describe('FrameEditPhase', () => {
  it('renders a card per cell with default-used state', () => {
    const source: CutterSource = { label: 'x.png', image: makeFakeImage(), origin: 'upload' };
    render(<FrameEditPhase source={source} cells={CELLS} onBack={() => {}} />);
    // 4 checkbox (use toggle)
    const checkboxes = screen.getAllByRole('checkbox').filter((c) => (c.getAttribute('aria-label') ?? c.parentElement?.textContent ?? '').includes('use'));
    expect(checkboxes).toHaveLength(4);
    expect(checkboxes.every((c) => (c as HTMLInputElement).checked)).toBe(true);
  });

  it('toggles use state when checkbox clicked', () => {
    const source: CutterSource = { label: 'x.png', image: makeFakeImage(), origin: 'upload' };
    render(<FrameEditPhase source={source} cells={CELLS} onBack={() => {}} />);
    const first = screen.getAllByRole('checkbox').filter((c) => (c.getAttribute('aria-label') ?? c.parentElement?.textContent ?? '').includes('use'))[0] as HTMLInputElement;
    expect(first.checked).toBe(true);
    fireEvent.click(first);
    expect((screen.getAllByRole('checkbox').filter((c) => (c.getAttribute('aria-label') ?? c.parentElement?.textContent ?? '').includes('use'))[0] as HTMLInputElement).checked).toBe(false);
  });

  it('shows used count reflecting toggles', () => {
    const source: CutterSource = { label: 'x.png', image: makeFakeImage(), origin: 'upload' };
    const { container } = render(<FrameEditPhase source={source} cells={CELLS} onBack={() => {}} />);
    expect(container.textContent).toMatch(/4\s*\/\s*4\s*used/);
    fireEvent.click(screen.getAllByRole('checkbox').filter((c) => (c.getAttribute('aria-label') ?? c.parentElement?.textContent ?? '').includes('use'))[0]);
    expect(container.textContent).toMatch(/3\s*\/\s*4\s*used/);
  });

  it('disables Save when zero used', () => {
    const source: CutterSource = { label: 'x.png', image: makeFakeImage(), origin: 'upload' };
    render(<FrameEditPhase source={source} cells={CELLS} onBack={() => {}} />);
    // toggle 모두 off
    const checks = screen.getAllByRole('checkbox').filter((c) => (c.getAttribute('aria-label') ?? c.parentElement?.textContent ?? '').includes('use')) as HTMLInputElement[];
    checks.forEach((c) => fireEvent.click(c));
    const saveBtn = screen.getByRole('button', { name: /저장/ });
    expect(saveBtn).toBeDisabled();
  });

  it('calls onBack when 슬라이스 단계로 clicked', () => {
    const source: CutterSource = { label: 'x.png', image: makeFakeImage(), origin: 'upload' };
    const onBack = vi.fn();
    render(<FrameEditPhase source={source} cells={CELLS} onBack={onBack} />);
    fireEvent.click(screen.getByRole('button', { name: /슬라이스 단계로/ }));
    expect(onBack).toHaveBeenCalled();
  });
});

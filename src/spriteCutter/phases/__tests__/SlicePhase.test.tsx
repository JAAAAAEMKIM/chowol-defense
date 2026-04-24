import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SlicePhase } from '../SlicePhase';
import type { CutterSource } from '../../types';
import type { SliceSpec } from '../../core/sliceMath';

// jsdom 은 HTMLImageElement 를 제공하지만 naturalWidth/Height 를 load 없이 못 채운다.
// 테스트용 fake image.
function makeFakeImage(w: number, h: number): HTMLImageElement {
  const img = new Image();
  Object.defineProperty(img, 'naturalWidth', { value: w });
  Object.defineProperty(img, 'naturalHeight', { value: h });
  return img;
}

beforeAll(() => {
  // jsdom 의 CanvasRenderingContext2D stub (drawImage 등 no-op)
  HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
    drawImage: vi.fn(),
    clearRect: vi.fn(),
    imageSmoothingEnabled: false,
  })) as unknown as HTMLCanvasElement['getContext'];
});

const DEFAULT_SPEC: SliceSpec = {
  imageW: 320, imageH: 80,
  offsetLeft: 0, offsetTop: 0, offsetRight: 0, offsetBottom: 0,
  rows: 1, cols: 4, gapX: 0, gapY: 0,
};

describe('SlicePhase', () => {
  it('shows cell count based on current spec', () => {
    const source: CutterSource = { label: 'test.png', image: makeFakeImage(320, 80), origin: 'upload' };
    render(
      <SlicePhase
        source={source}
        spec={DEFAULT_SPEC}
        onSpecChange={() => {}}
        onReset={() => {}}
        onConfirm={() => {}}
      />,
    );
    expect(screen.getByRole('button', { name: /4 cells 자르기/ })).toBeInTheDocument();
    expect(screen.getByText(/잘린 Frame 미리보기/)).toBeInTheDocument();
  });

  it('disables confirm button when no cells', () => {
    const source: CutterSource = { label: 'test.png', image: makeFakeImage(320, 80), origin: 'upload' };
    render(
      <SlicePhase
        source={source}
        spec={{ ...DEFAULT_SPEC, rows: 0 }}
        onSpecChange={() => {}}
        onReset={() => {}}
        onConfirm={() => {}}
      />,
    );
    const btn = screen.getByRole('button', { name: /cells 자르기/ });
    expect(btn).toBeDisabled();
  });

  it('calls onSpecChange when offsetLeft changes', () => {
    const source: CutterSource = { label: 'test.png', image: makeFakeImage(320, 80), origin: 'upload' };
    const onSpecChange = vi.fn();
    render(
      <SlicePhase
        source={source}
        spec={DEFAULT_SPEC}
        onSpecChange={onSpecChange}
        onReset={() => {}}
        onConfirm={() => {}}
      />,
    );
    // 첫 번째 number input 은 Top. Left 는 그다음 row.
    // label 기준으로 찾기
    // number input 순서: Top(0), Bottom(1), Left(2), Right(3), Rows(4), Cols(5), gapX(6), gapY(7)
    const numberInputs = screen.getAllByRole('spinbutton');
    fireEvent.change(numberInputs[2], { target: { value: '5' } });
    expect(onSpecChange).toHaveBeenCalledWith(expect.objectContaining({ offsetLeft: 5 }));
  });

  it('calls onConfirm with computed cells on button click', () => {
    const source: CutterSource = { label: 'test.png', image: makeFakeImage(320, 80), origin: 'upload' };
    const onConfirm = vi.fn();
    render(
      <SlicePhase
        source={source}
        spec={DEFAULT_SPEC}
        onSpecChange={() => {}}
        onReset={() => {}}
        onConfirm={onConfirm}
      />,
    );
    const btn = screen.getByRole('button', { name: /4 cells 자르기/ });
    fireEvent.click(btn);
    expect(onConfirm).toHaveBeenCalledWith(expect.arrayContaining([
      expect.objectContaining({ row: 0, col: 0, x: 0, y: 0, w: 80, h: 80 }),
    ]));
  });

  it('reset button calls onReset', () => {
    const source: CutterSource = { label: 'test.png', image: makeFakeImage(320, 80), origin: 'upload' };
    const onReset = vi.fn();
    render(
      <SlicePhase
        source={source}
        spec={DEFAULT_SPEC}
        onSpecChange={() => {}}
        onReset={onReset}
        onConfirm={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /다른 소스 선택/ }));
    expect(onReset).toHaveBeenCalled();
  });
});

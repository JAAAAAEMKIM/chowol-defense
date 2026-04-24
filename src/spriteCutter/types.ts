import type { CellRect, SliceSpec } from './core/sliceMath';
import type { FrameSelection } from './core/frameBuilder';

export type { CellRect, SliceSpec, FrameSelection };

export interface CutterSource {
  /** 라벨 (저장 시 파일명 기본값 등). */
  label: string;
  /** 원본 이미지 객체 (이미 로드됨). */
  image: HTMLImageElement;
  /** 원본 위치 (URL/업로드 구분). */
  origin: 'asset' | 'upload';
  /** public 내 상대 경로 (asset 일 때만). */
  assetPath?: string;
}

export type Phase = 'slice' | 'frame';

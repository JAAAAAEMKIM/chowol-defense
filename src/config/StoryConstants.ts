/**
 * 스토리 씬 UX 파라미터. 밝은 페이퍼 배경에 어두운 글자 전제.
 */
export const STORY_CONSTANTS = {
  // 타이밍
  TYPEWRITER_MS_PER_CHAR: 30,
  INDICATOR_BLINK_MS: 500,
  FADE_MS: 300,
  /** 씬 전환 wipe (들쭉날쭉 경계) 총 지속시간 */
  WIPE_MS: 500,

  // 대화상자 레이아웃
  DIALOG_HEIGHT_RATIO: 0.4,   // 화면 하단 40%
  DIALOG_PADDING: 32,
  /** 두 슬롯(위/아래 라인) 간 수직 여백 */
  SLOT_VERTICAL_GAP: 20,
  LINE_SPACING: 8,

  // 텍스트 색상 (밝은 페이퍼 기준, 어두운 글자)
  COLOR_SPEECH: '#1a1a1a',     // 검정 계열, bold
  COLOR_THOUGHT: '#555555',     // 짙은 회색 (인용부호로 구분)
  COLOR_NARRATION: '#2a2a2a',   // 어두운 회색

  // 폰트 크기 — 기존 20 → 40 으로 확대
  FONT_SIZE: 40,
  FONT_SIZE_OBJECTIVE_TITLE: 36,
  FONT_SIZE_OBJECTIVE_BODY: 22,

  // Wipe 전환: 들쭉날쭉 zigzag 파형
  /** 경계의 zigzag 진폭 (px, ±) */
  WIPE_ZIGZAG_AMPLITUDE: 24,
  /** 경계를 따라 zigzag 주기 (px) */
  WIPE_ZIGZAG_PERIOD: 48,

  // 터치 타겟
  MIN_TOUCH_TARGET: 44,
} as const;

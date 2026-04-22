/**
 * 스토리 씬 UX 파라미터. 밝은 페이퍼 배경에 어두운 글자 전제.
 */
export const STORY_CONSTANTS = {
  // 타이밍
  TYPEWRITER_MS_PER_CHAR: 30,
  INDICATOR_BLINK_MS: 500,
  FADE_MS: 300,

  // 대화상자 레이아웃
  DIALOG_HEIGHT_RATIO: 0.4,   // 화면 하단 40%
  DIALOG_PADDING: 32,
  LINE_SPACING: 8,

  // 텍스트 색상 (밝은 페이퍼 기준, 어두운 글자)
  COLOR_SPEECH: '#1a1a1a',     // 검정 계열, bold
  COLOR_THOUGHT: '#555555',     // 짙은 회색 (인용부호로 구분)
  COLOR_NARRATION: '#2a2a2a',   // 어두운 회색

  // 폰트 크기
  FONT_SIZE: 20,
  FONT_SIZE_OBJECTIVE_TITLE: 28,
  FONT_SIZE_OBJECTIVE_BODY: 18,

  // 터치 타겟
  MIN_TOUCH_TARGET: 44,
} as const;

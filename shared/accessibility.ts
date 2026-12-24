export type FocusWrapDecision = "first" | "last" | null;

export function decideFocusWrap(input: {
  shiftKey: boolean;
  activeIndex: number;
  focusableCount: number;
}): FocusWrapDecision {
  if (input.focusableCount <= 0) return null;
  if (input.shiftKey && input.activeIndex <= 0) return "last";
  if (!input.shiftKey && input.activeIndex >= input.focusableCount - 1) return "first";
  return null;
}


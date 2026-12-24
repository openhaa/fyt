import { describe, expect, it } from "vitest";
import { decideFocusWrap } from "./accessibility";

describe("decideFocusWrap", () => {
  it("leva Tab do último controle ao primeiro", () => {
    expect(decideFocusWrap({ shiftKey: false, activeIndex: 2, focusableCount: 3 })).toBe("first");
  });

  it("leva Shift+Tab do primeiro controle ao último", () => {
    expect(decideFocusWrap({ shiftKey: true, activeIndex: 0, focusableCount: 3 })).toBe("last");
  });

  it("não interfere no foco entre controles internos", () => {
    expect(decideFocusWrap({ shiftKey: false, activeIndex: 1, focusableCount: 3 })).toBeNull();
  });
});


import { describe, expect, it } from "vitest";
import { equalsInConstantTime, fromHex, toHex, utf8Encode } from "../src/platform/bytes";

describe("utf8Encode", () => {
  it("encodes one, two, three and four byte characters", () => {
    expect(toHex(utf8Encode(""))).toBe("");
    expect(toHex(utf8Encode("ping"))).toBe("70696e67");
    expect(toHex(utf8Encode("café"))).toBe("636166c3a9");
    expect(toHex(utf8Encode("日本語"))).toBe("e697a5e69cace8aa9e");
    expect(toHex(utf8Encode("🍽"))).toBe("f09f8dbd");
  });

  it("keeps a surrogate pair together instead of encoding each half", () => {
    expect(utf8Encode("🍽")).toHaveLength(4);
  });
});

describe("hex", () => {
  it("round trips", () => {
    const bytes = Uint8Array.from([0, 1, 15, 16, 127, 128, 255]);
    expect(Array.from(fromHex(toHex(bytes)))).toEqual(Array.from(bytes));
  });

  it("pads every byte to two characters", () => {
    expect(toHex(Uint8Array.from([0, 5, 255]))).toBe("0005ff");
  });

  it("refuses input that cannot be a byte string", () => {
    expect(() => fromHex("abc")).toThrow();
    expect(() => fromHex("zz")).toThrow();
  });
});

describe("equalsInConstantTime", () => {
  it("is true only for identical byte strings", () => {
    expect(equalsInConstantTime(fromHex("00ff"), fromHex("00ff"))).toBe(true);
    expect(equalsInConstantTime(fromHex("00ff"), fromHex("00fe"))).toBe(false);
    expect(equalsInConstantTime(fromHex("00ff"), fromHex("00ffaa"))).toBe(false);
    expect(equalsInConstantTime(fromHex(""), fromHex(""))).toBe(true);
  });
});

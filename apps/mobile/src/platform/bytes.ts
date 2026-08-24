const HEX_DIGITS = "0123456789abcdef";

/**
 * Backed by a plain ArrayBuffer rather than the default ArrayBufferLike, which is
 * what expo-crypto's BufferSource parameter requires.
 */
export type Bytes = Uint8Array<ArrayBuffer>;

export const allocate = (length: number): Bytes => new Uint8Array(length);

export const copyOf = (bytes: Uint8Array): Bytes => {
  const copy = allocate(bytes.length);
  copy.set(bytes);
  return copy;
};

export const utf8Encode = (text: string): Bytes => {
  const bytes: number[] = [];

  for (let index = 0; index < text.length; index++) {
    let codePoint = text.charCodeAt(index);

    if (codePoint >= 0xd800 && codePoint <= 0xdbff && index + 1 < text.length) {
      const low = text.charCodeAt(index + 1);
      if (low >= 0xdc00 && low <= 0xdfff) {
        codePoint = (codePoint - 0xd800) * 0x400 + (low - 0xdc00) + 0x10000;
        index++;
      }
    }

    if (codePoint < 0x80) {
      bytes.push(codePoint);
    } else if (codePoint < 0x800) {
      bytes.push(0xc0 | (codePoint >> 6), 0x80 | (codePoint & 0x3f));
    } else if (codePoint < 0x10000) {
      bytes.push(
        0xe0 | (codePoint >> 12),
        0x80 | ((codePoint >> 6) & 0x3f),
        0x80 | (codePoint & 0x3f),
      );
    } else {
      bytes.push(
        0xf0 | (codePoint >> 18),
        0x80 | ((codePoint >> 12) & 0x3f),
        0x80 | ((codePoint >> 6) & 0x3f),
        0x80 | (codePoint & 0x3f),
      );
    }
  }

  return Uint8Array.from(bytes);
};

export const toHex = (bytes: Uint8Array): string => {
  let hex = "";
  for (const byte of bytes) {
    hex += HEX_DIGITS[(byte >> 4) & 0x0f];
    hex += HEX_DIGITS[byte & 0x0f];
  }
  return hex;
};

export const fromHex = (hex: string): Bytes => {
  if (hex.length % 2 !== 0) throw new Error("hex string must have an even length");

  const bytes = allocate(hex.length / 2);
  for (let index = 0; index < bytes.length; index++) {
    const byte = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
    if (Number.isNaN(byte)) throw new Error(`hex string has a non hex character at ${index * 2}`);
    bytes[index] = byte;
  }
  return bytes;
};

/** Compares every byte regardless of where the first difference is, so timing leaks nothing. */
export const equalsInConstantTime = (left: Uint8Array, right: Uint8Array): boolean => {
  if (left.length !== right.length) return false;

  let difference = 0;
  for (let index = 0; index < left.length; index++) {
    difference |= (left[index] ?? 0) ^ (right[index] ?? 0);
  }
  return difference === 0;
};

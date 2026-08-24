import * as Crypto from "expo-crypto";
import { allocate, copyOf, utf8Encode, type Bytes } from "./bytes";

const BLOCK_SIZE = 64;
const DIGEST_SIZE = 32;
const INNER_PAD = 0x36;
const OUTER_PAD = 0x5c;

export const GROUP_SECRET_BYTES = 32;

export const randomBytes = (count: number): Bytes => copyOf(Crypto.getRandomBytes(count));

const sha256 = async (data: Bytes): Promise<Bytes> =>
  new Uint8Array(await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, data));

const blockSizedKey = async (key: Bytes): Promise<Bytes> => {
  const shortened = key.length > BLOCK_SIZE ? await sha256(key) : key;
  const padded = allocate(BLOCK_SIZE);
  padded.set(shortened);
  return padded;
};

/** expo-crypto exposes digests but no HMAC, so the construction is assembled here. */
export const hmacSha256 = async (key: Bytes, message: Bytes): Promise<Bytes> => {
  const paddedKey = await blockSizedKey(key);

  const inner = allocate(BLOCK_SIZE + message.length);
  const outer = allocate(BLOCK_SIZE + DIGEST_SIZE);

  for (let index = 0; index < BLOCK_SIZE; index++) {
    const keyByte = paddedKey[index] ?? 0;
    inner[index] = keyByte ^ INNER_PAD;
    outer[index] = keyByte ^ OUTER_PAD;
  }

  inner.set(message, BLOCK_SIZE);
  outer.set(await sha256(inner), BLOCK_SIZE);

  return sha256(outer);
};

export const hmacSha256OfText = (key: Bytes, text: string): Promise<Bytes> =>
  hmacSha256(key, utf8Encode(text));

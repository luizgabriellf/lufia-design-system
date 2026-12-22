/**
 * The quiet tints a face (an `Avatar` or a `Thumbnail` ground) can take: four hues and a neutral one. Each reads the token
 * pair of the same name, `--lufia-color-identity-<tint>-bg` and `-fg`. The order is part of the hash: never reorder it.
 */
export const TINTS = ["1", "2", "3", "4", "neutral"] as const;

export type Tint = (typeof TINTS)[number];

/** A stable index for a string (FNV-1a), so the same key always lands on the same tint, on the server and the client. */
export function tintFor(key: string): Tint {
  let hash = 0x811c9dc5;
  for (let index = 0; index < key.length; index += 1) {
    hash ^= key.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return TINTS[(hash >>> 0) % TINTS.length]!;
}

/** The sizes of a face: 24, 32, 40, 48 and 64px. */
export type FaceSize = "xs" | "sm" | "md" | "lg" | "xl";

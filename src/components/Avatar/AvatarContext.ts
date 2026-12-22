import { createContext } from "react";
import type { FaceSize } from "../internal/tint";

export type AvatarSize = FaceSize;

/** The size an `AvatarGroup` hands to the avatars inside it; an avatar's own `size` wins. */
export const AvatarGroupContext = createContext<AvatarSize | undefined>(undefined);

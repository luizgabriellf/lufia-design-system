import { useCallback, useState } from "react";
import type { SyntheticEvent } from "react";

export type ImageStatus = "none" | "loading" | "loaded" | "error";

/**
 * Tracks whether an `<img>` has loaded or failed. An image that finished before hydration (the server rendered it, so the
 * browser did not wait for React) fires no `load` event afterwards: the callback ref reads `complete` once on mount.
 * A new `src` starts again at `loading`.
 */
export function useImageStatus(src: string | undefined) {
  const [seen, setSeen] = useState<{ src: string | undefined; status: ImageStatus }>({
    src,
    status: "loading",
  });
  const status: ImageStatus = !src ? "none" : seen.src === src ? seen.status : "loading";

  const ref = useCallback(
    (img: HTMLImageElement | null) => {
      if (img?.complete) setSeen({ src, status: img.naturalWidth > 0 ? "loaded" : "error" });
    },
    [src],
  );
  const onLoad = useCallback(
    (event: SyntheticEvent<HTMLImageElement>) => {
      setSeen({ src, status: event.currentTarget.naturalWidth > 0 ? "loaded" : "error" });
    },
    [src],
  );
  const onError = useCallback(() => setSeen({ src, status: "error" }), [src]);

  return { status, props: { ref, onLoad, onError } };
}

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@/integration/yappioClient";

/**
 * Loads data for a page, again every few seconds while `isPending` says it is unfinished, and again whenever the
 * page becomes visible, so a change made elsewhere (another tab, the admin site) shows when the person comes back.
 * `notFound`: the last load answered 404, e.g. the document was deleted.
 */
export function useLoaded<T>(load: () => Promise<T>, isPending: (data: T) => boolean = () => false) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const latest = useRef(load);
  latest.current = load;

  const reload = useCallback(async () => {
    try {
      setData(await latest.current());
      setError("");
      setNotFound(false);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Loading did not work.");
      setNotFound(loadError instanceof ApiError && loadError.status === 404);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void reload();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [reload]);

  const pending = data !== null && isPending(data);
  useEffect(() => {
    if (!pending) {
      return;
    }
    const timer = window.setInterval(() => void reload(), 3000);
    return () => window.clearInterval(timer);
  }, [pending, reload]);

  return { data, error, notFound, reload };
}

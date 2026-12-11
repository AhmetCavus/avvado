import { useCallback, useEffect, useRef, useState } from "react";

/** Loads data for a page, and again every few seconds while `isPending` says it is unfinished. */
export function useLoaded<T>(load: () => Promise<T>, isPending: (data: T) => boolean = () => false) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const latest = useRef(load);
  latest.current = load;

  const reload = useCallback(async () => {
    try {
      setData(await latest.current());
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Loading did not work.");
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const pending = data !== null && isPending(data);
  useEffect(() => {
    if (!pending) {
      return;
    }
    const timer = window.setInterval(() => void reload(), 3000);
    return () => window.clearInterval(timer);
  }, [pending, reload]);

  return { data, error, reload };
}

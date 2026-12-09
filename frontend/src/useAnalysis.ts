import { useCallback, useEffect, useRef, useState } from "react";
import { fetchAnalysis, fetchBrands, type Analysis, type Brand } from "./api";

export function useAnalysis() {
  const [brands, setBrands] = useState<Brand[] | null>(null);
  const [brandsError, setBrandsError] = useState("");
  const [brandsRevision, setBrandsRevision] = useState(0);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const currentRequest = useRef(0);

  const load = useCallback(async (task: () => Promise<Analysis>) => {
    const request = ++currentRequest.current;
    setIsLoading(true);
    setError("");
    try {
      const result = await task();
      if (request !== currentRequest.current) return;
      setAnalysis(result);
      const hash = `#${result.brand._id}`;
      if (window.location.hash !== hash) window.history.pushState(null, "", hash);
      setBrandsRevision((revision) => revision + 1);
    } catch (cause) {
      if (request === currentRequest.current) {
        setError(cause instanceof Error ? cause.message : "The analysis request failed.");
      }
    } finally {
      if (request === currentRequest.current) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    function openSavedAnalysis() {
      const savedId = window.location.hash.slice(1);
      if (savedId) {
        void load(() => fetchAnalysis(savedId));
      } else {
        currentRequest.current += 1;
        setAnalysis(null);
        setError("");
        setIsLoading(false);
      }
    }
    openSavedAnalysis();
    window.addEventListener("hashchange", openSavedAnalysis);
    return () => {
      window.removeEventListener("hashchange", openSavedAnalysis);
      currentRequest.current += 1;
    };
  }, [load]);

  useEffect(() => {
    let isCurrent = true;
    fetchBrands().then(
      (result) => {
        if (!isCurrent) return;
        setBrands(result);
        setBrandsError("");
      },
      () => {
        if (isCurrent) setBrandsError("Could not load saved searches.");
      },
    );
    return () => { isCurrent = false; };
  }, [brandsRevision]);

  return { brands, brandsError, analysis, error, isLoading, load };
}

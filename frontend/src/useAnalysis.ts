import { useCallback, useEffect, useState } from "react";
import { fetchAnalysis, fetchBrands, type Analysis, type Brand } from "./api";

export function useAnalysis() {
  const [brands, setBrands] = useState<Brand[]>([]);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const load = useCallback(async (task: () => Promise<Analysis>) => {
    setIsLoading(true);
    setError("");
    try {
      const result = await task();
      setAnalysis(result);
      window.location.hash = result.brand._id;
      setBrands(await fetchBrands());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const savedId = window.location.hash.slice(1);
    if (savedId) {
      void load(() => fetchAnalysis(savedId));
      return;
    }
    fetchBrands().then(setBrands, (cause: Error) => setError(cause.message));
  }, [load]);

  return { brands, analysis, error, isLoading, load };
}

import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";

const PRESETS = new Set(["1M", "3M", "6M", "YTD", "1Y", "5Y", "ALL"]);

export function useRangeState(initial = "1Y") {
  const [params, setParams] = useSearchParams();
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  const requested = params.get("preset");
  const preset = requested && PRESETS.has(requested) ? requested : from || to ? "custom" : initial;

  const query = useMemo(() => {
    if (preset === "custom") return { from, to };
    return { preset };
  }, [from, preset, to]);

  const setPreset = useCallback(
    (next: string) => {
      setParams(
        (current) => {
          const copy = new URLSearchParams(current);
          copy.delete("from");
          copy.delete("to");
          if (!PRESETS.has(next) || next === initial) copy.delete("preset");
          else copy.set("preset", next);
          return copy;
        },
        { replace: true },
      );
    },
    [initial, setParams],
  );

  const setCustom = useCallback(
    (nextFrom: string, nextTo: string) => {
      setParams(
        (current) => {
          const copy = new URLSearchParams(current);
          copy.delete("preset");
          if (nextFrom) copy.set("from", nextFrom);
          else copy.delete("from");
          if (nextTo) copy.set("to", nextTo);
          else copy.delete("to");
          return copy;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  return { preset, from, to, params: query, setPreset, setCustom };
}

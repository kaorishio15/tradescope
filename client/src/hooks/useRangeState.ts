import { useMemo, useState } from "react";

export function useRangeState(initial = "1Y") {
  const [preset, setPreset] = useState(initial);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const params = useMemo(() => {
    if (preset === "custom") return { from, to };
    return { preset };
  }, [preset, from, to]);

  return {
    preset,
    from,
    to,
    params,
    setPreset: (next: string) => {
      setPreset(next);
      setFrom("");
      setTo("");
    },
    setCustom: (nextFrom: string, nextTo: string) => {
      setPreset("custom");
      setFrom(nextFrom);
      setTo(nextTo);
    },
  };
}

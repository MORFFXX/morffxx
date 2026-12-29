import { z } from "zod";

const amount = z.int().nonnegative();
export const budget = z
  .object({ credited: amount, used: amount })
  .refine(({ credited, used }) => used <= credited);
export type Budget = z.infer<typeof budget>;

export function record(
  current: Budget,
  kind: "used" | "credited",
  tokens: number,
) {
  amount.positive().parse(tokens);
  if (kind === "used" && tokens > current.credited - current.used)
    throw Error("Usage exceeds the remaining balance.");
  return budget.parse({ ...current, [kind]: current[kind] + tokens });
}

export function balance({ credited, used }: Budget) {
  const remaining = credited - used;
  const status = !credited
    ? "No credits recorded"
    : !remaining
      ? "Exhausted"
      : remaining <= Math.floor(credited / 5)
        ? "Low balance (20% or less)"
        : "Available";
  return { remaining, status };
}

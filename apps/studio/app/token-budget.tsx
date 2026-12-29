import { useEffect, useRef, useState } from "react";
import { balance, budget, record } from "./budget";

const key = "morffxx.manual-budget.v1";
const read = () =>
  budget.parse(
    JSON.parse(localStorage.getItem(key) ?? '{"credited":0,"used":0}'),
  );

export default function TokenBudget() {
  const modal = useRef<HTMLDialogElement>(null);
  const [value, setValue] = useState({ credited: 0, used: 0 });
  const [error, setError] = useState("");
  useEffect(() => {
    function refresh() {
      try {
        setValue(read());
        setError("");
      } catch {
        setError("Local budget unavailable. Check browser storage.");
      }
    }
    refresh();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);
  const { remaining, status } = balance(value);
  return (
    <>
      <button onClick={() => modal.current?.showModal()}>
        AI tokens
        {error
          ? " !"
          : value.credited
            ? " · " +
              remaining +
              " " +
              (remaining <= value.credited / 5 ? "⚠" : "")
            : ""}
      </button>
      <dialog ref={modal} aria-label="AI token budget">
        <h2>AI token budget</h2>
        <p>
          Manual records on this browser only. No billing or provider
          connection. Local morphs use zero tokens.
        </p>
        <p>
          {value.credited} credited · {value.used} used
        </p>
        <strong role="status">
          {remaining} remaining · {status}
        </strong>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const data = new FormData(form);
            try {
              const next = record(
                read(),
                data.get("kind") === "used" ? "used" : "credited",
                Number(data.get("amount")),
              );
              localStorage.setItem(key, JSON.stringify(next));
              setValue(next);
              setError("");
              form.reset();
            } catch (err) {
              setError(
                err instanceof Error && err.message.startsWith("Usage exceeds")
                  ? err.message
                  : "Unable to save. Check the whole token amount and browser storage.",
              );
            }
          }}
        >
          <nav>
            <select name="kind" aria-label="Entry type">
              <option value="used">Record usage</option>
              <option value="credited">Record credit</option>
            </select>
            <label>
              Tokens{" "}
              <input
                required
                type="number"
                name="amount"
                min="1"
                step="1"
                max={Number.MAX_SAFE_INTEGER}
              />
            </label>
            <button>Save entry</button>
            <button type="button" onClick={() => modal.current?.close()}>
              Close
            </button>
          </nav>
        </form>
        {error && <p role="alert">{error}</p>}
      </dialog>
    </>
  );
}

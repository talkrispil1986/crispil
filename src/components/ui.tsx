export const field =
  "mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-2 focus:border-petrol focus:outline-none";
export const label = "block text-sm font-semibold text-ink/80";
export const primaryButton =
  "rounded-full bg-petrol px-6 py-2 font-semibold text-white transition hover:bg-ink disabled:opacity-50";
export const secondaryButton =
  "rounded-full px-5 py-2 text-sm font-semibold text-petrol ring-1 ring-petrol/30 transition hover:bg-petrol/5";
export const card = "rounded-2xl bg-white p-6 ring-1 ring-black/5";

export function FormMessage({ state }: { state: { ok: boolean; message: string } | null }) {
  if (!state) return null;
  return (
    <p role="status" className={`text-sm ${state.ok ? "text-emerald-700" : "text-red-700"}`}>
      {state.message}
    </p>
  );
}

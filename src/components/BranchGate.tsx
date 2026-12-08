import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { Store, AlertCircle } from "lucide-react";
import { setAuth } from "@/store/slices/authSlice";
import { useAppSelector } from "@/store/hooks";
import { getBranches } from "@/services/authService";
import { LoadingIndicator } from "@/components/ui/loading-indicator";

/**
 * Some accounts have no branch of their own.
 *
 * An OWNER's user record is deliberately branch-less — they belong to the
 * restaurant, not to one counter — but every POS screen (billing, kitchen,
 * stock, expenses, attendance) is scoped to a branch and calls the API with
 * `user.branchId`. With that null, billing sat on "Loading…" forever and the
 * shop screens fired requests for branch `null` that 400'd. A single-owner shop
 * — where the owner IS the person at the till — would hit a dead POS.
 *
 * This gate resolves a branch for such a session before the app renders:
 *   - exactly one branch  → selected automatically, no prompt;
 *   - more than one        → a quick picker.
 * The choice is written onto the session's `user` (so the rest of the app is
 * untouched) and lives only in this device's auth state — it changes nothing on
 * the server, and staff who already have a branch never see this.
 */
export default function BranchGate({ children }: { children: React.ReactNode }) {
  const dispatch = useDispatch();
  const { user, token, restaurant } = useAppSelector((state) => state.auth);
  const needsBranch = !!user && !user.branchId;

  const [branches, setBranches] = useState<any[] | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const select = (branch: any) => {
    dispatch(
      setAuth({
        token,
        user: { ...user, branchId: branch.id, branch },
        restaurant,
        branch,
      }),
    );
  };

  useEffect(() => {
    if (!needsBranch) return;
    let cancelled = false;
    setLoading(true);
    setError("");
    (async () => {
      try {
        const list = await getBranches();
        if (cancelled) return;
        if (!list.length) {
          setError("No branch has been set up for this restaurant yet. Add one from the owner dashboard, then sign in again.");
        } else if (list.length === 1) {
          select(list[0]);
        } else {
          setBranches(list);
        }
      } catch {
        if (!cancelled) setError("Couldn't load your branches. Check the connection and try again.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsBranch, user?.id]);

  if (!needsBranch) return <>{children}</>;

  return (
    <div className="flex h-full flex-col items-center justify-center bg-background px-5 py-10">
      <div className="w-full max-w-sm rounded-card border border-border bg-card p-6 shadow-sm">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-control bg-red-50 text-primary">
          <Store className="h-5 w-5" />
        </div>
        <h2 className="text-lg font-bold text-foreground">Choose a branch</h2>
        <p className="mt-1 text-[0.8125rem] text-muted-foreground">
          Your account covers the whole restaurant. Pick the branch you're billing for on this device.
        </p>

        {loading && (
          <div className="mt-5 flex items-center gap-2 text-sm text-muted-foreground">
            <LoadingIndicator variant="button" /> Loading branches…
          </div>
        )}

        {error && (
          <div role="alert" className="mt-5 flex items-start gap-2 rounded-control border border-destructive/30 bg-destructive/8 px-3 py-2.5">
            <AlertCircle className="mt-px h-4 w-4 shrink-0 text-destructive" />
            <p className="text-[0.8125rem] font-semibold text-destructive">{error}</p>
          </div>
        )}

        {branches && branches.length > 1 && (
          <div className="mt-5 flex flex-col gap-2">
            {branches.map((b) => (
              <button
                key={b.id}
                onClick={() => select(b)}
                className="flex flex-col rounded-control border border-input bg-muted px-3 py-2.5 text-left transition-colors hover:border-primary hover:bg-card"
              >
                <span className="text-sm font-bold text-foreground">{b.name}</span>
                {(b.address || b.city) && (
                  <span className="text-[0.75rem] text-muted-foreground">{[b.address, b.city].filter(Boolean).join(", ")}</span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

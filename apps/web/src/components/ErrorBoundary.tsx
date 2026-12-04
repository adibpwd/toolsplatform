import { Component, type ErrorInfo, type ReactNode } from "react";
import { TriangleAlert } from "lucide-react";

type Props = {
  children: ReactNode;
  /** Bila nilainya berubah (mis. pathname), error di-reset dan children dirender lagi. */
  resetKey?: unknown;
  /** true (default): fallback memenuhi layar, untuk boundary paling luar. false: mengisi area konten saja. */
  fullScreen?: boolean;
};
type State = { error: Error | null };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("UI error:", error, info.componentStack);
  }

  componentDidUpdate(prev: Props) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    const { fullScreen = true } = this.props;
    return (
      <div role="alert" className={`grid place-items-center p-4 ${fullScreen ? "min-h-screen" : "min-h-[60vh]"}`}>
        <div className="w-full max-w-sm rounded-xl border p-8 text-center">
          <span className="mx-auto mb-4 grid size-10 place-items-center rounded-full bg-destructive/10">
            <TriangleAlert aria-hidden className="size-5 text-destructive" />
          </span>
          <h1 className="text-xl font-semibold">Something went wrong</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            An unexpected error occurred. Your files were not uploaded anywhere. Try again or reload the page.
          </p>
          {import.meta.env.DEV && (
            <pre className="mt-4 max-h-32 overflow-auto rounded-md bg-muted p-2 text-left text-xs">{error.message}</pre>
          )}
          <div className="mt-6 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Reload
            </button>
            {/* <a> biasa, bukan <Link>: boundary luar berada di luar BrowserRouter */}
            <a
              href="/"
              className="w-full rounded-md border px-4 py-2.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Back to home
            </a>
          </div>
        </div>
      </div>
    );
  }
}

import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || "Kesalahan tidak diketahui.",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[soalin:render]", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="render-error">
          <h1>Aplikasi berhenti karena kesalahan</h1>
          <p>{this.state.message}</p>
          <p>
            Muat ulang halaman. Jika masalah berulang, periksa konfigurasi
            Firebase dan API.
          </p>
          <button
            type="button"
            className="button button-primary"
            onClick={() => window.location.reload()}
          >
            Muat ulang
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

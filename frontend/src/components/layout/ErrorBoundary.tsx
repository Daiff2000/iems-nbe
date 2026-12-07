import { Component, type ErrorInfo, type ReactNode } from 'react';

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[IEMS UI]', error, info.componentStack);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div dir="rtl" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', fontFamily: 'sans-serif', textAlign: 'center' }}>
        <div>
          <p style={{ fontSize: 18, marginBottom: 12 }}>حصلت مشكلة أثناء تحميل الصفحة</p>
          <button onClick={() => window.location.reload()} style={{ padding: '8px 20px', borderRadius: 8, border: '1px solid #065BAB', color: '#065BAB', background: 'transparent', cursor: 'pointer' }}>
            إعادة تحميل
          </button>
        </div>
      </div>
    );
  }
}

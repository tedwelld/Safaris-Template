import { Component, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

export class BookingBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <section className="section-wrap bk-message" role="alert"><h1>Let’s get your journey back on track.</h1><p>We couldn’t display this page. Your selection is still saved; try loading it again.</p><div className="bk-actions"><button className="secondary-btn" onClick={() => this.setState({ failed: false })}>Reload this page</button><Link className="primary-btn" to="/activities">Browse activities</Link></div></section>;
  }
}

/*
Error boundary (frontend).
Wraps the app so that if any component crashes while rendering, the user sees a friendly
"Something went wrong" screen with a Reload button instead of a blank white page.
The real error and the component where it happened are logged to the browser console
for debugging.
It has to be a class component, because React only supports error boundaries
through getDerivedStateFromError and componentDidCatch.
*/

import { Component } from 'react';
import { Button } from './ui';

export default class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error, info) { console.error('UI crashed:', error, info.componentStack); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="text-2xl">Something went wrong</h1>
        <p className="text-muted">The page hit an unexpected error. Reloading usually fixes it.</p>
        <Button onClick={() => window.location.reload()}>Reload</Button>
      </div>
    );
  }
}
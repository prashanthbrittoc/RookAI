/*
Login and signup page (one component for both, chosen by the mode prop).
Shows an email and password form. On submit it calls login or signup from AuthContext,
and ignores extra clicks while a request is in progress.
On success there's nothing to do here: GuestOnly sees the logged-in user and redirects.
On failure it shows the error next to the matching field (email or password) if the server
says which field was wrong, otherwise as one message above the button
(e.g. "Incorrect email or password").
The button is disabled until both fields are filled, and shows "One moment…" while waiting.
autoComplete hints let password managers fill in saved logins or suggest new passwords.
Links at the bottom switch between the login and signup pages.
*/

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Button, Card, Input } from '../components/ui';
import Logo from '../images/rook.png'
import { useDocumentTitle } from '../hooks/useDocumentTitle.mjs';

// Zod's flattened errors look like { fieldErrors: { email: ['...'] } }. Log err.details once and adapt if yours differ.
const fieldError = (err, name) => err?.details?.fieldErrors?.[name]?.[0];

export default function AuthPage({ mode }) {
  const isLogin = mode === 'login';
  const { login, signup } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  useDocumentTitle(isLogin ? 'Log in' : 'Sign up')

  async function onSubmit(e) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await (isLogin ? login(email, password) : signup(email, password));
      // GuestOnly sees the new user and redirects, so there is nothing to navigate to here
    } catch (err) {
      setError(err);
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <Card className="w-full max-w-sm">
        <h1 className="mb-1 text-xl font-semibold text-center">{isLogin ? 'Welcome back !' : 'Create your account'}</h1>
        <div className="flex gap-2 justify-center mt-5">
            <img className="h-5 w-5" src={Logo} alt="Logo"/>
            <p className="mb-5 text-sm text-muted text-center">RookAI: Your Coach next Door.</p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <Input id="email" type="email" label="Email" autoComplete="email" value={email}
                 onChange={(e) => setEmail(e.target.value)} error={fieldError(error, 'email')} required />
          <Input id="password" type="password" label="Password" value={password}
                 autoComplete={isLogin ? 'current-password' : 'new-password'}
                 onChange={(e) => setPassword(e.target.value)} error={fieldError(error, 'password')} required />

          {error && !fieldError(error, 'email') && !fieldError(error, 'password') && (
            <p role="alert" className="text-sm text-bad">{error.message}</p>
          )}

          <Button type="submit" disabled={submitting || !email || !password} className="w-full">
            {submitting ? 'One moment…' : isLogin ? 'Log in' : 'Sign up'}
          </Button>
        </form>

        <p className="mt-4 text-center text-sm text-muted">
          {isLogin ? 'New here? ' : 'Already have an account? '}
          <Link to={isLogin ? '/signup' : '/login'} className="text-accent hover:underline">
            {isLogin ? 'Create an account' : 'Log in'}
          </Link>
        </p>
      </Card>
    </div>
  );
}
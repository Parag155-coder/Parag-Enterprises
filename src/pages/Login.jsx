import React, { useState } from 'react';
import { Lock, Mail, User, LogIn, UserPlus, AlertCircle } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useStore } from '../context/StoreContext';

export function Login() {
  const { signIn, signUpAdmin } = useStore();
  const [isSignUp, setIsSignUp] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (isSignUp) {
        await signUpAdmin(name, email, password);
      } else {
        await signIn(email, password);
      }
    } catch (err) {
      setError(err?.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-teal-50/40 to-blue-50/60 p-4">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-xl space-y-6">
        <div className="flex flex-col items-center text-center">
          <BrandLogo />
          <h2 className="mt-5 text-xl font-extrabold text-slate-900">
            {isSignUp ? 'Create Store Admin Account' : 'Staff Sign In'}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {isSignUp
              ? 'First-time setup for PARAG ENTERPRISES live store'
              : 'Sign in with your authorized staff credentials'}
          </p>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-sm">
          {isSignUp && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Full Name
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Parag Kulkarni"
                  className="w-full rounded-xl border border-slate-300 pl-10 pr-3 py-2.5 focus:border-teal-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Email Address
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@paragenterprises.in"
                className="w-full rounded-xl border border-slate-300 pl-10 pr-3 py-2.5 focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                required
                type="password"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-300 pl-10 pr-3 py-2.5 focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-blue-700 px-5 py-3 text-sm font-bold text-white shadow-md hover:opacity-95 disabled:opacity-50 cursor-pointer"
          >
            {isSignUp ? <UserPlus className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
            {loading
              ? 'Please wait...'
              : isSignUp
              ? 'Create Admin Account'
              : 'Sign In to Store'}
          </button>
        </form>

        <div className="pt-3 border-t border-slate-100 text-center">
          <button
            type="button"
            onClick={() => {
              setIsSignUp((v) => !v);
              setError('');
            }}
            className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
          >
            {isSignUp
              ? 'Already have an account? Sign In'
              : 'First-time store setup? Create Admin Account'}
          </button>
        </div>
      </div>
    </div>
  );
}

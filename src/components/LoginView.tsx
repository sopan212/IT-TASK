import { ShieldAlert, ShieldCheck, Lock } from 'lucide-react';
import { ALLOWED_ADMIN_EMAIL } from '../lib/firebase';

interface LoginViewProps {
  onLogin: () => Promise<void>;
  loading: boolean;
  errorMessage: string | null;
}

export function LoginView({ onLogin, loading, errorMessage }: LoginViewProps) {
  const isConfigured = Boolean(ALLOWED_ADMIN_EMAIL);

  return (
    <div className="min-h-screen bg-[#F6F8FA] flex flex-col justify-between">
      {/* Top UGM Accent Strip */}
      <div className="h-2 w-full bg-ugm-blue relative">
        <div className="h-2 w-40 bg-ugm-gold" />
      </div>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-white border border-black/15 rounded-xl shadow-sm overflow-hidden">
          <div className="bg-ugm-blue px-7 py-7 text-white border-b-4 border-ugm-gold">
            <div className="flex items-center gap-2.5 text-ugm-gold text-xs font-semibold uppercase tracking-widest mb-2">
              <Lock className="w-4 h-4" />
              <span>Akses Terbatas • Single User</span>
            </div>
            <h1 className="text-2xl font-bold leading-snug tracking-tight text-white">
              IT Support Logbook
            </h1>
            <p className="text-white/85 text-sm mt-1">
              MBA FEB UGM — Kampus Jakarta
            </p>
          </div>

          <div className="p-7 space-y-5">
            <div className="space-y-2 text-sm text-black/80 leading-relaxed">
              <p>
                Sistem pencatatan pekerjaan harian, dokumentasi insiden, dan
                laporan bulanan Excel untuk IT Support MBA UGM Jakarta.
              </p>
              <div className="flex items-start gap-2.5 bg-ugm-blue-soft border border-ugm-blue/20 rounded-lg p-3 text-xs text-ugm-blue">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Pendaftaran akun baru dinonaktifkan. Hanya akun Google
                  administrator yang terdaftar yang dapat masuk dan mengakses
                  database.
                </span>
              </div>
            </div>

            {!isConfigured && (
              <div className="flex items-start gap-2.5 bg-ugm-gold-soft border border-ugm-gold-dark/40 rounded-lg p-3 text-xs text-black">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-ugm-blue" />
                <span>
                  <strong>Konfigurasi Email Belum Diisi:</strong> Setel{' '}
                  <code className="font-mono bg-black/10 px-1 rounded">
                    VITE_ALLOWED_EMAIL
                  </code>{' '}
                  di file <code className="font-mono">.env</code> dengan alamat
                  email Google Anda.
                </span>
              </div>
            )}

            {errorMessage && (
              <div className="flex items-start gap-2.5 bg-red-50 border border-red-300 rounded-lg p-3 text-xs text-red-900">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span>{errorMessage}</span>
              </div>
            )}

            <button
              type="button"
              onClick={onLogin}
              disabled={loading || !isConfigured}
              className="w-full flex items-center justify-center gap-3 px-5 py-3 rounded-lg bg-ugm-blue hover:bg-ugm-blue-dark disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-sm transition-colors cursor-pointer shadow-xs"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#FFD100"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"
                />
              </svg>
              <span>
                {loading ? 'Memverifikasi Akun...' : 'Masuk dengan Google'}
              </span>
            </button>
          </div>
        </div>
      </main>

      <footer className="py-4 text-center text-xs text-black/55">
        MBA UGM Jakarta • IT Operations &amp; Support Documentation
      </footer>
    </div>
  );
}

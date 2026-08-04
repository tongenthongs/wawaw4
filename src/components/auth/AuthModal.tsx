import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { ShieldCheck, Eye, EyeOff, Lock, User, Phone, CheckCircle, AlertCircle, RefreshCw } from 'lucide-react';

export const AuthModal: React.FC = () => {
  const { login, register, captchaQuestion, refreshCaptcha, isRateLimited } = useApp();
  const [isLoginTab, setIsLoginTab] = useState(true);
  
  // Form states
  const [identity, setIdentity] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  
  // Register fields
  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  
  // Captcha input
  const [captchaInput, setCaptchaInput] = useState('');
  
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (parseInt(captchaInput) !== captchaQuestion.answer) {
      setErrorMsg('Jawaban Captcha Matematika salah! Silakan coba lagi.');
      refreshCaptcha();
      setCaptchaInput('');
      return;
    }

    setLoading(true);
    const res = await login(identity, password);
    setLoading(false);

    if (!res.success) {
      setErrorMsg(res.error || 'Login gagal.');
      refreshCaptcha();
      setCaptchaInput('');
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (parseInt(captchaInput) !== captchaQuestion.answer) {
      setErrorMsg('Jawaban Captcha Matematika salah! Silakan coba lagi.');
      refreshCaptcha();
      setCaptchaInput('');
      return;
    }

    if (!regName || !regUsername || !regPhone || !regPassword) {
      setErrorMsg('Semua field form registrasi wajib diisi!');
      return;
    }

    setLoading(true);
    const res = await register(regName, regUsername, regPhone, regPassword);
    setLoading(false);

    if (!res.success) {
      setErrorMsg(res.error || 'Registrasi gagal.');
      refreshCaptcha();
      setCaptchaInput('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto">
      <div className="w-full max-w-md bg-[#111b21] border border-[#00E676]/30 rounded-2xl shadow-2xl overflow-hidden text-slate-100 my-auto">
        
        {/* Header Banner */}
        <div className="bg-gradient-to-r from-[#00E676]/20 via-[#111b21] to-[#111b21] p-6 border-b border-slate-800 text-center relative">
          <div className="mx-auto w-16 h-16 bg-[#00E676]/10 border border-[#00E676]/40 rounded-2xl flex items-center justify-center mb-3 text-[#00E676] shadow-lg">
            <ShieldCheck className="w-9 h-9" />
          </div>
          <h1 className="text-2xl font-black tracking-wider text-[#00E676]">ENTONG STORE</h1>
          <p className="text-xs text-slate-400 mt-1 uppercase tracking-widest font-medium">Official Joki & POS Store Portal</p>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-slate-800 bg-[#0b141a]">
          <button
            onClick={() => { setIsLoginTab(true); setErrorMsg(''); refreshCaptcha(); }}
            className={`flex-1 py-3.5 text-sm font-bold transition-all duration-200 border-b-2 ${
              isLoginTab
                ? 'border-[#00E676] text-[#00E676] bg-[#111b21]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Masuk Akun
          </button>
          <button
            onClick={() => { setIsLoginTab(false); setErrorMsg(''); refreshCaptcha(); }}
            className={`flex-1 py-3.5 text-sm font-bold transition-all duration-200 border-b-2 ${
              !isLoginTab
                ? 'border-[#00E676] text-[#00E676] bg-[#111b21]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Daftar Baru
          </button>
        </div>

        {/* Body Content */}
        <div className="p-6">
          {errorMsg && (
            <div className="mb-4 p-3 bg-red-950/60 border border-red-500/50 rounded-xl text-red-200 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {isRateLimited && (
            <div className="mb-4 p-3 bg-amber-950/60 border border-amber-500/50 rounded-xl text-amber-200 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
              <span>Rate limit aktif. Terlalu banyak percobaan dalam waktu singkat.</span>
            </div>
          )}

          {isLoginTab ? (
            /* LOGIN FORM */
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase tracking-wider">
                  Username
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                    <User className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    required
                    value={identity}
                    onChange={e => setIdentity(e.target.value)}
                    placeholder="Contoh: budi_gamer"
                    className="w-full pl-10 pr-4 py-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#00E676] transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase tracking-wider">
                  Password
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                    <Lock className="w-4 h-4" />
                  </span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-10 py-2.5 bg-[#202c33] border border-slate-700 rounded-xl text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#00E676] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                 </div>
               </div>

              {/* Verifikasi Captcha */}
              <div className="bg-[#202c33]/90 p-3 rounded-xl border border-[#00E676]/30 flex items-center justify-between gap-3 shadow-inner">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#00E676] shrink-0">Verifikasi:</span>
                  <div className="bg-[#111b21] px-2.5 py-1 rounded-lg border border-slate-700 font-mono text-sm font-black text-[#00E676] tracking-wider">
                    {captchaQuestion.num1} {captchaQuestion.op || '+'} {captchaQuestion.num2} = ?
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-1">
                  <input
                    type="number"
                    required
                    value={captchaInput}
                    onChange={e => setCaptchaInput(e.target.value)}
                    placeholder="Jawaban"
                    className="w-full px-2.5 py-1.5 bg-[#111b21] border border-slate-700 rounded-lg text-xs font-bold text-slate-100 focus:outline-none focus:border-[#00E676]"
                  />
                  <button
                    type="button"
                    onClick={refreshCaptcha}
                    className="p-1.5 text-slate-300 hover:text-[#00E676] bg-[#111b21] rounded-lg border border-slate-700 shrink-0"
                    title="Ganti Soal"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-[#00E676]" />
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-[#00E676] hover:bg-[#00c853] text-[#111b21] font-bold rounded-xl text-sm transition-all duration-200 shadow-lg shadow-[#00E676]/20 disabled:opacity-50 mt-2"
              >
                {loading ? 'Memproses Masuk...' : 'Masuk ke Portal'}
              </button>
            </form>
          ) : (
            /* REGISTER FORM */
            <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1 uppercase tracking-wider">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={regName}
                  onChange={e => setRegName(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="w-full px-3.5 py-2 bg-[#202c33] border border-slate-700 rounded-xl text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#00E676]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1 uppercase tracking-wider">
                  Username Akun
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                    <User className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    required
                    value={regUsername}
                    onChange={e => setRegUsername(e.target.value)}
                    placeholder="Contoh: budigamer99"
                    className="w-full pl-10 pr-3.5 py-2 bg-[#202c33] border border-slate-700 rounded-xl text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#00E676]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1 uppercase tracking-wider">
                  Nomor WhatsApp Aktif (Format Indo)
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                    <Phone className="w-4 h-4" />
                  </span>
                  <input
                    type="tel"
                    required
                    value={regPhone}
                    onChange={e => setRegPhone(e.target.value)}
                    placeholder="Contoh: 085612345678"
                    className="w-full pl-10 pr-3.5 py-2 bg-[#202c33] border border-slate-700 rounded-xl text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#00E676]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1 uppercase tracking-wider">
                  Password
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                    <Lock className="w-4 h-4" />
                  </span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={regPassword}
                    onChange={e => setRegPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-10 py-2 bg-[#202c33] border border-slate-700 rounded-xl text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#00E676]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Verifikasi Captcha */}
              <div className="bg-[#202c33]/90 p-3 rounded-xl border border-[#00E676]/30 flex items-center justify-between gap-3 shadow-inner">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#00E676] shrink-0">Verifikasi:</span>
                  <div className="bg-[#111b21] px-2.5 py-1 rounded-lg border border-slate-700 font-mono text-sm font-black text-[#00E676] tracking-wider">
                    {captchaQuestion.num1} {captchaQuestion.op || '+'} {captchaQuestion.num2} = ?
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-1">
                  <input
                    type="number"
                    required
                    value={captchaInput}
                    onChange={e => setCaptchaInput(e.target.value)}
                    placeholder="Jawaban"
                    className="w-full px-2.5 py-1.5 bg-[#111b21] border border-slate-700 rounded-lg text-xs font-bold text-slate-100 focus:outline-none focus:border-[#00E676]"
                  />
                  <button
                    type="button"
                    onClick={refreshCaptcha}
                    className="p-1.5 text-slate-300 hover:text-[#00E676] bg-[#111b21] rounded-lg border border-slate-700 shrink-0"
                    title="Ganti Soal"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-[#00E676]" />
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-[#00E676] hover:bg-[#00c853] text-[#111b21] font-bold rounded-xl text-sm transition-all duration-200 shadow-lg shadow-[#00E676]/20 disabled:opacity-50 mt-1"
              >
                {loading ? 'Mendaftarkan Akun...' : 'Daftar & Masuk Customer Portal'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

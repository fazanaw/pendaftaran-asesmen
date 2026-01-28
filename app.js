import React, { useState, useEffect } from 'react';
import { User, Clock, MapPin, CheckCircle, AlertCircle, Users, Award, Lock, Trash2, X, ChevronDown, ChevronUp, Key, Calendar } from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, doc, addDoc, onSnapshot, query, deleteDoc, getDocs, writeBatch, serverTimestamp } from 'firebase/firestore';

// --- FIREBASE CONFIGURATION ---
const firebaseConfig = JSON.parse(__firebase_config);
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'rsp-sidawangi-asm';

// --- CONSTANTS ---
const ADMIN_PASSWORD = "1"; // Password admin

// --- COMPONENTS ---

const FullQuotaAnimation = ({ onClose }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
    <div className="bg-white p-8 rounded-2xl shadow-2xl text-center max-w-sm mx-4 transform animate-in zoom-in duration-300 border-4 border-amber-400">
      <div className="w-20 h-20 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
        <Award className="w-10 h-10 text-amber-600 animate-bounce" />
      </div>
      <h2 className="text-2xl font-black text-slate-800 mb-2 font-roboto uppercase">KUOTA TERPENUHI!</h2>
      <p className="text-slate-600 mb-6 font-roboto text-sm">Sesi ini telah mencapai batas maksimal 10 peserta di Tempat Asesmen: Ruang Perina. Silakan pilih sesi lainnya.</p>
      <button 
        onClick={onClose}
        className="w-full py-3 bg-slate-900 text-white rounded-xl font-bold hover:bg-slate-800 transition-all active:scale-95"
      >
        Mengerti
      </button>
    </div>
  </div>
);

const App = () => {
  const [user, setUser] = useState(null);
  const [session, setSession] = useState('pagi');
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('');
  const [date, setDate] = useState(''); // State baru untuk tanggal
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [showFullAnimation, setShowFullAnimation] = useState(false);
  
  // Data State
  const [registrations, setRegistrations] = useState([]);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [adminInputPassword, setAdminInputPassword] = useState('');
  const [passwordError, setPasswordError] = useState(false);

  const maxQuota = 10;
  
  // Firestore Path (Rule 1)
  const registrationsRef = collection(db, 'artifacts', appId, 'public', 'data', 'registrations');

  // Auth (Rule 3)
  useEffect(() => {
    const initAuth = async () => {
      if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
        await signInWithCustomToken(auth, __initial_auth_token);
      } else {
        await signInAnonymously(auth);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, setUser);
    return () => unsubscribe();
  }, []);

  // Data Fetching (Rule 3 Guard)
  useEffect(() => {
    if (!user) return;

    const unsubscribe = onSnapshot(
      registrationsRef,
      (snapshot) => {
        const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setRegistrations(data);
      },
      (error) => console.error("Firestore Error:", error)
    );

    return () => unsubscribe();
  }, [user]);

  const pagiCount = registrations.filter(r => r.session === 'pagi').length;
  const siangCount = registrations.filter(r => r.session === 'siang').length;
  const currentCount = session === 'pagi' ? pagiCount : siangCount;
  const isFull = currentCount >= maxQuota;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isFull || !user) return;

    setIsSubmitting(true);
    try {
      await addDoc(registrationsRef, {
        name,
        unit,
        session,
        date, // Menyimpan tanggal ke Firestore
        createdAt: serverTimestamp(),
        userId: user.uid
      });

      setShowSuccess(true);
      setName('');
      setUnit('');
      setDate('');

      if (currentCount + 1 >= maxQuota) {
        setTimeout(() => setShowFullAnimation(true), 1000);
      }

      setTimeout(() => setShowSuccess(false), 4000);
    } catch (err) {
      console.error("Save failed:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetData = async () => {
    if (adminInputPassword !== ADMIN_PASSWORD) {
      setPasswordError(true);
      return;
    }

    setIsResetting(true);
    try {
      const snapshot = await getDocs(registrationsRef);
      const batch = writeBatch(db);
      snapshot.docs.forEach((doc) => {
        batch.delete(doc.ref);
      });
      await batch.commit();
      
      // Cleanup
      setShowResetConfirm(false);
      setAdminInputPassword('');
      setPasswordError(false);
    } catch (err) {
      console.error("Reset failed:", err);
    } finally {
      setIsResetting(false);
    }
  };

  const closeResetModal = () => {
    setShowResetConfirm(false);
    setAdminInputPassword('');
    setPasswordError(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 font-roboto text-slate-900 selection:bg-indigo-100 p-4 md:p-8 pb-32">
      <style>
        {`
          @import url('https://fonts.googleapis.com/css2?family=Roboto:wght@700;900&display=swap');
          .font-roboto { font-family: 'Roboto', sans-serif; font-weight: 700; }
          .font-black { font-weight: 900; }
        `}
      </style>

      {showFullAnimation && <FullQuotaAnimation onClose={() => setShowFullAnimation(false)} />}

      {/* Modal Konfirmasi Reset dengan Password */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-[2.5rem] p-8 max-w-sm w-full shadow-2xl border border-slate-100 animate-in zoom-in duration-200">
            <div className="w-14 h-14 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-6 mx-auto">
              <Lock size={28} />
            </div>
            <h3 className="text-2xl font-black text-center mb-2">Keamanan Admin</h3>
            <p className="text-slate-500 text-center text-sm font-bold mb-8">
              Masukkan password untuk menghapus seluruh data pendaftaran.
            </p>
            
            <div className="space-y-4">
              <div className="relative">
                <Key className={`absolute left-4 top-1/2 -translate-y-1/2 ${passwordError ? 'text-red-400' : 'text-slate-400'}`} size={18} />
                <input 
                  type="password"
                  value={adminInputPassword}
                  onChange={(e) => {
                    setAdminInputPassword(e.target.value);
                    setPasswordError(false);
                  }}
                  placeholder="Password Admin..."
                  className={`w-full pl-12 pr-4 py-4 bg-slate-50 border-2 rounded-2xl outline-none transition-all font-black text-center tracking-widest ${
                    passwordError ? 'border-red-500 focus:bg-red-50' : 'border-transparent focus:border-indigo-600 focus:bg-white'
                  }`}
                />
              </div>
              
              {passwordError && (
                <p className="text-red-500 text-[10px] font-black uppercase text-center tracking-wider animate-bounce">
                  Password Salah!
                </p>
              )}

              <div className="flex gap-3 pt-4">
                <button 
                  onClick={closeResetModal}
                  className="flex-1 py-4 bg-slate-100 rounded-2xl font-black text-slate-500 hover:bg-slate-200 transition-colors"
                >
                  BATAL
                </button>
                <button 
                  onClick={handleResetData}
                  disabled={isResetting || !adminInputPassword}
                  className="flex-1 py-4 bg-red-600 text-white rounded-2xl font-black shadow-xl shadow-red-200 hover:bg-red-700 disabled:opacity-50 transition-all active:scale-95"
                >
                  {isResetting ? "MENGHAPUS..." : "RESET DATA"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-2xl mx-auto">
        <header className="text-center mb-10 animate-in fade-in slide-in-from-top duration-700">
          <div className="inline-block px-6 py-2 bg-indigo-600 text-white text-sm font-black rounded-full mb-4 tracking-widest uppercase shadow-lg shadow-indigo-100">
            RSP SIDAWANGI
          </div>
          <h1 className="text-4xl md:text-5xl font-black text-slate-900 mb-4 leading-tight">
            PENDAFTARAN <br/>ASESMEN PERAWAT
          </h1>
          <div className="flex flex-wrap justify-center gap-6 text-slate-500 font-bold mt-4">
            <div className="flex items-center gap-2">
              <MapPin size={20} className="text-indigo-600" />
              <span>Tempat Asesmen: Ruang Perina</span>
            </div>
            <div className="flex items-center gap-2">
              <Users size={20} className="text-indigo-600" />
              <span>Kuota: 10/Sesi</span>
            </div>
          </div>
        </header>

        <div className="bg-white rounded-[2.5rem] shadow-2xl shadow-slate-200/50 overflow-hidden border border-slate-100">
          {/* Sesi Switcher */}
          <div className="flex p-2 bg-slate-100 m-6 md:m-8 rounded-2xl border border-slate-200">
            <button
              onClick={() => setSession('pagi')}
              className={`flex-1 flex flex-col items-center py-5 rounded-xl transition-all duration-300 ${
                session === 'pagi' ? 'bg-white shadow-md text-indigo-600' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <span className="font-black text-lg md:text-xl">SESI PAGI</span>
              <span className="text-xs font-bold opacity-70 tracking-wider">08.00 - 11.00</span>
            </button>
            <button
              onClick={() => setSession('siang')}
              className={`flex-1 flex flex-col items-center py-5 rounded-xl transition-all duration-300 ${
                session === 'siang' ? 'bg-white shadow-md text-indigo-600' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <span className="font-black text-lg md:text-xl">SESI SIANG</span>
              <span className="text-xs font-bold opacity-70 tracking-wider">13.00 - 15.00</span>
            </button>
          </div>

          <div className="px-6 md:px-10 pb-12">
            {/* Kuota Indicator */}
            <div className="mb-8 p-6 rounded-3xl bg-slate-50 border border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <p className="text-[10px] text-slate-400 font-black mb-1 uppercase tracking-[0.2em]">Ketersediaan Sesi {session}</p>
                <p className={`text-3xl font-black ${isFull ? 'text-red-500' : 'text-slate-900'}`}>
                  {currentCount} / {maxQuota} <span className="text-sm font-bold text-slate-400 ml-1 uppercase">Terdaftar</span>
                </p>
              </div>
              <div className="flex gap-1.5 h-3">
                {[...Array(maxQuota)].map((_, i) => (
                  <div 
                    key={i} 
                    className={`h-full w-4 rounded-full transition-all duration-700 ${
                      i < currentCount ? (isFull ? 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.4)]' : 'bg-indigo-600 shadow-[0_0_8px_rgba(79,70,229,0.4)]') : 'bg-slate-200'
                    }`}
                  />
                ))}
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-500 uppercase ml-2 tracking-widest">Nama Lengkap Sesuai STR</label>
                <div className="relative">
                  <User className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                  <input
                    required
                    type="text"
                    disabled={isFull || isSubmitting || !user}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ns. Budi Santoso, S.Kep"
                    className="w-full pl-14 pr-6 py-4 bg-slate-50 border-2 border-transparent focus:border-indigo-600 focus:bg-white rounded-2xl outline-none transition-all font-bold placeholder:text-slate-300 disabled:opacity-50 text-base"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-500 uppercase ml-2 tracking-widest">Unit Kerja / Ruangan</label>
                <div className="relative">
                  <Clock className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                  <input
                    required
                    type="text"
                    disabled={isFull || isSubmitting || !user}
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="Ruang ICU / VK"
                    className="w-full pl-14 pr-6 py-4 bg-slate-50 border-2 border-transparent focus:border-indigo-600 focus:bg-white rounded-2xl outline-none transition-all font-bold placeholder:text-slate-300 disabled:opacity-50 text-base"
                  />
                </div>
              </div>

              {/* Input Baru: Tanggal Asesmen */}
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-500 uppercase ml-2 tracking-widest">Tanggal Asesmen</label>
                <div className="relative">
                  <Calendar className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                  <input
                    required
                    type="date"
                    disabled={isFull || isSubmitting || !user}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full pl-14 pr-6 py-4 bg-slate-50 border-2 border-transparent focus:border-indigo-600 focus:bg-white rounded-2xl outline-none transition-all font-bold disabled:opacity-50 text-base"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isFull || isSubmitting || !user}
                className={`w-full py-5 rounded-2xl font-black text-lg transition-all transform active:scale-[0.98] flex items-center justify-center gap-4 shadow-2xl ${
                  isFull ? 'bg-slate-100 text-slate-400 cursor-not-allowed shadow-none border border-slate-200' : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-indigo-200'
                }`}
              >
                {isSubmitting ? (
                  <div className="w-6 h-6 border-4 border-white/30 border-t-white rounded-full animate-spin" />
                ) : isFull ? (
                  <><AlertCircle size={24} /> KUOTA PENUH</>
                ) : (
                  <><CheckCircle size={24} /> DAFTAR SEKARANG</>
                )}
              </button>
            </form>

            {showSuccess && (
              <div className="mt-6 p-4 bg-emerald-50 text-emerald-700 rounded-2xl border border-emerald-100 flex items-center gap-4 animate-in slide-in-from-bottom duration-500 shadow-sm">
                <div className="bg-emerald-500 text-white p-1 rounded-full"><CheckCircle size={16} /></div>
                <div className="flex flex-col"><span className="font-black leading-tight">Berhasil Terdaftar!</span></div>
              </div>
            )}
          </div>
        </div>

        {/* Panel Admin */}
        <div className="mt-8 bg-white/50 backdrop-blur-sm rounded-3xl border border-slate-200 overflow-hidden shadow-sm transition-all duration-500">
          <button 
            onClick={() => setIsAdminOpen(!isAdminOpen)}
            className="w-full px-6 py-4 flex items-center justify-between hover:bg-white transition-colors"
          >
            <div className="flex items-center gap-3 text-slate-500">
              <Lock size={18} />
              <span className="font-black text-xs uppercase tracking-widest">Panel Admin</span>
              <span className="bg-slate-200 text-slate-600 px-2 py-0.5 rounded text-[10px]">{registrations.length} Total</span>
            </div>
            {isAdminOpen ? <ChevronUp size={20} className="text-slate-400" /> : <ChevronDown size={20} className="text-slate-400" />}
          </button>

          {isAdminOpen && (
            <div className="px-6 pb-6 animate-in slide-in-from-top duration-300">
              <div className="max-h-60 overflow-y-auto mb-6 rounded-xl border border-slate-100">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 bg-slate-100">
                    <tr>
                      <th className="px-4 py-3 text-[10px] font-black uppercase text-slate-400">Nama</th>
                      <th className="px-4 py-3 text-[10px] font-black uppercase text-slate-400">Unit</th>
                      <th className="px-4 py-3 text-[10px] font-black uppercase text-slate-400">Tanggal</th>
                      <th className="px-4 py-3 text-[10px] font-black uppercase text-slate-400">Sesi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 bg-white">
                    {registrations.length > 0 ? (
                      registrations.sort((a,b) => b.createdAt - a.createdAt).map((reg) => (
                        <tr key={reg.id} className="text-xs font-bold text-slate-600">
                          <td className="px-4 py-3 truncate max-w-[120px]">{reg.name}</td>
                          <td className="px-4 py-3">{reg.unit}</td>
                          <td className="px-4 py-3">{reg.date || '-'}</td>
                          <td className="px-4 py-3">
                            <span className={`px-2 py-0.5 rounded uppercase text-[9px] ${reg.session === 'pagi' ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'}`}>
                              {reg.session}
                            </span>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="4" className="px-4 py-8 text-center text-slate-300 font-bold">Belum ada peserta</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <button 
                onClick={() => setShowResetConfirm(true)}
                className="w-full py-3 bg-red-50 text-red-600 hover:bg-red-100 rounded-xl font-black text-xs uppercase tracking-widest transition-all flex items-center justify-center gap-2"
              >
                <Trash2 size={14} />
                Reset Semua Data Pendaftaran
              </button>
            </div>
          )}
        </div>

        <footer className="mt-8 text-center text-slate-400 font-bold text-[10px] tracking-widest uppercase">
          <p>© 2024 RSP SIDAWANGI - Komite Keperawatan</p>
        </footer>
      </div>
    </div>
  );
};

export default App;


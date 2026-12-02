import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import AuthLayout, { authError } from '../components/auth/AuthLayout';
import { TextField, SubmitButton } from '../components/common/Sheet';

const Register = () => {
  const navigate = useNavigate();
  const { register, enterGuestMode } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  const handleGuest = () => {
    enterGuestMode();
    navigate('/dashboard');
  };

  const handleSubmit = async e => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (password.length < 8) {
      setError('كلمة المرور 8 أحرف على الأقل.');
      return;
    }
    if (password !== confirm) {
      setError('كلمتا المرور غير متطابقتين.');
      return;
    }
    setLoading(true);
    try {
      await register(name.trim(), email.trim(), password);
      navigate('/dashboard');
    } catch (err) {
      if (err.response?.data?.error?.code === 'EMAIL_CONFIRMATION_REQUIRED') {
        setInfo(authError(err, 'أرسلنا رابط تأكيد إلى بريدك. افتحه، ثم سجّل الدخول.'));
      } else {
        setError(authError(err, 'تعذّر إنشاء الحساب، حاول مرة أخرى.'));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="أنشئ حسابك"
      subtitle="أنت مالك الحساب: تنشئ صندوق البيت وتدعو شريكك لاحقًا. وإن دعاك أحد، سجّل بالبريد نفسه فتنضم إلى صندوقه."
    >
      <form onSubmit={handleSubmit}>
        <TextField
          label="الاسم"
          required
          autoComplete="name"
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="مثال: علي"
        />
        <TextField
          label="البريد الإلكتروني"
          type="email"
          dir="ltr"
          required
          autoComplete="email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          placeholder="name@example.com"
        />
        <TextField
          label="كلمة المرور (8 أحرف على الأقل)"
          type="password"
          required
          autoComplete="new-password"
          value={password}
          onChange={e => setPassword(e.target.value)}
        />
        <TextField
          label="أعد كتابة كلمة المرور"
          type="password"
          required
          autoComplete="new-password"
          value={confirm}
          onChange={e => setConfirm(e.target.value)}
        />
        {info && (
          <p
            role="status"
            className="mb-3 rounded-2xl bg-brand-50 dark:bg-brand-400/15 border border-brand-500/30 px-4 py-3 text-sm font-medium text-brand-700 dark:text-brand-300"
          >
            {info}
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="mb-3 rounded-2xl bg-alert-50 dark:bg-alert-500/15 px-4 py-3 text-sm font-medium text-alert-600 dark:text-alert-400"
          >
            {error}
          </p>
        )}
        <SubmitButton disabled={loading || !name || !email || !password || !confirm}>
          {loading ? 'جارٍ الإنشاء...' : 'أنشئ الحساب'}
        </SubmitButton>
      </form>
      <button
        type="button"
        onClick={handleGuest}
        className="w-full min-h-[48px] mt-3 rounded-2xl border border-stone-200 dark:border-night-line bg-canvas dark:bg-white/5 hover:border-brand-400 text-ink dark:text-white font-semibold text-sm transition"
      >
        الدخول كضيف (تجربة فورية)
      </button>
      <p className="mt-5 text-center text-sm text-stone-500 dark:text-stone-400">
        لديك حساب؟{' '}
        <Link to="/login" className="font-semibold text-brand-600 dark:text-brand-300">
          سجّل الدخول
        </Link>
      </p>
    </AuthLayout>
  );
};

export default Register;

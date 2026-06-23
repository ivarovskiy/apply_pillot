import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { RegisterSchema } from '@applypilot/shared-types';
import { ApiClientError } from '../lib/api-client';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n/I18nProvider';
import { AuthLayout } from '../components/AuthLayout';
import { Button, Field, Input } from '../components/ui';

export function RegisterPage() {
  const { register } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    const parsed = RegisterSchema.safeParse({ email, password });
    if (!parsed.success) {
      const f = parsed.error.flatten().fieldErrors;
      setFieldErrors({ email: f.email?.[0], password: f.password?.[0] });
      return;
    }
    setFieldErrors({});
    setSubmitting(true);
    try {
      await register(parsed.data);
      navigate('/app', { replace: true });
    } catch (error) {
      setFormError(error instanceof ApiClientError ? error.message : t('auth.register.error'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title={t('auth.register.title')}>
      <form onSubmit={onSubmit} noValidate data-testid="register-form">
        {formError && (
          <p className="auth-form-error" role="alert">
            {formError}
          </p>
        )}
        <Field id="email" label={t('auth.email')} error={fieldErrors.email}>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Field id="password" label={t('auth.password')} error={fieldErrors.password}>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <Button type="submit" loading={submitting}>
          {submitting ? t('auth.register.submitting') : t('auth.register.submit')}
        </Button>
      </form>
      <p className="auth-alt">
        {t('auth.register.alt')} <Link to="/login">{t('auth.register.altLink')}</Link>
      </p>
    </AuthLayout>
  );
}

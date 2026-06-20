import { useState } from 'react';
import { AddCertificationSchema, type CertificationDto } from '@applypilot/shared-types';
import { ApiClientError } from '../../lib/api-client';
import { useAuth } from '../../lib/auth';
import { ConfirmButton } from '../../components/ui';
import { useI18n } from '../../lib/i18n/I18nProvider';
import { pickFirstErrors, toDateInput, trimmedOrUndefined } from './profile-utils';

export function CertificationsSection({
  certifications,
  onAdded,
}: {
  certifications: CertificationDto[];
  onAdded: () => void | Promise<void>;
}) {
  const { api } = useAuth();
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [issuer, setIssuer] = useState('');
  const [issuedAt, setIssuedAt] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    const parsed = AddCertificationSchema.safeParse({
      name: name.trim(),
      issuer: trimmedOrUndefined(issuer),
      ...(issuedAt ? { issuedAt } : {}),
    });
    if (!parsed.success) {
      setErrors(pickFirstErrors(parsed.error.flatten().fieldErrors));
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await api.addProfileCertification(parsed.data);
      setName('');
      setIssuer('');
      setIssuedAt('');
      await onAdded();
    } catch (error) {
      setFormError(
        error instanceof ApiClientError ? error.message : t('profile.certifications.fail'),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="certifications-heading" className="panel">
      <h3 id="certifications-heading">{t('profile.certifications.title')}</h3>
      {certifications.length === 0 ? (
        <p className="muted-note">{t('profile.certifications.empty')}</p>
      ) : (
        <ul className="entry-list">
          {certifications.map((cert) => (
            <li key={cert.id} className="entry-card">
              <ConfirmButton
                className="ghost danger entry-remove"
                confirm={t('confirm.deleteCertification')}
                onConfirm={async () => {
                  await api.deleteProfileCertification(cert.id);
                  await onAdded();
                }}
              >
                {t('common.delete')}
              </ConfirmButton>
              <h5>{cert.name}</h5>
              {(cert.issuer || cert.issuedAt) && (
                <p>
                  {cert.issuer ?? ''}
                  {cert.issuer && cert.issuedAt ? ' · ' : ''}
                  {cert.issuedAt ? toDateInput(cert.issuedAt) : ''}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={onSubmit} noValidate className="inline-form">
        {formError && <p role="alert">{formError}</p>}
        <div>
          <label htmlFor="cert-name">{t('profile.certifications.name')}</label>
          <input id="cert-name" value={name} onChange={(e) => setName(e.target.value)} />
          {errors.name && <p>{errors.name}</p>}
        </div>
        <div>
          <label htmlFor="cert-issuer">{t('profile.certifications.issuer')}</label>
          <input id="cert-issuer" value={issuer} onChange={(e) => setIssuer(e.target.value)} />
        </div>
        <div>
          <label htmlFor="cert-issued">{t('profile.certifications.issued')}</label>
          <input
            id="cert-issued"
            type="date"
            value={issuedAt}
            onChange={(e) => setIssuedAt(e.target.value)}
          />
        </div>
        <button type="submit" disabled={saving}>
          {saving ? t('profile.adding') : t('profile.certifications.add')}
        </button>
      </form>
    </section>
  );
}

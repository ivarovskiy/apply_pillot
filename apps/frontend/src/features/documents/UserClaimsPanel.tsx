import { useState } from 'react';
import {
  CreateUserClaimSchema,
  type MatchResultDto,
  type UserClaimDto,
  type VacancyDto,
} from '@applypilot/shared-types';
import { ApiClientError } from '../../lib/api-client';
import { useAuth } from '../../lib/auth';
import { Button, Field, Select, Textarea } from '../../components/ui';
import { enumLabel } from '../../lib/i18n/display';
import { useI18n } from '../../lib/i18n/I18nProvider';

type Provenance = 'USER_PROVIDED' | 'USER_PROVIDED_UNVERIFIED';

export function UserClaimsPanel({
  claims,
  vacancies,
  matches,
  selectedClaimIds,
  onToggle,
  onChange,
}: {
  claims: UserClaimDto[];
  vacancies: VacancyDto[];
  matches: MatchResultDto[];
  selectedClaimIds: string[];
  onToggle: (id: string) => void;
  onChange: () => void | Promise<void>;
}) {
  const { api } = useAuth();
  const { t } = useI18n();
  const [text, setText] = useState('');
  const [provenance, setProvenance] = useState<Provenance>('USER_PROVIDED');
  const [vacancyId, setVacancyId] = useState('');
  const [matchResultId, setMatchResultId] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onCreate(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    const payload = {
      text,
      provenance,
      ...(vacancyId ? { vacancyId } : {}),
      ...(matchResultId ? { matchResultId } : {}),
    };
    const parsed = CreateUserClaimSchema.safeParse(payload);
    if (!parsed.success) {
      setFieldError(parsed.error.flatten().fieldErrors.text?.[0] ?? t('documents.claims.invalid'));
      return;
    }
    setFieldError(null);
    setSaving(true);
    try {
      await api.createUserClaim(parsed.data);
      setText('');
      await onChange();
    } catch (error) {
      setFormError(
        error instanceof ApiClientError ? error.message : t('documents.claims.createFail'),
      );
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(id: string) {
    try {
      await api.deleteUserClaim(id);
      await onChange();
    } catch (error) {
      setFormError(
        error instanceof ApiClientError ? error.message : t('documents.claims.deleteFail'),
      );
    }
  }

  return (
    <section aria-labelledby="claims-heading">
      <h3 id="claims-heading">{t('documents.claims.title')}</h3>
      {formError && <p role="alert">{formError}</p>}

      {claims.length === 0 ? (
        <p>{t('documents.claims.noneYet')}</p>
      ) : (
        <ul className="claim-list">
          {claims.map((claim) => (
            <li key={claim.id}>
              <label>
                <input
                  type="checkbox"
                  checked={selectedClaimIds.includes(claim.id)}
                  onChange={() => onToggle(claim.id)}
                />
                {claim.text}
              </label>{' '}
              <em data-testid={`claim-provenance-${claim.id}`}>
                {claim.provenance === 'USER_PROVIDED_UNVERIFIED'
                  ? t('documents.claims.userUnverified')
                  : enumLabel(t, 'provenance', claim.provenance)}
              </em>{' '}
              <Button variant="ghost" size="sm" onClick={() => onDelete(claim.id)}>
                {t('documents.claims.delete')}
              </Button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={onCreate} noValidate>
        <Field id="claim-text" label={t('documents.claims.text')} error={fieldError ?? undefined}>
          <Textarea id="claim-text" value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
        <Field id="claim-provenance" label={t('documents.claims.provenance')}>
          <Select
            id="claim-provenance"
            value={provenance}
            onChange={(e) => setProvenance(e.target.value as Provenance)}
          >
            <option value="USER_PROVIDED">{enumLabel(t, 'provenance', 'USER_PROVIDED')}</option>
            <option value="USER_PROVIDED_UNVERIFIED">
              {enumLabel(t, 'provenance', 'USER_PROVIDED_UNVERIFIED')}
            </option>
          </Select>
        </Field>
        <Field id="claim-vacancy" label={t('documents.claims.assocVacancy')}>
          <Select
            id="claim-vacancy"
            value={vacancyId}
            onChange={(e) => setVacancyId(e.target.value)}
          >
            <option value="">{t('common.none')}</option>
            {vacancies.map((v) => (
              <option key={v.id} value={v.id}>
                {v.title ?? t('documents.generate.untitled')}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="claim-match" label={t('documents.claims.assocMatch')}>
          <Select
            id="claim-match"
            value={matchResultId}
            onChange={(e) => setMatchResultId(e.target.value)}
          >
            <option value="">{t('common.none')}</option>
            {matches.map((m) => (
              <option key={m.id} value={m.id}>
                {t('documents.claims.scoreOption', { score: m.score })}
              </option>
            ))}
          </Select>
        </Field>
        <Button type="submit" loading={saving}>
          {saving ? t('documents.claims.adding') : t('documents.claims.add')}
        </Button>
      </form>
    </section>
  );
}

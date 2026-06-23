import { useState } from 'react';
import { AddSkillSchema, type SkillDto } from '@applypilot/shared-types';
import { ApiClientError } from '../../lib/api-client';
import { useAuth } from '../../lib/auth';
import { Button, Chip, ConfirmDialog, Field, Input, useToast } from '../../components/ui';
import { useI18n } from '../../lib/i18n/I18nProvider';
import { pickFirstErrors, trimmedOrUndefined } from './profile-utils';

export function SkillsSection({
  skills,
  onAdded,
}: {
  skills: SkillDto[];
  onAdded: () => void | Promise<void>;
}) {
  const { api } = useAuth();
  const { t } = useI18n();
  const { notify } = useToast();

  const [name, setName] = useState('');
  const [level, setLevel] = useState('');
  const [category, setCategory] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<SkillDto | null>(null);

  async function confirmDelete() {
    const skill = pendingDelete;
    setPendingDelete(null);
    if (!skill) return;
    try {
      await api.deleteProfileSkill(skill.id);
      notify(t('toast.removed'), 'ok');
      await onAdded();
    } catch {
      notify(t('toast.failed'), 'danger');
    }
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    const parsed = AddSkillSchema.safeParse({
      name: name.trim(),
      level: trimmedOrUndefined(level),
      category: trimmedOrUndefined(category),
    });
    if (!parsed.success) {
      setErrors(pickFirstErrors(parsed.error.flatten().fieldErrors));
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await api.addProfileSkill(parsed.data);
      setName('');
      setLevel('');
      setCategory('');
      await onAdded();
    } catch (error) {
      setFormError(error instanceof ApiClientError ? error.message : t('profile.skills.fail'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="skills-heading" className="panel">
      <h3 id="skills-heading">{t('profile.skills.title')}</h3>
      {skills.length === 0 ? (
        <p className="muted-note">{t('profile.skills.empty')}</p>
      ) : (
        <div className="chip-row">
          {skills.map((skill) => (
            <Chip
              key={skill.id}
              onRemove={() => setPendingDelete(skill)}
              removeLabel={`${t('common.delete')}: ${skill.name}`}
            >
              {skill.name}
              {skill.level ? ` · ${skill.level}` : ''}
            </Chip>
          ))}
        </div>
      )}
      <form onSubmit={onSubmit} noValidate className="inline-form">
        {formError && <p role="alert">{formError}</p>}
        <Field id="skill-name" label={t('profile.skills.name')} error={errors.name}>
          <Input id="skill-name" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field id="skill-level" label={t('profile.skills.level')}>
          <Input id="skill-level" value={level} onChange={(e) => setLevel(e.target.value)} />
        </Field>
        <Field id="skill-category" label={t('profile.skills.category')}>
          <Input
            id="skill-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
        </Field>
        <Button type="submit" loading={saving}>
          {saving ? t('profile.adding') : t('profile.skills.add')}
        </Button>
      </form>

      <ConfirmDialog
        open={pendingDelete !== null}
        title={t('confirm.title')}
        message={t('confirm.deleteSkill')}
        confirmLabel={t('common.delete')}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </section>
  );
}

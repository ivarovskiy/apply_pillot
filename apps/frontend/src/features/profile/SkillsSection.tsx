import { useState } from 'react';
import { AddSkillSchema, type SkillDto } from '@applypilot/shared-types';
import { ApiClientError } from '../../lib/api-client';
import { useAuth } from '../../lib/auth';
import { Chip } from '../../components/ui';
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

  async function remove(id: string) {
    if (typeof window !== 'undefined' && !window.confirm(t('confirm.deleteSkill'))) return;
    await api.deleteProfileSkill(id);
    await onAdded();
  }

  const [name, setName] = useState('');
  const [level, setLevel] = useState('');
  const [category, setCategory] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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
              onRemove={() => void remove(skill.id)}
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
        <div>
          <label htmlFor="skill-name">{t('profile.skills.name')}</label>
          <input id="skill-name" value={name} onChange={(e) => setName(e.target.value)} />
          {errors.name && <p>{errors.name}</p>}
        </div>
        <div>
          <label htmlFor="skill-level">{t('profile.skills.level')}</label>
          <input id="skill-level" value={level} onChange={(e) => setLevel(e.target.value)} />
        </div>
        <div>
          <label htmlFor="skill-category">{t('profile.skills.category')}</label>
          <input
            id="skill-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
        </div>
        <button type="submit" disabled={saving}>
          {saving ? t('profile.adding') : t('profile.skills.add')}
        </button>
      </form>
    </section>
  );
}

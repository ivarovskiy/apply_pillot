import { useEffect, useRef, useState } from 'react';
import type { VacancyDto } from '@applypilot/shared-types';
import { ApiClientError } from '../../lib/api-client';
import { useAuth } from '../../lib/auth';
import { Button } from '../../components/ui';
import { useI18n } from '../../lib/i18n/I18nProvider';

type Phase = 'idle' | 'queued' | 'extracting' | 'error';

/**
 * Triggers POST /vacancies/:id/extract-requirements and, when a job is returned,
 * polls GET /jobs/:id until COMPLETED/FAILED. Polling is cancelled on unmount.
 */
export function VacancyExtractButton({
  vacancy,
  onChange,
  pollIntervalMs = 2000,
}: {
  vacancy: VacancyDto;
  onChange: () => void | Promise<void>;
  pollIntervalMs?: number;
}) {
  const { api } = useAuth();
  const { t } = useI18n();
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  function stop() {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }

  async function pollJob(jobId: string) {
    if (!mounted.current) return;
    try {
      const job = await api.getJob(jobId);
      if (!mounted.current) return;
      if (job.status === 'COMPLETED' || job.status === 'FAILED') {
        stop();
        setPhase('idle');
        if (job.status === 'FAILED') setError(job.error ?? t('vacancies.extract.failed'));
        await onChange();
        return;
      }
      setPhase('extracting');
      timer.current = setTimeout(() => void pollJob(jobId), pollIntervalMs);
    } catch (err) {
      if (!mounted.current) return;
      stop();
      setPhase('error');
      setError(err instanceof ApiClientError ? err.message : t('vacancies.extract.statusFail'));
    }
  }

  async function onExtract() {
    setError(null);
    setPhase('queued');
    try {
      const result = await api.extractVacancyRequirements(vacancy.id);
      if ('jobType' in result) {
        await onChange();
        void pollJob(result.jobId);
      } else {
        setPhase('idle');
        await onChange();
      }
    } catch (err) {
      setPhase('error');
      if (err instanceof ApiClientError) {
        setError(
          err.code === 'VACANCY_DESCRIPTION_EMPTY' ? t('vacancies.import.urlNote') : err.message,
        );
      } else {
        setError(t('vacancies.extract.startFail'));
      }
    }
  }

  if (vacancy.normalized) return null;

  const busy = phase === 'queued' || phase === 'extracting';
  return (
    <div>
      <Button variant="secondary" onClick={onExtract} loading={busy}>
        {busy ? t('vacancies.extract.extracting') : t('vacancies.extract')}
      </Button>
      {phase === 'queued' && <span role="status">{t('vacancies.extract.queued')}</span>}
      {phase === 'extracting' && <span role="status">{t('vacancies.extract.extracting')}</span>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

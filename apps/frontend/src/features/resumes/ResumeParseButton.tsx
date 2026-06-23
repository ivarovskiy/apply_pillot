import { useEffect, useRef, useState } from 'react';
import type { ResumeDto } from '@applypilot/shared-types';
import { ApiClientError } from '../../lib/api-client';
import { useAuth } from '../../lib/auth';
import { Button } from '../../components/ui';
import { useI18n } from '../../lib/i18n/I18nProvider';

type Phase = 'idle' | 'queued' | 'parsing' | 'error';

/**
 * Triggers POST /resumes/:id/parse and, when a job is returned, polls GET /jobs/:id
 * until the job is COMPLETED/FAILED. Polling is cancelled on unmount.
 */
export function ResumeParseButton({
  resume,
  onChange,
  pollIntervalMs = 2000,
}: {
  resume: ResumeDto;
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
        if (job.status === 'FAILED') setError(job.error ?? t('resumes.parseFailedMsg'));
        await onChange();
        return;
      }
      setPhase('parsing');
      timer.current = setTimeout(() => void pollJob(jobId), pollIntervalMs);
    } catch (err) {
      if (!mounted.current) return;
      stop();
      setPhase('error');
      setError(err instanceof ApiClientError ? err.message : t('resumes.parseStatusFail'));
    }
  }

  async function onParse() {
    setError(null);
    setPhase('queued');
    try {
      const result = await api.parseResume(resume.id);
      if ('jobType' in result) {
        await onChange();
        void pollJob(result.jobId);
      } else {
        setPhase('idle');
        await onChange();
      }
    } catch (err) {
      setPhase('error');
      setError(err instanceof ApiClientError ? err.message : t('resumes.parseStartFail'));
    }
  }

  if (resume.status === 'PARSED') return null;

  const busy = phase === 'queued' || phase === 'parsing' || resume.status === 'PARSING';
  const label = busy
    ? t('resumes.parsing')
    : resume.status === 'PARSE_FAILED'
      ? t('resumes.parse.retry')
      : t('resumes.parse');

  return (
    <div>
      <Button variant="secondary" onClick={onParse} loading={busy}>
        {label}
      </Button>
      {phase === 'queued' && <span role="status">{t('resumes.queued')}</span>}
      {phase === 'parsing' && <span role="status">{t('resumes.parsing')}</span>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

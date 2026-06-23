import { useCallback, useEffect, useState } from 'react';
import type {
  DocumentDto,
  DocumentVersionDto,
  MatchResultDto,
  ResumeDto,
  UserClaimDto,
  VacancyDto,
} from '@applypilot/shared-types';
import { ApiClientError } from '../lib/api-client';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n/I18nProvider';
import { ErrorState, LoadingState, WorkspaceHeader } from '../components/ui';
import {
  DocumentGenerationForm,
  type GenerationSelection,
} from '../features/documents/DocumentGenerationForm';
import { DocumentList } from '../features/documents/DocumentList';
import { DocumentVersionPanel } from '../features/documents/DocumentVersionPanel';
import { UserClaimsPanel } from '../features/documents/UserClaimsPanel';

interface Data {
  resumes: ResumeDto[];
  vacancies: VacancyDto[];
  matches: MatchResultDto[];
  documents: DocumentDto[];
  userClaims: UserClaimDto[];
}

type State =
  | { status: 'loading' }
  | { status: 'ready'; data: Data }
  | { status: 'error'; message: string };

export function DocumentsPage() {
  const { api } = useAuth();
  const { t } = useI18n();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [selectedVersion, setSelectedVersion] = useState<DocumentVersionDto | null>(null);
  const [selectedClaimIds, setSelectedClaimIds] = useState<string[]>([]);
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [resumes, vacancies, matches, documents, userClaims] = await Promise.all([
        api.listResumes(),
        api.listVacancies(),
        api.listMatches(),
        api.listDocuments(),
        api.listUserClaims(),
      ]);
      setState({ status: 'ready', data: { resumes, vacancies, matches, documents, userClaims } });
    } catch (error) {
      setState({
        status: 'error',
        message: error instanceof ApiClientError ? error.message : t('error.loadFailed'),
      });
    }
  }, [api, t]);

  const refreshDocuments = useCallback(async () => {
    const documents = await api.listDocuments();
    setState((prev) =>
      prev.status === 'ready' ? { status: 'ready', data: { ...prev.data, documents } } : prev,
    );
  }, [api]);

  const refreshClaims = useCallback(async () => {
    const userClaims = await api.listUserClaims();
    setState((prev) =>
      prev.status === 'ready' ? { status: 'ready', data: { ...prev.data, userClaims } } : prev,
    );
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  if (state.status === 'loading') return <LoadingState lines={4} label={t('overview.loading')} />;
  if (state.status === 'error')
    return <ErrorState message={state.message} onRetry={() => void load()} />;

  const { resumes, vacancies, matches, documents, userClaims } = state.data;

  function toggleClaim(id: string) {
    setSelectedClaimIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  }

  async function onGenerate(selection: GenerationSelection) {
    setGenerateError(null);
    setGenerating(true);
    const payload = {
      vacancyId: selection.vacancyId,
      resumeId: selection.resumeId,
      matchResultId: selection.matchResultId,
      generationMode: selection.generationMode,
      ...(selectedClaimIds.length > 0 ? { userClaimIds: selectedClaimIds } : {}),
    };
    try {
      const version =
        selection.docType === 'COVER_LETTER'
          ? await api.generateCoverLetterDocument(payload)
          : await api.generateResumeDocument(payload);
      setSelectedVersion(version);
      await refreshDocuments();
    } catch (error) {
      setGenerateError(
        error instanceof ApiClientError ? error.message : 'Failed to generate document',
      );
    } finally {
      setGenerating(false);
    }
  }

  async function onSelectVersion(versionId: string) {
    setSelectedVersion(await api.getDocumentVersion(versionId));
  }

  async function onVersionChanged() {
    if (selectedVersion) setSelectedVersion(await api.getDocumentVersion(selectedVersion.id));
    await refreshDocuments();
  }

  return (
    <section aria-labelledby="documents-heading">
      <WorkspaceHeader
        id="documents-heading"
        title={t('nav.documents')}
        subtitle={t('documents.subtitle')}
      />
      <DocumentGenerationForm
        resumes={resumes}
        vacancies={vacancies}
        matches={matches}
        selectedClaimCount={selectedClaimIds.length}
        generating={generating}
        error={generateError}
        onGenerate={onGenerate}
      />
      <UserClaimsPanel
        claims={userClaims}
        vacancies={vacancies}
        matches={matches}
        selectedClaimIds={selectedClaimIds}
        onToggle={toggleClaim}
        onChange={refreshClaims}
      />
      {selectedVersion && (
        <DocumentVersionPanel version={selectedVersion} onChange={onVersionChanged} />
      )}
      <section aria-labelledby="doclist-heading">
        <h3 id="doclist-heading">{t('documents.list.title')}</h3>
        <DocumentList
          documents={documents}
          onSelectVersion={onSelectVersion}
          onChanged={async () => {
            setSelectedVersion(null);
            await refreshDocuments();
          }}
        />
      </section>
    </section>
  );
}

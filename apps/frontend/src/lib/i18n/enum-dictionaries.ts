// Localized display labels for backend enum values. Keys are `enum.<kind>.<VALUE>`.
// The raw enum is never rendered to the user; API payloads are unaffected.
export const enumEn: Record<string, string> = {
  'enum.documentType.RESUME': 'Resume',
  'enum.documentType.COVER_LETTER': 'Cover letter',

  'enum.generationMode.STRICT_VERIFIED': 'Strict (verified only)',
  'enum.generationMode.AGGRESSIVE_GROUNDED': 'Grounded (verified + your facts)',
  'enum.generationMode.USER_CONTROLLED_UNVERIFIED': 'User-controlled (unverified)',
  'enum.generationMode.ASPIRATIONAL_DRAFT': 'Aspirational draft',

  'enum.versionStatus.GENERATED': 'Generated',
  'enum.versionStatus.VERIFYING': 'Verifying',
  'enum.versionStatus.DRAFT': 'Draft',
  'enum.versionStatus.APPROVED': 'Approved',
  'enum.versionStatus.NEEDS_REVIEW': 'Needs review',

  'enum.verificationStatus.PENDING': 'Pending',
  'enum.verificationStatus.VERIFIED': 'Verified',
  'enum.verificationStatus.FAILED': 'Failed',

  'enum.provenance.VERIFIED': 'Verified',
  'enum.provenance.USER_PROVIDED': 'Provided by you',
  'enum.provenance.USER_PROVIDED_UNVERIFIED': 'Provided by you (unverified)',
  'enum.provenance.INFERRED_FROM_VERIFIED': 'Inferred from verified',
  'enum.provenance.LEARNING_TARGET': 'Learning target',
  'enum.provenance.PORTFOLIO_SUGGESTION': 'Portfolio suggestion',
  'enum.provenance.ASPIRATIONAL_ONLY': 'Aspirational only',

  'enum.claimPolicy.CAN_USE_IN_APPLICATION': 'Ready to use',
  'enum.claimPolicy.NEEDS_USER_EVIDENCE': 'Needs your evidence',
  'enum.claimPolicy.LEARNING_ONLY': 'Learning only',
  'enum.claimPolicy.ASPIRATIONAL_ONLY': 'Aspirational only',

  'enum.priority.HIGH': 'High priority',
  'enum.priority.MEDIUM': 'Medium priority',
  'enum.priority.LOW': 'Low priority',

  'enum.applicationStatus.DRAFT': 'Draft',
  'enum.applicationStatus.READY': 'Ready',
  'enum.applicationStatus.SUBMITTED': 'Submitted',
  'enum.applicationStatus.INTERVIEW': 'Interview',
  'enum.applicationStatus.OFFER': 'Offer',
  'enum.applicationStatus.REJECTED': 'Rejected',
  'enum.applicationStatus.WITHDRAWN': 'Withdrawn',

  'enum.eventType.CREATED': 'Created',
  'enum.eventType.DOCUMENTS_LINKED': 'Documents linked',
  'enum.eventType.STATUS_CHANGED': 'Status changed',
  'enum.eventType.SUBMITTED': 'Submitted',
  'enum.eventType.NOTE_ADDED': 'Note added',
  'enum.eventType.WITHDRAWN': 'Withdrawn',

  'enum.resumeStatus.UPLOAD_PENDING': 'Upload pending',
  'enum.resumeStatus.UPLOADED': 'Uploaded',
  'enum.resumeStatus.PARSING': 'Parsing',
  'enum.resumeStatus.PARSED': 'Parsed',
  'enum.resumeStatus.PARSE_FAILED': 'Parse failed',

  'enum.jobStatus.QUEUED': 'Queued',
  'enum.jobStatus.ACTIVE': 'Running',
  'enum.jobStatus.COMPLETED': 'Completed',
  'enum.jobStatus.FAILED': 'Failed',

  'enum.sourceType.PASTE': 'Pasted text',
  'enum.sourceType.URL': 'URL (metadata only)',

  'enum.requirementType.SKILL': 'Skill',
  'enum.requirementType.EXPERIENCE': 'Experience',
  'enum.requirementType.EDUCATION': 'Education',
  'enum.requirementType.CERTIFICATION': 'Certification',
  'enum.requirementType.LANGUAGE': 'Language',
  'enum.requirementType.RESPONSIBILITY': 'Responsibility',
  'enum.requirementType.OTHER': 'Other',
};

export const enumUk: Record<string, string> = {
  'enum.documentType.RESUME': 'Резюме',
  'enum.documentType.COVER_LETTER': 'Супровідний лист',

  'enum.generationMode.STRICT_VERIFIED': 'Строгий (лише підтверджене)',
  'enum.generationMode.AGGRESSIVE_GROUNDED': 'Обґрунтований (підтверджене + ваші факти)',
  'enum.generationMode.USER_CONTROLLED_UNVERIFIED': 'Користувацький (непідтверджене)',
  'enum.generationMode.ASPIRATIONAL_DRAFT': 'Чернетка-намір',

  'enum.versionStatus.GENERATED': 'Згенеровано',
  'enum.versionStatus.VERIFYING': 'Перевірка',
  'enum.versionStatus.DRAFT': 'Чернетка',
  'enum.versionStatus.APPROVED': 'Затверджено',
  'enum.versionStatus.NEEDS_REVIEW': 'Потребує перегляду',

  'enum.verificationStatus.PENDING': 'Очікує',
  'enum.verificationStatus.VERIFIED': 'Підтверджено',
  'enum.verificationStatus.FAILED': 'Не пройдено',

  'enum.provenance.VERIFIED': 'Підтверджено',
  'enum.provenance.USER_PROVIDED': 'Вказано вами',
  'enum.provenance.USER_PROVIDED_UNVERIFIED': 'Вказано вами (без підтвердження)',
  'enum.provenance.INFERRED_FROM_VERIFIED': 'Виведено з підтвердженого',
  'enum.provenance.LEARNING_TARGET': 'Ціль для навчання',
  'enum.provenance.PORTFOLIO_SUGGESTION': 'Порада для портфоліо',
  'enum.provenance.ASPIRATIONAL_ONLY': 'Лише як намір',

  'enum.claimPolicy.CAN_USE_IN_APPLICATION': 'Готово до використання',
  'enum.claimPolicy.NEEDS_USER_EVIDENCE': 'Потрібні ваші докази',
  'enum.claimPolicy.LEARNING_ONLY': 'Лише для навчання',
  'enum.claimPolicy.ASPIRATIONAL_ONLY': 'Лише як намір',

  'enum.priority.HIGH': 'Високий пріоритет',
  'enum.priority.MEDIUM': 'Середній пріоритет',
  'enum.priority.LOW': 'Низький пріоритет',

  'enum.applicationStatus.DRAFT': 'Чернетка',
  'enum.applicationStatus.READY': 'Готова',
  'enum.applicationStatus.SUBMITTED': 'Надіслано',
  'enum.applicationStatus.INTERVIEW': 'Співбесіда',
  'enum.applicationStatus.OFFER': 'Пропозиція',
  'enum.applicationStatus.REJECTED': 'Відмова',
  'enum.applicationStatus.WITHDRAWN': 'Відкликано',

  'enum.eventType.CREATED': 'Створено',
  'enum.eventType.DOCUMENTS_LINKED': 'Документи прикріплено',
  'enum.eventType.STATUS_CHANGED': 'Статус змінено',
  'enum.eventType.SUBMITTED': 'Надіслано',
  'enum.eventType.NOTE_ADDED': 'Додано нотатку',
  'enum.eventType.WITHDRAWN': 'Відкликано',

  'enum.resumeStatus.UPLOAD_PENDING': 'Очікує завантаження',
  'enum.resumeStatus.UPLOADED': 'Завантажено',
  'enum.resumeStatus.PARSING': 'Опрацювання',
  'enum.resumeStatus.PARSED': 'Опрацьовано',
  'enum.resumeStatus.PARSE_FAILED': 'Помилка опрацювання',

  'enum.jobStatus.QUEUED': 'У черзі',
  'enum.jobStatus.ACTIVE': 'Виконується',
  'enum.jobStatus.COMPLETED': 'Завершено',
  'enum.jobStatus.FAILED': 'Помилка',

  'enum.sourceType.PASTE': 'Вставлений текст',
  'enum.sourceType.URL': 'URL (лише метадані)',

  'enum.requirementType.SKILL': 'Навичка',
  'enum.requirementType.EXPERIENCE': 'Досвід',
  'enum.requirementType.EDUCATION': 'Освіта',
  'enum.requirementType.CERTIFICATION': 'Сертифікація',
  'enum.requirementType.LANGUAGE': 'Мова',
  'enum.requirementType.RESPONSIBILITY': 'Обовʼязок',
  'enum.requirementType.OTHER': 'Інше',
};

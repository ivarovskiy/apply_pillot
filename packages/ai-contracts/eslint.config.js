import config from '@applypilot/eslint-config';

/**
 * Boundary check: ai-contracts must stay framework-free and free of
 * provider/infra SDKs. NestJS-specific wiring lives only in apps/backend.
 */
export default [
  ...config,
  {
    files: ['src/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['@nestjs/*'], message: 'ai-contracts must stay framework-free.' },
            {
              group: ['openai', '@anthropic-ai/*', '@aws-sdk/*', 'bullmq', 'ioredis', 'express'],
              message: 'ai-contracts must not depend on provider/infra SDKs.',
            },
          ],
        },
      ],
    },
  },
];

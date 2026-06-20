// Isolate the BullMQ Redis keyspace for the e2e run BEFORE any module reads env
// (env is parsed once at import time). This makes the queues hermetic: only the
// app booted by the test (including failure specs that override a provider) can
// consume its own jobs — a separate `worker:dev` process on the same Redis uses
// the default 'bull' prefix and will not steal jobs from the e2e run.
process.env.BULLMQ_PREFIX = process.env.BULLMQ_PREFIX ?? 'applypilot-e2e';

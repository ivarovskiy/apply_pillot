# Architecture

Monorepo

apps/
  frontend/
  backend/

packages/
  shared-types/
  shared-utils/

Backend modules:
- auth
- users
- profiles
- resumes
- vacancies
- matching
- applications
- ai

Layers:
Controller -> Service -> Repository

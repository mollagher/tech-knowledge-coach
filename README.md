# Tech Knowledge Coach (Local)

A local Node.js + React-style app for learning technical topics by typing answers and getting AI feedback.

## Features

- Flashcard-style technical questions
- Type your answer (no multiple choice)
- OpenAI qualitative feedback with strengths and next steps
- SQLite progress tracking
- Qualitative coaching (no numeric score shown)
- "Teach Me" page to select any term and get a simple explanation + everyday metaphor
- "Add a term" in Teach Me page to generate and persist a new lesson on demand
- First generated teaching descriptions are cached in SQLite for offline reuse

## Quick Start

1. Copy env file:

   ```bash
   cp .env.example .env
   ```

2. Add your `OPENAI_API_KEY` in `.env` (optional but recommended).

3. Run:

   ```bash
   npm run dev
   ```

4. Open [http://localhost:8788](http://localhost:8788)
5. Open [http://localhost:8788/teach.html](http://localhost:8788/teach.html) for dedicated teach mode

## Docker Compose

Run the app in a container with persistent SQLite storage:

```bash
docker compose up --build
```

The app will be available at [http://localhost:8788](http://localhost:8788) and the health check at [http://localhost:8788/health](http://localhost:8788/health).

The Compose setup mounts a named volume at `/app/data`, so the deployed SQLite file survives container restarts.

## Deployment Files

This service now includes:

- `Dockerfile` for a production image
- `docker-compose.yml` for local container parity
- `.gitlab-ci.yml` for test, image build, and non-prod deploy stages
- `auto-deploy-values.yaml` as the Kubernetes manifest template consumed by the deploy job

## Expected GitLab Variables

The GitLab deploy pipeline expects these CI/CD variables:

- `CI_REGISTRY_USER` and `CI_REGISTRY_PASSWORD` for container registry push access
- `KUBECONFIG` as a GitLab file variable for the target cluster
- `KUBE_NAMESPACE` for the non-prod namespace, if you want to override the default
- `INGRESS_HOST` for the internal hostname to assign to the service ingress
- `OPENAI_API_KEY` for AI-backed tutoring in the deployed environment
- `OPENAI_MODEL` optionally, to override the default model

If `OPENAI_API_KEY` is not supplied, the deployed app still works using local heuristic feedback.

## Notes

- Without an OpenAI key, the app still works using local heuristic feedback.
- Local SQLite defaults to `data/app.db`.
- Deployed SQLite persistence depends on the mounted volume at `/app/data`.
- The server binds to `127.0.0.1` by default locally and can be exposed for containers with `HOST=0.0.0.0`.

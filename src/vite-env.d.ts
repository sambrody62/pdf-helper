/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** The hosted AI service, e.g. https://pdf-helper-ai.example.workers.dev (no trailing slash). */
  readonly VITE_AI_SERVICE_URL?: string
}

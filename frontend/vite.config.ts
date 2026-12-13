import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const clerkKey = loadEnv(mode, process.cwd(), '').VITE_CLERK_PUBLISHABLE_KEY?.trim()
  if (clerkKey && !/^pk_(test|live)_/.test(clerkKey)) {
    throw new Error('VITE_CLERK_PUBLISHABLE_KEY must be a Clerk publishable key (pk_test_... or pk_live_...). Never put a secret key here.')
  }

  return {
    plugins: [react()],
  }
})

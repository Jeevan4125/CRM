# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

## Google, Microsoft, and GitHub sign-in

Email/password sign-in and registration continue to use the CRM backend. Social sign-in uses the selected Clerk application and requires both frontend and backend configuration:

- Set `VITE_CLERK_PUBLISHABLE_KEY` in the frontend environment.
- Set `CLERK_ENABLED=true`, `CLERK_SECRET_KEY`, `CLERK_ISSUER`, and `CLERK_JWKS_URL` in the backend environment. Keep the secret key server-side and out of source control.
- In the Clerk Dashboard, enable Google, Microsoft, and GitHub for sign-up and sign-in, and allow the `/sso-callback` URL for each frontend origin (for local development, `http://localhost:5173/sso-callback`). The frontend forces Clerk sign-in and sign-up redirects through this callback so the CRM can finish creating its own session.
- Set `CLERK_ALLOWED_PARTIES` to the exact frontend origins served by this CRM.

The backend verifies Clerk session signatures and issuer, checks the authorized party, and accepts only verified primary emails. A verified social email links to the matching CRM account. A new social account gets a Free CRM workspace; existing CRM authenticator MFA remains required.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `oxlint-tsgolint` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.

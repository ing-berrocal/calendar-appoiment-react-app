# Copilot Instructions

## Project summary

- React 19 + TypeScript SPA built with Vite, React Router, React Suite 6, and `@rsuite/icons`.
- The application authenticates through Keycloak with PKCE S256 and consumes a tenant-scoped backend API.
- `src/main.tsx` is the provider and router composition root:
  `AuthProvider` -> `TenantProvider` -> `BrowserRouter` -> `App`.
- `src/App.tsx` owns the application shell, sidebar navigation, route table, top bar, and tenant selection gate.
- Feature code is separated under `src/modules/<feature>/`. Pages, API adapters, styles, types, and barrel exports are commonly co-located.

## Build, lint, and test

Use npm; `package-lock.json` is committed.

- Install dependencies: `npm install`
- Start the development server: `npm run dev`
- Production build: `npm run build`
  - Runs `tsc -b` and then `vite build`.
- Preview the build: `npm run preview`
- Lint the full repository: `npm run lint`
- Lint one file: `npx eslint src/App.tsx`
- Replace the file path above to lint another source file.
- No test runner or test script is configured, and no `*.test.*` or `*.spec.*` files exist. There is no single-test command.

Docker inputs are also available:

- Development image: `docker build -f Dockerfile.node -t calendar-app-node .`
- Production image: `docker build -f Dockerfile -t calendar-app-nginx .`

## Environment and authentication

Copy `.env.example` to `.env` and configure:

- `VITE_API_BASE_URL`: required backend base URL.
- `VITE_KEYCLOAK_URL`: Keycloak base URL.
- `VITE_KEYCLOAK_REALM`: Keycloak realm.
- `VITE_KEYCLOAK_CLIENT_ID`: public Keycloak client ID.

`VITE_` values are public and included in the client build.

Authentication is initialized in `src/auth/keycloak.ts` and rendered by `src/auth/AuthProvider.tsx`. It uses the Authorization Code flow, PKCE S256, and a shared initialization promise so React StrictMode does not initialize Keycloak twice. `/signed-out` is the logout return route.

## Architecture and data flow

- `src/constants.ts#getApiUrl` validates and normalizes `VITE_API_BASE_URL`.
- `src/auth/authFetch.ts#authFetch` refreshes the Keycloak token and adds `Authorization: Bearer ...` to backend requests.
- Tenant access is loaded by `TenantProvider` through `listMyTenants()`. The provider exposes `tenants`, `selectedTenant`, loading/error state, `selectTenant()`, and `reload()`.
- The selected tenant is persisted per user in `localStorage` under `selectedTenant:<userId>`. Changing tenant must return route pages to data loaded for the new tenant.
- `src/App.tsx` renders `/settings` independently and blocks all appointment-domain routes until `selectedTenant` is set.
- Routes use `react-router-dom`. Preserve the existing `/appoiment/admin/add` and `/appoiment/admin/edit/:appointmentId` spelling unless changing all navigation and route references together.
- Feature modules contain `*Api.ts` request adapters; page components call those adapters and keep loading, error, and stale-result state local.
- Calendar and appointment flows share date helpers and appointment types from `src/modules/appointments/`.

## API and state conventions

- Do not call `fetch` directly for tenant or authenticated backend data; use `authFetch(getApiUrl(...), init)` or an existing module `request()` helper.
- Validate non-empty tenant IDs and URL-encode tenant IDs and numeric path parameters.
- Domain API modules return typed values and validate unknown JSON before returning it. Preserve runtime checks for arrays and required fields instead of casting API responses.
- Reject invalid IDs, dates, times, and form inputs in API functions when needed, and throw Spanish `Error` messages consistent with the existing UI.
- Use `AbortController` or a cancellation flag in effects that can finish after tenant/date changes or unmounting.
- Store the selected date, sidebar expansion, and page-specific loading/error data locally with `useState` or provider context only where values are shared.
- Tenant-dependent route content should be keyed or remounted when the selected tenant changes, as `/Routes key={selectedTenant}` does in `src/App.tsx`.

## UI conventions

- Every source identifier and code name is in English; preserve existing Spanish user-facing copy.
- Use React Suite components and `@rsuite/icons` for standard UI controls.
- Import React Suite base CSS once through `rsuite/dist/rsuite.min.css`; feature styles belong beside their pages, such as `src/modules/appointments/appointments.css`.
- Keep broad resets and root layout in `src/index.css`; keep app shell and React Suite overrides in `src/App.css` or the relevant feature CSS.
- Navigation is route-derived from `useLocation()` in `src/App.tsx`, separate from sidebar expansion state.
- Page loading and error messages use React Suite-compatible layout classes and semantic `role="status"` or `role="alert"` where appropriate.
- TypeScript strict checks include `noUnusedLocals` and `noUnusedParameters`; imports use ES modules and JSX uses the automatic React transform.
- `vite.config.ts` enables the React plugin and React Compiler Babel preset. The development server listens on port `5173` and allows Azure Web App hosts.

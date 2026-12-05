# Neon database and sign-in

For local development, set `DATABASE_URL` and `NEON_AUTH_URL` in `server/.env.neon`. Use the pooled Postgres connection string from the Neon console and the Auth base URL from the same branch and database. Set `VITE_NEON_AUTH_URL` to that same Auth URL in `client/.env.local`.

Run `npm run generate:postgres --prefix server` after installing server dependencies or changing the Postgres schema. To initialize an empty Neon database, run `node --env-file=.env.neon node_modules/prisma/build/index.js db push --schema prisma/postgres/schema.prisma` from `server`. Start both apps with `npm run dev` from the repository root.

Users create an account through the app's sign-in page. The server treats new accounts as viewers. Grant an administrator the `admin` role in the Neon Auth user directory for the connected branch. Existing local accounts need to register with Neon Auth and have their access reassigned.

For deployment, set the server variables in the backend runtime and the Vite variable before building the frontend. Add the deployed frontend origin to the Neon Auth trusted domains. The frontend expects the Express API at the same origin under `/api`.

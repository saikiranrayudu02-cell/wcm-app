# WCM Mission & Outreach

Admins schedule meetings and coordinators submit verification, attendance and evaluation forms. Zone and state leaders review reports. The Next.js app uses PostgreSQL through Prisma, Better Auth and Supabase storage. Capacitor hosts the deployed web app on Android and iOS.

## Local development

Use Node.js 22 or 24 and npm. From the project root, create a local configuration if one does not already exist.

```sh
cp -n .env.example .env
npm ci
```

Set DATABASE_URL and DIRECT_URL to a development PostgreSQL database and set BETTER_AUTH_SECRET to a unique random secret. Keep both app URLs on http://localhost:3000 for local development. Configure Supabase for uploads, Firebase for push notifications and OmniDimension for calling. Keep secrets out of version control.

For an **empty disposable development database only**, run `npx prisma db push` to create the schema. The migrations directory contains incremental changes and lacks an initial schema. Use a provisioned development account to sign in.

Run `npm run dev` and open [the login page](http://localhost:3000/login).

## Verification

- `npm test` runs local regression checks without writing to a database.
- `npm run lint` checks the source with ESLint.
- `npx prisma validate` validates the database schema.
- `npm run build` regenerates Prisma Client and builds the web app.
- `npm start` serves the production build locally.

Meeting days use Asia/Kolkata. Use formatDateIST for display and parseAuthoritativeDateIST for meeting dates. Store date-only values as YYYY-MM-DD.

## Mobile

The default server is https://wcm-app-six.vercel.app. To use another deployment, export its HTTPS origin in the shell before syncing. Capacitor reads this variable from the shell independently of Next.js.

```sh
export CAPACITOR_SERVER_URL=https://staging.example.com
npm run cap:sync
npm run cap:open
```

Replace the example origin with your deployment. For iOS use `npm run cap:sync:ios` and `npm run cap:open:ios` with Xcode installed. Android builds require the Android SDK and JDK 21. The APK script assumes Homebrew OpenJDK 21 on Apple Silicon. Run `unset CAPACITOR_SERVER_URL` and sync again to restore the default.

See [workflow validation](docs/WCM_BUSINESS_WORKFLOW_VALIDATION.md) and the [deployment checklist](docs/WCM_PRODUCTION_READINESS_REPORT.md).

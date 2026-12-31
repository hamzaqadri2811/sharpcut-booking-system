# SharpCut Studio

SharpCut Studio is a portfolio demo for a barbershop booking experience. It pairs a responsive React frontend with an ASP.NET Core API, live service and barber catalogs, availability-aware booking, and an admin dashboard.

## Features

- Browse live services, prices, durations, and barbers from the API.
- Book a service, barber, date, and available time through a guided flow.
- Look up and cancel a booking using its reference code and phone number.
- Review the daily schedule and booking summaries in the admin dashboard.
- Explore the UI in light and dark themes, with responsive desktop and mobile layouts.
- Use a read-only demo admin account to view the dashboard.
- See clear loading and error states when catalog requests are pending or unavailable.

## Demo admin

When `DemoMode` is enabled, sign in with:

- Username: `demo`
- Password: `demo1234`

The demo account is read-only. Demo bookings are seeded only when demo mode is enabled and the bookings table is empty. The seeded records use fictional customer details.

## Screenshots

Current QA captures are not selected as portfolio screenshots yet. Replace these placeholders with refreshed captures of the current UI:

- Homepage desktop: _screenshot placeholder_
- Booking flow mobile: _screenshot placeholder_
- Admin dashboard desktop: _screenshot placeholder_

## Tech stack

- Frontend: React 19, Vite, Tailwind CSS, Framer Motion, Lucide
- Backend: ASP.NET Core 10, Entity Framework Core, JWT authentication
- Database: SQL Server for local development; PostgreSQL is supported for deployment

## Local development

### Backend

Requirements: .NET 10 SDK and a local SQL Server instance.

Set the JWT signing key and real admin credentials in .NET user-secrets (never commit these values):

```powershell
cd BookingApi
dotnet user-secrets set "Jwt:Key" "<locally-generated-signing-key>"
dotnet user-secrets set "Admin:Username" "<local-admin-username>"
dotnet user-secrets set "Admin:Password" "<local-admin-password>"
dotnet ef database update
dotnet run --launch-profile http
```

The local API listens on `http://localhost:5134`. To enable portfolio demo seeding for a fresh database, set `DEMO_MODE=true` in the API process environment before starting it.

### Frontend

Requirements: Node.js 20+ and npm.

```powershell
cd sharp-cut-booking
Copy-Item .env.example .env
npm ci
npm run dev
```

The frontend runs on `http://localhost:5173`. Its API URL comes from `VITE_API_URL`, which defaults to the local API address when unset.

## Deployment environment variables

Configure these names in the deployment environment; do not put credentials in the repository:

- `DATABASE_URL`
- `PORT`
- `JWT_KEY`
- `ADMIN_USERNAME`
- `ADMIN_PASSWORD`
- `DEMO_MODE`
- `ALLOWED_CORS_ORIGINS`
- `VITE_API_URL`

`ALLOWED_CORS_ORIGINS` accepts comma-separated frontend origins. `DEMO_MODE` defaults to false. `PORT` defaults to 5134.

## Engineering highlights

- Concurrent booking requests for the same barber are serialized with a SQL Server application lock or a PostgreSQL transaction-scoped advisory lock.
- Public booking lookup requires both a reference code and phone match and returns only customer-facing booking details.
- Rate limits protect admin login, public booking lookup, and booking creation.
- Demo mode seeds fresh, fictional booking data only when the bookings table is empty and issues a read-only demo role.

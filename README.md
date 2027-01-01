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
dotnet user-secrets set "ADMIN_USERNAME" "<local-admin-username>"
dotnet user-secrets set "ADMIN_PASSWORD" "<local-admin-password>"
dotnet ef database update
dotnet run --launch-profile http
```

The API also reads `ADMIN_USERNAME` and `ADMIN_PASSWORD` from the process environment. For a one-session PowerShell run instead of user-secrets:

```powershell
$env:ADMIN_USERNAME = "<local-admin-username>"
$env:ADMIN_PASSWORD = "<local-admin-password>"
dotnet run --launch-profile http
```

The local API listens on `http://localhost:5134`. To enable the read-only portfolio demo login (`demo` / `demo1234`) and demo seeding for a fresh database, set `DEMO_MODE=true` in the API process environment before starting it.

Weekly salon closures are configured in `BookingApi/appsettings.json` with `ClosedDaysOfWeek`, using day names such as `["Sunday"]`. The default is an empty list, so no weekday is closed unless configured. Environment-based configuration can use keys such as `ClosedDaysOfWeek__0=Sunday`. Date-specific closures are managed in the admin dashboard under Time Off; their reason is not returned by public availability.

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

Configure these names in your API host's environment/secrets settings, then restart or redeploy the API. Do not put credentials in the repository or frontend `.env`:

- `DATABASE_URL`
- `ConnectionStrings__DefaultConnection` (alternative to `DATABASE_URL`)
- `PORT`
- `JWT_KEY`
- `ADMIN_USERNAME`
- `ADMIN_PASSWORD`
- `DEMO_MODE`
- `ALLOWED_CORS_ORIGINS`
- `ClosedDaysOfWeek__0` (and further indexed entries, if needed)

`ALLOWED_CORS_ORIGINS` accepts comma-separated frontend origins and overrides `AllowedCorsOrigins`. `DEMO_MODE` overrides `DemoMode`, which defaults to false. `PORT` defaults to 5134. Production publish output excludes `appsettings.Development.json`; its local SQL Server connection string is only used for development.

The frontend host uses `VITE_API_URL` to point the website at this API; it is not an API-host setting.

## Engineering highlights

- Concurrent booking requests for the same barber are serialized with a SQL Server application lock or a PostgreSQL transaction-scoped advisory lock.
- Booking creation and salon closure changes also serialize on the appointment date so a closure cannot race with a new booking.
- Public booking lookup requires both a reference code and phone match and returns only customer-facing booking details.
- Rate limits protect admin login, public booking lookup, and booking creation.
- Demo mode seeds fresh, fictional booking data only when the bookings table is empty and issues a read-only demo role.

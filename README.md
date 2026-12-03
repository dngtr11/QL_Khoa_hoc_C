# Course Management (ASP.NET Core 10 + EF Core + React)

E-learning platform: students buy and take courses, instructors publish them, admins moderate.
Roles: `ADMIN`, `INSTRUCTOR`, `STUDENT` (enforced server-side from the database on every request).

```
baitaplon/            ASP.NET Core project (Web API, EF Core, JWT)
  ClientApp/          React + Vite front-end (built into wwwroot)
  Migrations/         EF Core migrations
database/schema.sql   Idempotent SQL script generated from the migrations
```

## Requirements
.NET 10 SDK, SQL Server or LocalDB, Node 20+ (only to rebuild the front-end).

## Configuration (no secrets are stored in the repository)
Settings are read from user-secrets or environment variables. From the `baitaplon/` folder:

```bash
dotnet user-secrets set "ConnectionStrings:Default" "Server=(localdb)\MSSQLLocalDB;Database=course_management;Trusted_Connection=True;TrustServerCertificate=True"
dotnet user-secrets set "Jwt:Secret"               "<random string, 32+ chars>"
dotnet user-secrets set "Seed:AdminEmail"          "admin@example.com"
dotnet user-secrets set "Seed:AdminPassword"       "<choose a password>"
# optional
dotnet user-secrets set "Mail:Username" "..."      # password-reset email (otherwise the link is only logged)
dotnet user-secrets set "Vnpay:TmnCode" "..."      # VNPay sandbox
dotnet user-secrets set "Vnpay:HashSecret" "..."
```

In production use environment variables with `__` as separator, e.g. `Jwt__Secret`, `ConnectionStrings__Default`.
The app refuses to start when `Jwt:Secret` is missing or shorter than 32 characters.

## Database
The schema is created automatically at start-up (`Database.Migrate()`). To do it by hand:

```bash
dotnet ef database update                                   # apply migrations
dotnet ef migrations script --idempotent -o ../database/schema.sql   # regenerate the .sql
```

Roles are seeded on start-up; the first admin is created only when `Seed:AdminEmail` and `Seed:AdminPassword` are set.

## Run
```bash
cd baitaplon
dotnet run                # http://localhost:5227  (API + React app)
```
- Swagger UI (Development only): http://localhost:5227/swagger — use **Authorize** with the token from `POST /api/auth/login`.
- Logs: console + `logs/app-YYYYMMDD.log` (14 days).

Front-end development with hot reload: `cd ClientApp && npm ci && npm run dev` (proxies `/api` to port 5227).
To publish the front-end into the app: `npm run build` (outputs to `wwwroot/`), then rebuild the .NET project.

## Run with Docker (no .NET/SQL Server/Node needed on the host)
```bash
cp .env.example .env        # then edit the 4 values (DB password, JWT secret, admin e-mail/password)
docker compose up -d --build
# http://localhost:8080        site (MVC)      http://localhost:8080/app   React portal
# http://localhost:8080/swagger  API docs (Development environment)
docker compose down          # add -v to also delete the database and uploads
```
The compose file starts SQL Server 2022 and the app; the database is created by the EF migrations on first start.

## Security notes
- Passwords: BCrypt. Authentication: JWT bearer in the `Authorization` header, so classic CSRF does not apply
  (no auth cookie is ever sent automatically by the browser).
- Roles are loaded from the database on each request; nothing role-related is trusted from the client.
- Uploads: extension allow-list, per-type size limit, magic-byte check, fixed folders, random file names, `nosniff`.
- Deleting is a soft delete (`Deleted` flag + global query filter); financial records are never cascaded.

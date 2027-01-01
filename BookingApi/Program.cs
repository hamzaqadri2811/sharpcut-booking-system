using BookingApi.Data;
using BookingApi.Time;
using System.Security.Cryptography;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Npgsql;
using System.Text;

var builder = WebApplication.CreateBuilder(args);

var databaseUrl = builder.Configuration["DATABASE_URL"];
var configuredConnectionString = builder.Configuration.GetConnectionString("DefaultConnection");
var usePostgreSql = !string.IsNullOrWhiteSpace(databaseUrl) ||
    (!string.IsNullOrWhiteSpace(configuredConnectionString) &&
     IsPostgreSqlConnectionString(configuredConnectionString));
var configuredDatabase = string.IsNullOrWhiteSpace(databaseUrl)
    ? configuredConnectionString
    : databaseUrl;
var connectionString = usePostgreSql && !string.IsNullOrWhiteSpace(configuredDatabase)
    ? GetPostgreSqlConnectionString(configuredDatabase)
    : configuredDatabase;

if (string.IsNullOrWhiteSpace(connectionString))
{
    throw new InvalidOperationException(
        "Set DATABASE_URL or ConnectionStrings:DefaultConnection to configure the database.");
}

var demoModeValue = builder.Configuration["DEMO_MODE"] ??
    builder.Configuration["DemoMode"] ??
    "false";
var demoMode = bool.Parse(demoModeValue);
builder.Configuration["DemoMode"] = demoMode.ToString();

var jwtKey = builder.Configuration["JWT_KEY"] ?? builder.Configuration["Jwt:Key"];
if (string.IsNullOrWhiteSpace(jwtKey) && builder.Environment.IsDevelopment())
{
    jwtKey = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
    builder.Configuration["Jwt:Key"] = jwtKey;
}

if (string.IsNullOrWhiteSpace(jwtKey))
{
    throw new InvalidOperationException("Set JWT_KEY to configure token signing.");
}
builder.Configuration["Jwt:Key"] = jwtKey;

var configuredPort = builder.Configuration["PORT"];
if (!string.IsNullOrWhiteSpace(configuredPort))
{
    if (!int.TryParse(configuredPort, out var port) || port is < 1 or > 65535)
    {
        throw new InvalidOperationException("PORT must be a valid TCP port between 1 and 65535.");
    }

    builder.WebHost.UseUrls($"http://0.0.0.0:{port}");
}
else if (!builder.Environment.IsDevelopment())
{
    builder.WebHost.UseUrls("http://0.0.0.0:5134");
}
else if (string.IsNullOrWhiteSpace(builder.Configuration["urls"]))
{
    builder.WebHost.UseUrls("http://localhost:5134");
}

// Add services to the container.

builder.Services.AddControllers();
builder.Services.AddProblemDetails();
builder.Services.AddSingleton(new SalonSchedule(builder.Configuration));
builder.Services.AddDbContext<AppDbContext>(options =>
{
    if (usePostgreSql)
    {
        options.UseNpgsql(connectionString);
    }
    else
    {
        options.UseSqlServer(connectionString);
    }
});

var signingKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey));
builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = signingKey,
            ValidateIssuer = false,
            ValidateAudience = false,
            ValidateLifetime = true,
            ClockSkew = TimeSpan.Zero
        };
    });
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = async (context, cancellationToken) =>
    {
        await context.HttpContext.Response.WriteAsJsonAsync(
            new { message = "Too many requests. Please wait and try again." },
            cancellationToken);
    };

    options.AddPolicy("admin-login", context =>
        CreateClientLimiter(context, permitLimit: 5, TimeSpan.FromMinutes(1)));
    options.AddPolicy("booking-lookup", context =>
        CreateClientLimiter(context, permitLimit: 20, TimeSpan.FromMinutes(1)));
    options.AddPolicy("booking-create", context =>
        CreateClientLimiter(context, permitLimit: 10, TimeSpan.FromMinutes(1)));
});
builder.Services.AddCors(options =>
{
    var configuredOrigins = builder.Configuration["ALLOWED_CORS_ORIGINS"] ??
        builder.Configuration["AllowedCorsOrigins"];
    var allowedOrigins = (configuredOrigins ?? string.Empty)
        .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
        .Distinct(StringComparer.OrdinalIgnoreCase)
        .ToArray();
    if (allowedOrigins.Length == 0)
    {
        throw new InvalidOperationException(
            "Set ALLOWED_CORS_ORIGINS or AllowedCorsOrigins to configure CORS.");
    }

    options.AddPolicy("AllowFrontend", policy =>
        policy.WithOrigins(allowedOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod());
});

var app = builder.Build();

if (usePostgreSql)
{
    using var scope = app.Services.CreateScope();
    var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await dbContext.Database.EnsureCreatedAsync();
        await dbContext.Database.ExecuteSqlRawAsync("""
        ALTER TABLE "Bookings" ALTER COLUMN "StartTime" TYPE timestamp without time zone USING "StartTime" AT TIME ZONE 'UTC';
        ALTER TABLE "Bookings" ALTER COLUMN "EndTime" TYPE timestamp without time zone USING "EndTime" AT TIME ZONE 'UTC';
        ALTER TABLE "Bookings" ALTER COLUMN "CreatedAt" TYPE timestamp without time zone USING "CreatedAt" AT TIME ZONE 'UTC';
        """);
}

if (demoMode)
{
    using var scope = app.Services.CreateScope();
    var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await DemoBookingSeeder.SeedIfEmptyAsync(dbContext);
}

// Configure the HTTP request pipeline.

app.UseExceptionHandler();

app.UseHttpsRedirection();

app.UseRouting();

app.UseCors("AllowFrontend");

app.UseRateLimiter();

app.UseAuthentication();

app.UseAuthorization();

app.MapControllers();
app.MapGet("/health", () => Results.Ok(new { status = "ok" }));

app.Run();

static bool IsPostgreSqlConnectionString(string connectionString) =>
    connectionString.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase) ||
    connectionString.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase) ||
    connectionString.Contains("Host=", StringComparison.OrdinalIgnoreCase);

static string GetPostgreSqlConnectionString(string value)
{
    if (!Uri.TryCreate(value, UriKind.Absolute, out var uri) ||
        (uri.Scheme != "postgres" && uri.Scheme != "postgresql"))
    {
        return value;
    }

    var credentials = uri.UserInfo.Split(':', 2);
    var connectionBuilder = new NpgsqlConnectionStringBuilder
    {
        Host = uri.Host,
        Port = uri.IsDefaultPort ? 5432 : uri.Port,
        Database = Uri.UnescapeDataString(uri.AbsolutePath.Trim('/')),
        Username = Uri.UnescapeDataString(credentials[0]),
        Password = credentials.Length > 1 ? Uri.UnescapeDataString(credentials[1]) : string.Empty
    };

    foreach (var parameter in uri.Query.TrimStart('?').Split('&', StringSplitOptions.RemoveEmptyEntries))
    {
        var parts = parameter.Split('=', 2);
        var key = Uri.UnescapeDataString(parts[0].Replace('+', ' '));
        var parameterValue = parts.Length > 1
            ? Uri.UnescapeDataString(parts[1].Replace('+', ' '))
            : string.Empty;

        switch (key.ToLowerInvariant())
        {
            case "sslmode":
                connectionBuilder["SSL Mode"] = parameterValue;
                break;
            case "application_name":
                connectionBuilder["Application Name"] = parameterValue;
                break;
            case "connect_timeout":
                connectionBuilder["Timeout"] = parameterValue;
                break;
            default:
                throw new InvalidOperationException(
                    $"Unsupported DATABASE_URL query parameter: {key}.");
        }
    }

    return connectionBuilder.ConnectionString;
}

static RateLimitPartition<string> CreateClientLimiter(
    HttpContext context,
    int permitLimit,
    TimeSpan window)
{
    var clientIp = context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
    return RateLimitPartition.GetFixedWindowLimiter(
        clientIp,
        _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = permitLimit,
            Window = window,
            QueueLimit = 0,
            AutoReplenishment = true
        });
}

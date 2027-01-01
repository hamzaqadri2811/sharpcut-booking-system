using System.Security.Cryptography;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using BookingApi.Dtos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.IdentityModel.Tokens;

namespace BookingApi.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController(IConfiguration configuration) : ControllerBase
{
    [AllowAnonymous]
    [HttpPost("login")]
    [EnableRateLimiting("admin-login")]
    public ActionResult<AuthTokenResponseDto> Login(AuthLoginDto request)
    {
        var configuredUsername = configuration["ADMIN_USERNAME"] ??
            configuration["Admin:Username"];
        var configuredPassword = configuration["ADMIN_PASSWORD"] ??
            configuration["Admin:Password"];
        var hasAdminCredentials = !string.IsNullOrWhiteSpace(configuredUsername) &&
            !string.IsNullOrWhiteSpace(configuredPassword);
        var isAdminLogin = hasAdminCredentials &&
            (FixedTimeEquals(request.Username, configuredUsername!) &
             FixedTimeEquals(request.Password, configuredPassword!));
        var isDemoLogin = configuration.GetValue<bool>("DemoMode") &&
            (FixedTimeEquals(request.Username, "demo") &
             FixedTimeEquals(request.Password, "demo1234"));

        if (!hasAdminCredentials && !isDemoLogin)
        {
            throw new InvalidOperationException("Admin credentials are not configured.");
        }

        if (!isAdminLogin && !isDemoLogin)
        {
            return Unauthorized(new { message = "Invalid username or password." });
        }

        var tokenUsername = isAdminLogin ? configuredUsername! : "demo";
        var role = isAdminLogin ? "Admin" : "Demo";

        var jwtKey = configuration["Jwt:Key"];
        if (string.IsNullOrWhiteSpace(jwtKey))
        {
            throw new InvalidOperationException("JWT signing key is not configured.");
        }

        var expiresAt = DateTime.UtcNow.AddHours(8);
        var signingKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey));
        var credentials = new SigningCredentials(signingKey, SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(
            claims:
            [
                new Claim(ClaimTypes.Name, tokenUsername),
                new Claim(ClaimTypes.Role, role)
            ],
            expires: expiresAt,
            signingCredentials: credentials);

        return Ok(new AuthTokenResponseDto
        {
            Token = new JwtSecurityTokenHandler().WriteToken(token),
            ExpiresAt = expiresAt
        });
    }

    private static bool FixedTimeEquals(string? submittedValue, string configuredValue)
    {
        var submittedHash = SHA256.HashData(Encoding.UTF8.GetBytes(submittedValue ?? string.Empty));
        var configuredHash = SHA256.HashData(Encoding.UTF8.GetBytes(configuredValue));
        return CryptographicOperations.FixedTimeEquals(submittedHash, configuredHash);
    }
}

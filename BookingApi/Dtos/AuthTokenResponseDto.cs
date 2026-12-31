namespace BookingApi.Dtos;

public class AuthTokenResponseDto
{
    public string Token { get; set; } = string.Empty;

    public DateTime ExpiresAt { get; set; }
}

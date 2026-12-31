namespace BookingApi.Dtos;

public class BarberResponseDto
{
    public int Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public string? Title { get; set; }

    public bool IsActive { get; set; }
}

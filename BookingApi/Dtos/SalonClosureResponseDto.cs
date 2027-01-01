namespace BookingApi.Dtos;

public class SalonClosureResponseDto
{
    public int Id { get; set; }

    public DateOnly Date { get; set; }

    public string? Reason { get; set; }
}

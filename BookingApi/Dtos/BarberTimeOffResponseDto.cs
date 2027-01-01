namespace BookingApi.Dtos;

public class BarberTimeOffResponseDto
{
    public int Id { get; set; }

    public int BarberId { get; set; }

    public DateOnly Date { get; set; }

    public TimeOnly? StartTime { get; set; }

    public TimeOnly? EndTime { get; set; }

    public string? Reason { get; set; }

    public DateTime CreatedAt { get; set; }
}

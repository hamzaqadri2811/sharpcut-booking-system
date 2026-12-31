namespace BookingApi.Dtos;

public class BookingResponseDto
{
    public int Id { get; set; }

    public int ServiceId { get; set; }

    public string ServiceName { get; set; } = string.Empty;

    public int BarberId { get; set; }

    public string BarberName { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public DateTimeOffset StartTime { get; set; }

    public DateTimeOffset EndTime { get; set; }

    public string Status { get; set; } = string.Empty;

    public string? Notes { get; set; }

    public string ReferenceCode { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; }
}

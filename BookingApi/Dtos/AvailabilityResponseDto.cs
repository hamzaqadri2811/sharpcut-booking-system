namespace BookingApi.Dtos;

public class AvailabilityResponseDto
{
    public int? BarberId { get; set; }

    public DateTimeOffset? StartTime { get; set; }

    public DateTimeOffset? EndTime { get; set; }

    public DateTimeOffset? Start { get; set; }

    public DateTimeOffset? End { get; set; }

    public string Type { get; set; } = "booking";

    public bool Closed { get; set; }

    public string? ClosedMessage { get; set; }
}

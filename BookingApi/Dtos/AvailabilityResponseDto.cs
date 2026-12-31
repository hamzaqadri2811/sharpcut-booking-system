namespace BookingApi.Dtos;

public class AvailabilityResponseDto
{
    public int BarberId { get; set; }

    public DateTimeOffset StartTime { get; set; }

    public DateTimeOffset EndTime { get; set; }
}

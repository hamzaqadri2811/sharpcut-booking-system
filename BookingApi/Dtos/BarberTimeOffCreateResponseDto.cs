namespace BookingApi.Dtos;

public class BarberTimeOffCreateResponseDto
{
    public BarberTimeOffResponseDto TimeOff { get; set; } = new();

    public List<string> Warnings { get; set; } = [];

    public List<string> AffectedBookingReferenceCodes { get; set; } = [];
}

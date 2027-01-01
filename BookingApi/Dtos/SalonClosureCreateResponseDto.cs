namespace BookingApi.Dtos;

public class SalonClosureCreateResponseDto
{
    public SalonClosureResponseDto Closure { get; set; } = new();

    public List<string> Warnings { get; set; } = [];

    public List<string> AffectedBookingReferenceCodes { get; set; } = [];
}

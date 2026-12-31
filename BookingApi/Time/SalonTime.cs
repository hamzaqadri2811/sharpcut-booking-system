namespace BookingApi.Time;

public static class SalonTime
{
    private static readonly TimeZoneInfo TimeZone = FindTimeZone();

    public static DateTime Now =>
        TimeZoneInfo.ConvertTime(DateTimeOffset.UtcNow, TimeZone).DateTime;

    public static DateTimeOffset WithOffset(DateTime salonLocalTime)
    {
        var localTime = DateTime.SpecifyKind(salonLocalTime, DateTimeKind.Unspecified);
        return new DateTimeOffset(localTime, TimeZone.GetUtcOffset(localTime));
    }

    private static TimeZoneInfo FindTimeZone()
    {
        try
        {
            return TimeZoneInfo.FindSystemTimeZoneById("Asia/Karachi");
        }
        catch (TimeZoneNotFoundException)
        {
            return TimeZoneInfo.FindSystemTimeZoneById("Pakistan Standard Time");
        }
    }
}

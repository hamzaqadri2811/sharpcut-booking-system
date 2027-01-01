using Microsoft.Extensions.Configuration;

namespace BookingApi.Time;

public sealed class SalonSchedule
{
    private readonly HashSet<DayOfWeek> _closedDays = [];

    public SalonSchedule(IConfiguration configuration)
    {
        foreach (var entry in configuration.GetSection("ClosedDaysOfWeek").GetChildren())
        {
            var configuredName = entry.Value;
            var dayName = Enum.GetNames<DayOfWeek>().FirstOrDefault(name =>
                string.Equals(name, configuredName, StringComparison.OrdinalIgnoreCase));
            if (dayName is null)
            {
                throw new InvalidOperationException(
                    "ClosedDaysOfWeek must contain day names from Sunday through Saturday.");
            }

            _closedDays.Add(Enum.Parse<DayOfWeek>(dayName));
        }
    }

    public bool IsClosed(DateOnly date) => _closedDays.Contains(date.DayOfWeek);

    public string GetClosedMessage(DateOnly date) => $"Salon is closed on {date.DayOfWeek}s";
}

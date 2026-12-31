using BookingApi.Models;
using BookingApi.Time;
using Microsoft.EntityFrameworkCore;

namespace BookingApi.Data;

public static class DemoBookingSeeder
{
    private static readonly BookingPlan[] Plans =
    [
        new(-4, 12, 0, 0, 0, "Completed"),
        new(-3, 15, 0, 1, 2, "Completed"),
        new(-2, 16, 0, 2, 3, "Completed"),
        new(-1, 19, 0, 0, 4, "Completed"),
        new(0, 11, 0, 0, 1, "Confirmed"),
        new(0, 12, 0, 1, 0, "Confirmed"),
        new(0, 15, 0, 2, 2, "Confirmed"),
        new(0, 17, 30, 0, 5, "Confirmed"),
        new(0, 18, 0, 1, 3, "Confirmed"),
        new(1, 11, 0, 2, 4, "Confirmed"),
        new(1, 12, 30, 0, 0, "Confirmed"),
        new(1, 15, 0, 1, 2, "Confirmed"),
        new(1, 17, 0, 2, 5, "Confirmed"),
        new(1, 19, 30, 0, 0, "Cancelled"),
        new(2, 11, 30, 1, 0, "Confirmed"),
        new(2, 15, 30, 2, 1, "Confirmed"),
        new(2, 16, 0, 0, 3, "Confirmed"),
        new(2, 19, 0, 1, 4, "Confirmed"),
        new(2, 20, 30, 2, 1, "Cancelled"),
        new(3, 12, 0, 0, 2, "Confirmed"),
        new(3, 15, 30, 1, 1, "Confirmed"),
        new(3, 18, 0, 2, 0, "Confirmed")
    ];

    private static readonly string[] CustomerNames =
    [
        "Ahsan Malik",
        "Bilal Ahmed",
        "Hamza Khan",
        "Omar Siddiqui",
        "Rizwan Ali",
        "Saad Hussain",
        "Fahad Qureshi",
        "Usman Raza",
        "Daniyal Sheikh",
        "Zain Abbasi",
        "Imran Shah",
        "Tariq Iqbal",
        "Waleed Khan",
        "Muneeb Ahmad",
        "Arsalan Javed",
        "Sameer Farooq",
        "Kashif Mehmood",
        "Noman Aslam",
        "Shahzaib Akhtar",
        "Rayan Mirza",
        "Adnan Yousuf",
        "Hassan Tariq"
    ];

    public static async Task SeedIfEmptyAsync(
        AppDbContext dbContext,
        CancellationToken cancellationToken = default)
    {
        if (await dbContext.Bookings.AnyAsync(cancellationToken))
        {
            return;
        }

        var services = await dbContext.Services
            .AsNoTracking()
            .OrderBy(service => service.Id)
            .ToListAsync(cancellationToken);
        var barbers = await dbContext.Barbers
            .AsNoTracking()
            .Where(barber => barber.IsActive)
            .OrderBy(barber => barber.Id)
            .ToListAsync(cancellationToken);

        if (services.Count < 6 || barbers.Count < 3)
        {
            throw new InvalidOperationException(
                "Demo bookings require at least six services and three active barbers.");
        }

        var salonDate = SalonTime.Now.Date;
        var bookings = new List<Booking>(Plans.Length);
        for (var index = 0; index < Plans.Length; index++)
        {
            var plan = Plans[index];
            var service = services[plan.ServiceIndex];
            var barber = barbers[plan.BarberIndex];
            var startTime = DateTime.SpecifyKind(
                salonDate.AddDays(plan.DayOffset)
                    .AddHours(plan.Hour)
                    .AddMinutes(plan.Minute),
                DateTimeKind.Unspecified);
            var endTime = startTime.AddMinutes(service.DurationMinutes);

            ValidateSchedule(startTime, endTime, barber.Id, bookings);

            bookings.Add(new Booking
            {
                ServiceId = service.Id,
                BarberId = barber.Id,
                ReferenceCode = $"SC-DE{index + 1:D4}",
                CustomerName = CustomerNames[index],
                CustomerPhone = $"0300-000{index + 1:D4}",
                StartTime = SalonTime.ToUtc(startTime),
                EndTime = SalonTime.ToUtc(endTime),
                Status = plan.Status,
                Notes = "Portfolio demo booking",
                CreatedAt = DateTime.UtcNow.AddDays(Math.Min(0, plan.DayOffset))
            });
        }

        dbContext.Bookings.AddRange(bookings);
        await dbContext.SaveChangesAsync(cancellationToken);
    }

    private static void ValidateSchedule(
        DateTime startTime,
        DateTime endTime,
        int barberId,
        IEnumerable<Booking> bookings)
    {
        if (startTime.TimeOfDay < TimeSpan.FromHours(11) ||
            endTime.TimeOfDay > TimeSpan.FromHours(22))
        {
            throw new InvalidOperationException("A demo booking falls outside salon hours.");
        }

        if (startTime.DayOfWeek == DayOfWeek.Friday &&
            startTime < startTime.Date.AddHours(15) &&
            endTime > startTime.Date.AddHours(13))
        {
            throw new InvalidOperationException("A demo booking overlaps the Friday break.");
        }

        foreach (var existingBooking in bookings)
        {
            if (existingBooking.BarberId != barberId ||
                existingBooking.StartTime.Date != startTime.Date)
            {
                continue;
            }

            if (existingBooking.StartTime < endTime &&
                existingBooking.EndTime > startTime)
            {
                throw new InvalidOperationException("Demo bookings overlap for the same barber.");
            }
        }
    }

    private sealed record BookingPlan(
        int DayOffset,
        int Hour,
        int Minute,
        int BarberIndex,
        int ServiceIndex,
        string Status);
}
using System.Globalization;
using BookingApi.Data;
using BookingApi.Dtos;
using BookingApi.Time;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BookingApi.Controllers;

[ApiController]
[Route("api/availability")]
public class AvailabilityController(
    AppDbContext dbContext,
    SalonSchedule salonSchedule) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IEnumerable<AvailabilityResponseDto>>> GetByDate(
        [FromQuery] string? date)
    {
        if (string.IsNullOrWhiteSpace(date) ||
            !DateOnly.TryParseExact(
                date,
                "yyyy-MM-dd",
                CultureInfo.InvariantCulture,
                DateTimeStyles.None,
                out var filterDate))
        {
            return BadRequest(new { message = "date is required and must use the yyyy-MM-dd format." });
        }

        if (salonSchedule.IsClosed(filterDate))
        {
            return Ok(new[]
            {
                new AvailabilityResponseDto
                {
                    Closed = true,
                    ClosedMessage = salonSchedule.GetClosedMessage(filterDate)
                }
            });
        }

        if (await dbContext.SalonClosures
                .AsNoTracking()
                .AnyAsync(closure => closure.Date == filterDate))
        {
            return Ok(new[]
            {
                new AvailabilityResponseDto
                {
                    Closed = true,
                    ClosedMessage = "Salon is closed on this day"
                }
            });
        }

        var startOfDay = filterDate.ToDateTime(TimeOnly.MinValue);
        var startOfNextDay = startOfDay.AddDays(1);
        var records = await dbContext.Bookings
            .AsNoTracking()
            .Where(booking =>
                booking.Status == "Confirmed" &&
                booking.StartTime >= startOfDay &&
                booking.StartTime < startOfNextDay)
            .OrderBy(booking => booking.StartTime)
            .Select(booking => new
            {
                BarberId = booking.BarberId,
                StartTime = booking.StartTime,
                EndTime = booking.EndTime
            })
            .ToListAsync();

        var availability = records.Select(booking =>
        {
            var start = SalonTime.WithOffset(booking.StartTime);
            var end = SalonTime.WithOffset(booking.EndTime);
            return new AvailabilityResponseDto
            {
                BarberId = booking.BarberId,
                StartTime = start,
                EndTime = end,
                Start = start,
                End = end,
                Type = "booking"
            };
        }).ToList();

        var timeOffEntries = await dbContext.BarberTimeOff
            .AsNoTracking()
            .Where(timeOff => timeOff.Date == filterDate)
            .OrderBy(timeOff => timeOff.StartTime)
            .ToListAsync();

        availability.AddRange(timeOffEntries.Select(timeOff =>
        {
            var startTime = timeOff.StartTime ?? new TimeOnly(11, 0);
            var endTime = timeOff.EndTime ?? new TimeOnly(22, 0);
            var start = SalonTime.WithOffset(timeOff.Date.ToDateTime(startTime));
            var end = SalonTime.WithOffset(timeOff.Date.ToDateTime(endTime));

            return new AvailabilityResponseDto
            {
                BarberId = timeOff.BarberId,
                StartTime = start,
                EndTime = end,
                Start = start,
                End = end,
                Type = "timeoff"
            };
        }));

        return Ok(availability);
    }
}

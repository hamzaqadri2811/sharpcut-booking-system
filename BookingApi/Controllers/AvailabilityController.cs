using System.Globalization;
using BookingApi.Data;
using BookingApi.Dtos;
using BookingApi.Time;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BookingApi.Controllers;

[ApiController]
[Route("api/availability")]
public class AvailabilityController(AppDbContext dbContext) : ControllerBase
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

        var availability = records.Select(booking => new AvailabilityResponseDto
        {
            BarberId = booking.BarberId,
            StartTime = SalonTime.WithOffset(booking.StartTime),
            EndTime = SalonTime.WithOffset(booking.EndTime)
        }).ToList();

        return Ok(availability);
    }
}

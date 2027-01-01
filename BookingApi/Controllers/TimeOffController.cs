using System.Globalization;
using BookingApi.Data;
using BookingApi.Dtos;
using BookingApi.Models;
using BookingApi.Time;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BookingApi.Controllers;

[ApiController]
[Route("api/timeoff")]
public class TimeOffController(AppDbContext dbContext) : ControllerBase
{
    [HttpGet]
    [Authorize(Roles = "Admin,Demo")]
    public async Task<ActionResult<IEnumerable<BarberTimeOffResponseDto>>> GetByDateRange(
        [FromQuery] string? from,
        [FromQuery] string? to)
    {
        if (!TryParseDate(from, out var fromDate) || !TryParseDate(to, out var toDate))
        {
            return BadRequest(new
            {
                message = "from and to are required and must use the yyyy-MM-dd format."
            });
        }

        if (fromDate > toDate)
        {
            return BadRequest(new { message = "from must be on or before to." });
        }

        var entries = await dbContext.BarberTimeOff
            .AsNoTracking()
            .Where(timeOff => timeOff.Date >= fromDate && timeOff.Date <= toDate)
            .OrderBy(timeOff => timeOff.Date)
            .ThenBy(timeOff => timeOff.BarberId)
            .ThenBy(timeOff => timeOff.StartTime)
            .ToListAsync();

        return Ok(entries.Select(ToResponseDto));
    }

    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<BarberTimeOffCreateResponseDto>> Create(
        BarberTimeOffCreateDto dto)
    {
        if (!TryParseDate(dto.Date, out var date))
        {
            return BadRequest(new { message = "Date must use the yyyy-MM-dd format." });
        }

        if (dto.StartTime.HasValue != dto.EndTime.HasValue)
        {
            return BadRequest(new
            {
                message = "StartTime and EndTime must both be provided, or both be null for a full day off."
            });
        }

        if (dto.StartTime is { } startTime && dto.EndTime is { } endTime)
        {
            if (endTime <= startTime)
            {
                return BadRequest(new { message = "EndTime must be after StartTime." });
            }

            if (startTime < new TimeOnly(11, 0) || endTime > new TimeOnly(22, 0))
            {
                return BadRequest(new
                {
                    message = "Time off must be within salon hours (11:00-22:00)."
                });
            }
        }

        var barber = await dbContext.Barbers
            .AsNoTracking()
            .FirstOrDefaultAsync(barber => barber.Id == dto.BarberId);
        if (barber is null)
        {
            return NotFound(new { message = $"Barber with id {dto.BarberId} was not found." });
        }

        await using var transaction = await dbContext.Database.BeginTransactionAsync();
        if (!await BarberLock.AcquireAsync(dbContext, barber.Id))
        {
            await transaction.RollbackAsync();
            return StatusCode(
                StatusCodes.Status503ServiceUnavailable,
                new { message = "Time off could not be secured. Please retry the request." });
        }

        var sameDayEntries = await dbContext.BarberTimeOff
            .Where(timeOff => timeOff.BarberId == barber.Id && timeOff.Date == date)
            .ToListAsync();
        if (sameDayEntries.Any(entry => Overlaps(
                entry.StartTime,
                entry.EndTime,
                dto.StartTime,
                dto.EndTime)))
        {
            return Conflict(new
            {
                message = "This time off overlaps an existing time-off entry for this barber."
            });
        }

        var dayStart = date.ToDateTime(TimeOnly.MinValue);
        var dayEnd = dayStart.AddDays(1);
        var timeOffStart = dto.StartTime.HasValue
            ? date.ToDateTime(dto.StartTime.Value)
            : dayStart;
        var timeOffEnd = dto.EndTime.HasValue
            ? date.ToDateTime(dto.EndTime.Value)
            : dayEnd;
        var affectedBookings = await dbContext.Bookings
            .AsNoTracking()
            .Where(booking =>
                booking.BarberId == barber.Id &&
                booking.Status == "Confirmed" &&
                booking.StartTime < timeOffEnd &&
                booking.EndTime > timeOffStart)
            .OrderBy(booking => booking.StartTime)
            .Select(booking => booking.ReferenceCode)
            .ToListAsync();

        var timeOff = new BarberTimeOff
        {
            BarberId = barber.Id,
            Date = date,
            StartTime = dto.StartTime,
            EndTime = dto.EndTime,
            Reason = string.IsNullOrWhiteSpace(dto.Reason) ? null : dto.Reason.Trim(),
            CreatedAt = SalonTime.Now
        };

        dbContext.BarberTimeOff.Add(timeOff);
        await dbContext.SaveChangesAsync();
        await transaction.CommitAsync();

        var response = new BarberTimeOffCreateResponseDto
        {
            TimeOff = ToResponseDto(timeOff),
            AffectedBookingReferenceCodes = affectedBookings
        };
        if (affectedBookings.Count > 0)
        {
            response.Warnings.Add(
                $"Time off overlaps {affectedBookings.Count} confirmed booking(s): {string.Join(", ", affectedBookings)}.");
        }

        return StatusCode(StatusCodes.Status201Created, response);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Delete(int id)
    {
        var timeOff = await dbContext.BarberTimeOff
            .FirstOrDefaultAsync(entry => entry.Id == id);
        if (timeOff is null)
        {
            return NotFound();
        }

        dbContext.BarberTimeOff.Remove(timeOff);
        await dbContext.SaveChangesAsync();
        return NoContent();
    }

    private static bool TryParseDate(string? value, out DateOnly date) =>
        DateOnly.TryParseExact(
            value,
            "yyyy-MM-dd",
            CultureInfo.InvariantCulture,
            DateTimeStyles.None,
            out date);

    private static bool Overlaps(
        TimeOnly? existingStart,
        TimeOnly? existingEnd,
        TimeOnly? requestedStart,
        TimeOnly? requestedEnd)
    {
        if (!existingStart.HasValue ||
            !existingEnd.HasValue ||
            !requestedStart.HasValue ||
            !requestedEnd.HasValue)
        {
            return true;
        }

        return existingStart.Value < requestedEnd.Value &&
            existingEnd.Value > requestedStart.Value;
    }

    private static BarberTimeOffResponseDto ToResponseDto(BarberTimeOff timeOff) => new()
    {
        Id = timeOff.Id,
        BarberId = timeOff.BarberId,
        Date = timeOff.Date,
        StartTime = timeOff.StartTime,
        EndTime = timeOff.EndTime,
        Reason = timeOff.Reason,
        CreatedAt = timeOff.CreatedAt
    };
}

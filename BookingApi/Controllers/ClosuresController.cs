using System.Globalization;
using BookingApi.Data;
using BookingApi.Dtos;
using BookingApi.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BookingApi.Controllers;

[ApiController]
[Route("api/closures")]
public class ClosuresController(AppDbContext dbContext) : ControllerBase
{
    [HttpGet]
    [Authorize(Roles = "Admin,Demo")]
    public async Task<ActionResult<IEnumerable<SalonClosureResponseDto>>> GetAll()
    {
        var closures = await dbContext.SalonClosures
            .AsNoTracking()
            .OrderBy(closure => closure.Date)
            .ToListAsync();

        var includeReason = User.IsInRole("Admin");
        return Ok(closures.Select(closure => ToResponseDto(closure, includeReason)));
    }

    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<SalonClosureCreateResponseDto>> Create(
        SalonClosureCreateDto dto)
    {
        if (!DateOnly.TryParseExact(
                dto.Date,
                "yyyy-MM-dd",
                CultureInfo.InvariantCulture,
                DateTimeStyles.None,
                out var date))
        {
            return BadRequest(new { message = "Date must use the yyyy-MM-dd format." });
        }

        await using var transaction = await dbContext.Database.BeginTransactionAsync();
        if (!await SalonDateLock.AcquireAsync(dbContext, date))
        {
            await transaction.RollbackAsync();
            return StatusCode(
                StatusCodes.Status503ServiceUnavailable,
                new { message = "Salon closure could not be secured. Please retry the request." });
        }

        if (await dbContext.SalonClosures.AnyAsync(closure => closure.Date == date))
        {
            return Conflict(new { message = "A salon closure already exists for this date." });
        }

        var dayStart = date.ToDateTime(TimeOnly.MinValue);
        var dayEnd = dayStart.AddDays(1);
        var affectedBookings = await dbContext.Bookings
            .AsNoTracking()
            .Where(booking =>
                booking.Status == "Confirmed" &&
                booking.StartTime >= dayStart &&
                booking.StartTime < dayEnd)
            .OrderBy(booking => booking.StartTime)
            .Select(booking => booking.ReferenceCode)
            .ToListAsync();

        var closure = new SalonClosure
        {
            Date = date,
            Reason = string.IsNullOrWhiteSpace(dto.Reason) ? null : dto.Reason.Trim()
        };
        dbContext.SalonClosures.Add(closure);
        await dbContext.SaveChangesAsync();
        await transaction.CommitAsync();

        var response = new SalonClosureCreateResponseDto
        {
            Closure = ToResponseDto(closure, includeReason: true),
            AffectedBookingReferenceCodes = affectedBookings
        };
        if (affectedBookings.Count > 0)
        {
            response.Warnings.Add(
                $"Closure overlaps {affectedBookings.Count} confirmed booking(s): {string.Join(", ", affectedBookings)}.");
        }

        return StatusCode(StatusCodes.Status201Created, response);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Delete(int id)
    {
        var existingClosure = await dbContext.SalonClosures
            .AsNoTracking()
            .FirstOrDefaultAsync(closure => closure.Id == id);
        if (existingClosure is null)
        {
            return NotFound();
        }

        await using var transaction = await dbContext.Database.BeginTransactionAsync();
        if (!await SalonDateLock.AcquireAsync(dbContext, existingClosure.Date))
        {
            await transaction.RollbackAsync();
            return StatusCode(
                StatusCodes.Status503ServiceUnavailable,
                new { message = "Salon closure could not be secured. Please retry the request." });
        }

        var closure = await dbContext.SalonClosures
            .FirstOrDefaultAsync(entry => entry.Id == id);
        if (closure is null)
        {
            return NotFound();
        }

        dbContext.SalonClosures.Remove(closure);
        await dbContext.SaveChangesAsync();
        await transaction.CommitAsync();
        return NoContent();
    }

    private static SalonClosureResponseDto ToResponseDto(
        SalonClosure closure,
        bool includeReason) => new()
    {
        Id = closure.Id,
        Date = closure.Date,
        Reason = includeReason ? closure.Reason : null
    };
}

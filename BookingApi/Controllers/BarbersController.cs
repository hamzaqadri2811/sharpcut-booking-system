using BookingApi.Data;
using BookingApi.Dtos;
using BookingApi.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BookingApi.Controllers;

[ApiController]
[Route("api/barbers")]
public class BarbersController(AppDbContext dbContext) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IEnumerable<BarberResponseDto>>> GetAll()
    {
        var barbers = await dbContext.Barbers
            .AsNoTracking()
            .Where(barber => barber.IsActive)
            .OrderBy(barber => barber.Id)
            .ToListAsync();

        return Ok(barbers.Select(ToResponseDto));
    }

    [HttpGet("all")]
    [Authorize(Roles = "Admin,Demo")]
    public async Task<ActionResult<IEnumerable<BarberResponseDto>>> GetAllForAdmin()
    {
        var barbers = await dbContext.Barbers
            .AsNoTracking()
            .OrderBy(barber => barber.Id)
            .ToListAsync();

        return Ok(barbers.Select(ToResponseDto));
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<BarberResponseDto>> GetById(int id)
    {
        var barber = await dbContext.Barbers
            .AsNoTracking()
            .Where(barber => barber.Id == id)
            .FirstOrDefaultAsync();

        if (barber is null)
        {
            return NotFound();
        }

        return Ok(ToResponseDto(barber));
    }

    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<BarberResponseDto>> Create(BarberCreateDto dto)
    {
        var name = dto.Name.Trim();
        if (name.Length == 0)
        {
            return BadRequest(new { message = "Name is required." });
        }

        var barber = new Barber
        {
            Name = name,
            Title = string.IsNullOrWhiteSpace(dto.Title) ? null : dto.Title.Trim(),
            IsActive = dto.IsActive
        };

        dbContext.Barbers.Add(barber);
        await dbContext.SaveChangesAsync();

        return CreatedAtAction(nameof(GetById), new { id = barber.Id }, ToResponseDto(barber));
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<BarberResponseDto>> Update(int id, BarberUpdateDto dto)
    {
        var barber = await dbContext.Barbers.FirstOrDefaultAsync(barber => barber.Id == id);
        if (barber is null)
        {
            return NotFound();
        }

        var name = dto.Name.Trim();
        if (name.Length == 0)
        {
            return BadRequest(new { message = "Name is required." });
        }

        barber.Name = name;
        barber.Title = string.IsNullOrWhiteSpace(dto.Title) ? null : dto.Title.Trim();
        barber.IsActive = dto.IsActive;

        await dbContext.SaveChangesAsync();
        return Ok(ToResponseDto(barber));
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Delete(int id)
    {
        var barber = await dbContext.Barbers.FirstOrDefaultAsync(barber => barber.Id == id);
        if (barber is null)
        {
            return NotFound();
        }

        var hasBookings = await dbContext.Bookings.AnyAsync(booking => booking.BarberId == id);
        var hasTimeOff = await dbContext.BarberTimeOff.AnyAsync(timeOff => timeOff.BarberId == id);
        if (hasBookings || hasTimeOff)
        {
            barber.IsActive = false;
            await dbContext.SaveChangesAsync();

            return Conflict(new
            {
                message = hasBookings
                    ? "This barber has bookings and was deactivated instead of deleted."
                    : "This barber has time-off records and was deactivated instead of deleted."
            });
        }

        dbContext.Barbers.Remove(barber);
        await dbContext.SaveChangesAsync();
        return NoContent();
    }

    private static BarberResponseDto ToResponseDto(Barber barber) => new()
    {
        Id = barber.Id,
        Name = barber.Name,
        Title = barber.Title,
        IsActive = barber.IsActive
    };
}

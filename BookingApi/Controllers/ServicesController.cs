using BookingApi.Data;
using BookingApi.Dtos;
using BookingApi.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BookingApi.Controllers;

[ApiController]
[Route("api/services")]
public class ServicesController(AppDbContext dbContext) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IEnumerable<ServiceResponseDto>>> GetAll()
    {
        var services = await dbContext.Services
            .AsNoTracking()
            .Where(service => service.IsActive)
            .OrderBy(service => service.Name)
            .ToListAsync();

        return Ok(services.Select(ToResponseDto));
    }

    [HttpGet("all")]
    [Authorize(Roles = "Admin,Demo")]
    public async Task<ActionResult<IEnumerable<ServiceResponseDto>>> GetAllForAdmin()
    {
        var services = await dbContext.Services
            .AsNoTracking()
            .OrderBy(service => service.Name)
            .ToListAsync();

        return Ok(services.Select(ToResponseDto));
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<ServiceResponseDto>> GetById(int id)
    {
        var service = await dbContext.Services
            .AsNoTracking()
            .FirstOrDefaultAsync(service => service.Id == id);

        if (service is null)
        {
            return NotFound();
        }

        return Ok(ToResponseDto(service));
    }

    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<ServiceResponseDto>> Create(ServiceCreateDto dto)
    {
        var service = new Service
        {
            Name = dto.Name,
            DurationMinutes = dto.DurationMinutes,
            Price = dto.Price,
            IsActive = dto.IsActive
        };

        dbContext.Services.Add(service);
        await dbContext.SaveChangesAsync();

        var response = ToResponseDto(service);
        return CreatedAtAction(nameof(GetById), new { id = service.Id }, response);
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<ServiceResponseDto>> Update(int id, ServiceUpdateDto dto)
    {
        var service = await dbContext.Services
            .FirstOrDefaultAsync(service => service.Id == id);

        if (service is null)
        {
            return NotFound();
        }

        service.Name = dto.Name;
        service.DurationMinutes = dto.DurationMinutes;
        service.Price = dto.Price;
        service.IsActive = dto.IsActive;

        await dbContext.SaveChangesAsync();
        return Ok(ToResponseDto(service));
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Delete(int id)
    {
        var service = await dbContext.Services
            .FirstOrDefaultAsync(service => service.Id == id);

        if (service is null)
        {
            return NotFound();
        }

        var hasBookings = await dbContext.Bookings
            .AnyAsync(booking => booking.ServiceId == id);

        if (hasBookings)
        {
            return Conflict(new { message = "Cannot delete this service because it has existing bookings." });
        }

        dbContext.Services.Remove(service);
        await dbContext.SaveChangesAsync();

        return NoContent();
    }

    private static ServiceResponseDto ToResponseDto(Service service) => new()
    {
        Id = service.Id,
        Name = service.Name,
        DurationMinutes = service.DurationMinutes,
        Price = service.Price,
        IsActive = service.IsActive
    };
}

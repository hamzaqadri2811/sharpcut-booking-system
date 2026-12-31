using BookingApi.Data;
using BookingApi.Dtos;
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
            .Select(barber => new BarberResponseDto
            {
                Id = barber.Id,
                Name = barber.Name,
                Title = barber.Title,
                IsActive = barber.IsActive
            })
            .ToListAsync();

        return Ok(barbers);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<BarberResponseDto>> GetById(int id)
    {
        var barber = await dbContext.Barbers
            .AsNoTracking()
            .Where(barber => barber.Id == id)
            .Select(barber => new BarberResponseDto
            {
                Id = barber.Id,
                Name = barber.Name,
                Title = barber.Title,
                IsActive = barber.IsActive
            })
            .FirstOrDefaultAsync();

        if (barber is null)
        {
            return NotFound();
        }

        return Ok(barber);
    }
}

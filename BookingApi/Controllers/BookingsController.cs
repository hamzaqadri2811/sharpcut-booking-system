using System.Globalization;
using System.Security.Cryptography;
using BookingApi.Data;
using BookingApi.Dtos;
using BookingApi.Models;
using BookingApi.Time;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace BookingApi.Controllers;

[ApiController]
[Route("api/bookings")]
public class BookingsController(
    AppDbContext dbContext,
    SalonSchedule salonSchedule) : ControllerBase
{
    private const string BookingLookupNotFoundMessage =
        "Booking not found. Check your reference code and phone number.";
    private const string BookingLookupRateLimitPolicy = "booking-lookup";
    private const string BookingCreateRateLimitPolicy = "booking-create";

    [HttpGet]
    [Authorize]
    public async Task<ActionResult<IEnumerable<BookingResponseDto>>> GetAll(
        [FromQuery] int? serviceId,
        [FromQuery] string? date,
        [FromQuery] int? barberId)
    {
        var bookings = dbContext.Bookings.AsNoTracking();

        if (serviceId.HasValue)
        {
            bookings = bookings.Where(booking => booking.ServiceId == serviceId.Value);
        }

        if (barberId.HasValue)
        {
            bookings = bookings.Where(booking => booking.BarberId == barberId.Value);
        }

        if (!string.IsNullOrWhiteSpace(date))
        {
            if (!DateOnly.TryParseExact(
                    date,
                    "yyyy-MM-dd",
                    CultureInfo.InvariantCulture,
                    DateTimeStyles.None,
                    out var filterDate))
            {
                return BadRequest(new { message = "date must use the yyyy-MM-dd format." });
            }

            var startOfDay = filterDate.ToDateTime(TimeOnly.MinValue);
            var startOfNextDay = startOfDay.AddDays(1);
            bookings = bookings.Where(booking =>
                booking.StartTime >= startOfDay &&
                booking.StartTime < startOfNextDay);
        }

        var results = await bookings
            .Include(booking => booking.Service)
            .Include(booking => booking.Barber)
            .OrderBy(booking => booking.StartTime)
            .ToListAsync();

        return Ok(results.Select(ToResponseDto).ToList());
    }

    [HttpGet("{id:int}")]
    [Authorize]
    public async Task<ActionResult<BookingResponseDto>> GetById(int id)
    {
        var booking = await dbContext.Bookings
            .AsNoTracking()
            .Include(booking => booking.Service)
            .Include(booking => booking.Barber)
            .FirstOrDefaultAsync(booking => booking.Id == id);

        if (booking is null)
        {
            return NotFound();
        }

        return Ok(ToResponseDto(booking));
    }

    [HttpPost]
    [AllowAnonymous]
    [EnableRateLimiting(BookingCreateRateLimitPolicy)]
    public async Task<ActionResult<BookingResponseDto>> Create(BookingCreateDto dto)
    {
        var service = await dbContext.Services
            .AsNoTracking()
            .FirstOrDefaultAsync(service => service.Id == dto.ServiceId && service.IsActive);

        if (service is null)
        {
            return NotFound(new { message = $"Service with id {dto.ServiceId} was not found." });
        }

        var barber = await dbContext.Barbers
            .AsNoTracking()
            .FirstOrDefaultAsync(barber => barber.Id == dto.BarberId && barber.IsActive);

        if (barber is null)
        {
            return NotFound(new { message = $"Active barber with id {dto.BarberId} was not found." });
        }

        var customerName = dto.CustomerName.Trim();
        if (customerName.Length < 2)
        {
            return BadRequest(new { message = "CustomerName must contain at least 2 non-whitespace characters." });
        }

        var customerPhoneDigits = NormalizePhone(dto.CustomerPhone);
        if (!IsValidPakistanMobile(customerPhoneDigits))
        {
            return BadRequest(new { message = "CustomerPhone must be a valid Pakistan mobile number." });
        }

        var scheduleError = ValidateAppointmentTime(dto.StartTime, service.DurationMinutes);
        if (scheduleError is not null)
        {
            return BadRequest(new { message = scheduleError });
        }

        var bookingDate = DateOnly.FromDateTime(dto.StartTime);
        if (salonSchedule.IsClosed(bookingDate))
        {
            return Conflict(new { message = $"{salonSchedule.GetClosedMessage(bookingDate)}." });
        }

        var endTime = dto.StartTime.AddMinutes(service.DurationMinutes);
        await using var transaction = await dbContext.Database.BeginTransactionAsync();
        if (!await SalonDateLock.AcquireAsync(dbContext, bookingDate))
        {
            await transaction.RollbackAsync();
            return StatusCode(
                StatusCodes.Status503ServiceUnavailable,
                new { message = "Booking could not be secured. Please retry the request." });
        }

        if (!await BarberLock.AcquireAsync(dbContext, barber.Id))
        {
            await transaction.RollbackAsync();
            return StatusCode(
                StatusCodes.Status503ServiceUnavailable,
                new { message = "Booking could not be secured. Please retry the request." });
        }

        if (await dbContext.SalonClosures.AnyAsync(closure => closure.Date == bookingDate))
        {
            return Conflict(new
            {
                message = "Salon is closed on this day. Please choose another date."
            });
        }

        var hasOverlap = await dbContext.Bookings.AnyAsync(booking =>
            booking.BarberId == barber.Id &&
            booking.Status == "Confirmed" &&
            booking.StartTime < endTime &&
            booking.EndTime > dto.StartTime);

        if (hasOverlap)
        {
            return Conflict(new { message = "This barber already has a confirmed booking during that time." });
        }

        var slotStart = TimeOnly.FromDateTime(dto.StartTime);
        var slotEnd = TimeOnly.FromDateTime(endTime);
        var hasTimeOff = await dbContext.BarberTimeOff.AnyAsync(timeOff =>
            timeOff.BarberId == barber.Id &&
            timeOff.Date == bookingDate &&
            (timeOff.StartTime == null ||
             timeOff.EndTime == null ||
             (timeOff.StartTime < slotEnd && timeOff.EndTime > slotStart)));

        if (hasTimeOff)
        {
            return Conflict(new
            {
                message = "This barber is unavailable due to time off during that appointment."
            });
        }

        var booking = new Booking
        {
            ServiceId = service.Id,
            BarberId = barber.Id,
            ReferenceCode = await GenerateUniqueReferenceCodeAsync(),
            CustomerName = customerName,
            CustomerPhone = dto.CustomerPhone.Trim(),
            StartTime = dto.StartTime,
            EndTime = endTime,
            Status = "Confirmed",
            Notes = dto.Notes,
           CreatedAt = SalonTime.Now
        };

        dbContext.Bookings.Add(booking);
        await dbContext.SaveChangesAsync();

        var response = await dbContext.Bookings
            .AsNoTracking()
            .Include(savedBooking => savedBooking.Service)
            .Include(savedBooking => savedBooking.Barber)
            .Where(savedBooking => savedBooking.Id == booking.Id)
            .FirstAsync();

        await transaction.CommitAsync();
        return CreatedAtAction(nameof(GetById), new { id = booking.Id }, ToResponseDto(response));
    }

    [HttpPost("lookup")]
    [AllowAnonymous]
    [EnableRateLimiting(BookingLookupRateLimitPolicy)]
    public async Task<ActionResult<PublicBookingResponseDto>> Lookup(BookingLookupDto dto)
    {
        var booking = await FindBookingForLookupAsync(dto);
        if (booking is null)
        {
            return NotFound(new { message = BookingLookupNotFoundMessage });
        }

        return Ok(ToPublicResponseDto(booking));
    }

    [HttpPost("lookup/cancel")]
    [AllowAnonymous]
    [EnableRateLimiting(BookingLookupRateLimitPolicy)]
    public async Task<ActionResult<PublicBookingResponseDto>> CancelByLookup(BookingLookupDto dto)
    {
        var booking = await FindBookingForLookupAsync(dto);
        if (booking is null)
        {
            return NotFound(new { message = BookingLookupNotFoundMessage });
        }

        if (booking.Status == "Cancelled")
        {
            return Conflict(new { message = "This booking is already cancelled." });
        }

        var now = SalonTime.Now;
        var timeUntilStart = booking.StartTime - now;
        if (booking.StartTime <= now || timeUntilStart < TimeSpan.FromHours(2))
        {
            return BadRequest(new
            {
                message = "Bookings can only be cancelled at least 2 hours before the appointment. Please call the salon."
            });
        }

        booking.Status = "Cancelled";
        await dbContext.SaveChangesAsync();

        return Ok(ToPublicResponseDto(booking));
    }

    [HttpPatch("{id:int}/cancel")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<BookingResponseDto>> Cancel(int id)
    {
        var booking = await dbContext.Bookings
            .FirstOrDefaultAsync(booking => booking.Id == id);

        if (booking is null)
        {
            return NotFound();
        }

        if (booking.Status == "Cancelled")
        {
            return Conflict(new { message = "This booking is already cancelled." });
        }

        booking.Status = "Cancelled";
        await dbContext.SaveChangesAsync();

        var response = await dbContext.Bookings
            .AsNoTracking()
            .Include(savedBooking => savedBooking.Service)
            .Include(savedBooking => savedBooking.Barber)
            .Where(savedBooking => savedBooking.Id == booking.Id)
            .FirstAsync();

        return Ok(ToResponseDto(response));
    }

    private static BookingResponseDto ToResponseDto(Booking booking) => new()
    {
        Id = booking.Id,
        ServiceId = booking.ServiceId,
        ServiceName = booking.Service.Name,
        BarberId = booking.BarberId,
        BarberName = booking.Barber.Name,
        CustomerName = booking.CustomerName,
        CustomerPhone = booking.CustomerPhone,
        StartTime = SalonTime.WithOffset(booking.StartTime),
        EndTime = SalonTime.WithOffset(booking.EndTime),
        Status = booking.Status,
        Notes = booking.Notes,
        ReferenceCode = booking.ReferenceCode,
        CreatedAt = booking.CreatedAt
    };

    private static PublicBookingResponseDto ToPublicResponseDto(Booking booking) => new()
    {
        ReferenceCode = booking.ReferenceCode,
        ServiceName = booking.Service.Name,
        BarberName = booking.Barber.Name,
        CustomerName = booking.CustomerName,
        StartTime = SalonTime.WithOffset(booking.StartTime),
        EndTime = SalonTime.WithOffset(booking.EndTime),
        Status = booking.Status
    };

    private async Task<Booking?> FindBookingForLookupAsync(BookingLookupDto dto)
    {
        var referenceCode = dto.ReferenceCode?.Trim() ?? string.Empty;
        var submittedPhone = NormalizePhone(dto.Phone);
        if (referenceCode.Length == 0 ||
            referenceCode.Length > 20 ||
            (dto.Phone?.Length ?? 0) > 20 ||
            submittedPhone.Length == 0)
        {
            return null;
        }

        var candidates = await dbContext.Bookings
            .Include(booking => booking.Service)
            .Include(booking => booking.Barber)
            .Where(booking => booking.ReferenceCode.ToUpper() == referenceCode.ToUpper())
            .ToListAsync();

        return candidates.FirstOrDefault(booking =>
            PhonesMatch(booking.CustomerPhone, submittedPhone));
    }

    private static bool PhonesMatch(string storedPhone, string submittedPhone)
    {
        var normalizedStoredPhone = NormalizePhone(storedPhone);
        return normalizedStoredPhone.Length > 0 &&
            LastTenDigits(normalizedStoredPhone) == LastTenDigits(submittedPhone);
    }

    private static string NormalizePhone(string? phone) =>
        string.IsNullOrEmpty(phone)
            ? string.Empty
            : new(phone.Where(character => character >= '0' && character <= '9').ToArray());

    private static bool IsValidPakistanMobile(string digits) =>
        digits.Length == 12 && digits.StartsWith("923", StringComparison.Ordinal) ||
        digits.Length == 11 && digits.StartsWith("03", StringComparison.Ordinal);

    private static string? ValidateAppointmentTime(DateTime startTime, int durationMinutes)
    {
        if (startTime.Kind != DateTimeKind.Unspecified)
        {
            return "StartTime must be a salon-local date and time without a timezone offset.";
        }

        var now = SalonTime.Now;
        if (startTime <= now)
        {
            return "StartTime must be in the future.";
        }

        var today = DateOnly.FromDateTime(now);
        var bookingDate = DateOnly.FromDateTime(startTime);
        if (bookingDate > today.AddDays(6))
        {
            return "Bookings can only be made within the next 7 days.";
        }

        if (startTime.TimeOfDay.Ticks % TimeSpan.FromMinutes(30).Ticks != 0)
        {
            return "StartTime must align with a 30-minute booking slot.";
        }

        var endTime = startTime.AddMinutes(durationMinutes);
        var openingTime = startTime.Date.AddHours(11);
        var closingTime = startTime.Date.AddHours(22);
        if (startTime < openingTime || endTime > closingTime)
        {
            return "Appointments must fit within salon hours (11:00-22:00).";
        }

        if (startTime.DayOfWeek == DayOfWeek.Friday &&
            startTime < startTime.Date.AddHours(15) &&
            endTime > startTime.Date.AddHours(13))
        {
            return "Appointments cannot overlap the Friday 13:00-15:00 break.";
        }

        return null;
    }

    private static string LastTenDigits(string phone) =>
        phone.Length <= 10 ? phone : phone[^10..];

    private async Task<string> GenerateUniqueReferenceCodeAsync()
    {
        const string characters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

        while (true)
        {
            var suffix = new string(
                Enumerable.Range(0, 6)
                    .Select(_ => characters[RandomNumberGenerator.GetInt32(characters.Length)])
                    .ToArray());
            var referenceCode = $"SC-{suffix}";

            if (!await dbContext.Bookings.AnyAsync(booking => booking.ReferenceCode == referenceCode))
            {
                return referenceCode;
            }
        }
    }
}

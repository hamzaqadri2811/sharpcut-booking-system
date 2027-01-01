using System.ComponentModel.DataAnnotations;

namespace BookingApi.Models;

public class Barber
{
    public int Id { get; set; }

    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(100)]
    public string? Title { get; set; }

    public bool IsActive { get; set; } = true;

    public ICollection<Booking> Bookings { get; set; } = new List<Booking>();

    public ICollection<BarberTimeOff> TimeOffEntries { get; set; } = new List<BarberTimeOff>();
}

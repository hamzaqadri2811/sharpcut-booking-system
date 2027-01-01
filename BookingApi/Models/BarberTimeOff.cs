using System.ComponentModel.DataAnnotations;

namespace BookingApi.Models;

public class BarberTimeOff
{
    public int Id { get; set; }

    public int BarberId { get; set; }

    public DateOnly Date { get; set; }

    public TimeOnly? StartTime { get; set; }

    public TimeOnly? EndTime { get; set; }

    [MaxLength(500)]
    public string? Reason { get; set; }

    public DateTime CreatedAt { get; set; }

    public Barber Barber { get; set; } = null!;
}

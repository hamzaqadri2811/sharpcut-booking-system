using System.ComponentModel.DataAnnotations;

namespace BookingApi.Models;

public class SalonClosure
{
    public int Id { get; set; }

    public DateOnly Date { get; set; }

    [MaxLength(500)]
    public string? Reason { get; set; }
}

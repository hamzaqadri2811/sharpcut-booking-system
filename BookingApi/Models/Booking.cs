using System.ComponentModel.DataAnnotations;

namespace BookingApi.Models;

public class Booking
{
    public int Id { get; set; }

    public int ServiceId { get; set; }

    public int BarberId { get; set; }

    [Required]
    [MaxLength(20)]
    public string ReferenceCode { get; set; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string CustomerName { get; set; } = string.Empty;

    [Required]
    [MaxLength(20)]
    public string CustomerPhone { get; set; } = string.Empty;

    public DateTime StartTime { get; set; }

    public DateTime EndTime { get; set; }

    [Required]
    [MaxLength(20)]
    public string Status { get; set; } = "Confirmed";

    [MaxLength(500)]
    public string? Notes { get; set; }

    public DateTime CreatedAt { get; set; }

    public Service Service { get; set; } = null!;

    public Barber Barber { get; set; } = null!;
}

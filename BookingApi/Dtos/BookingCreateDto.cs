using System.ComponentModel.DataAnnotations;

namespace BookingApi.Dtos;

public class BookingCreateDto
{
    [Required]
    [Range(1, int.MaxValue)]
    public int ServiceId { get; set; }

    [Required]
    [Range(1, int.MaxValue)]
    public int BarberId { get; set; }

    [Required]
    [StringLength(100, MinimumLength = 2)]
    public string CustomerName { get; set; } = string.Empty;

    [Required]
    [StringLength(20)]
    public string CustomerPhone { get; set; } = string.Empty;

    [Required]
    public DateTime StartTime { get; set; }

    [MaxLength(500)]
    public string? Notes { get; set; }
}

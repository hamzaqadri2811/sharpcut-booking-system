using System.ComponentModel.DataAnnotations;

namespace BookingApi.Dtos;

public class SalonClosureCreateDto
{
    [Required]
    [StringLength(10, MinimumLength = 10)]
    public string Date { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? Reason { get; set; }
}

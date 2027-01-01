using System.ComponentModel.DataAnnotations;

namespace BookingApi.Dtos;

public class BarberCreateDto
{
    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(100)]
    public string? Title { get; set; }

    public bool IsActive { get; set; } = true;
}

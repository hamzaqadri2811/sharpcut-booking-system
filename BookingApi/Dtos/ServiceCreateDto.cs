using System.ComponentModel.DataAnnotations;

namespace BookingApi.Dtos;

public class ServiceCreateDto
{
    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [Required]
    [Range(1, 600)]
    public int DurationMinutes { get; set; }

    [Required]
    [Range(typeof(decimal), "0", "9999999999999999.99")]
    public decimal Price { get; set; }

    public bool IsActive { get; set; } = true;
}

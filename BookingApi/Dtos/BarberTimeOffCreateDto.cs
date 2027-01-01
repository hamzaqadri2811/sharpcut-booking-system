using System.ComponentModel.DataAnnotations;

namespace BookingApi.Dtos;

public class BarberTimeOffCreateDto
{
    [Range(1, int.MaxValue)]
    public int BarberId { get; set; }

    [Required]
    public string Date { get; set; } = string.Empty;

    public TimeOnly? StartTime { get; set; }

    public TimeOnly? EndTime { get; set; }

    [MaxLength(500)]
    public string? Reason { get; set; }
}

using BookingApi.Models;
using Microsoft.EntityFrameworkCore;

namespace BookingApi.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Service> Services => Set<Service>();

    public DbSet<Barber> Barbers => Set<Barber>();

    public DbSet<Booking> Bookings => Set<Booking>();

    public DbSet<BarberTimeOff> BarberTimeOff => Set<BarberTimeOff>();

    public DbSet<SalonClosure> SalonClosures => Set<SalonClosure>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Service>()
            .Property(service => service.Price)
            .HasPrecision(18, 2);

        modelBuilder.Entity<Service>()
            .Property(service => service.IsActive)
            .HasDefaultValue(true);

        modelBuilder.Entity<BarberTimeOff>()
            .HasOne(timeOff => timeOff.Barber)
            .WithMany(barber => barber.TimeOffEntries)
            .HasForeignKey(timeOff => timeOff.BarberId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<BarberTimeOff>()
            .HasIndex(timeOff => new { timeOff.BarberId, timeOff.Date });

        modelBuilder.Entity<SalonClosure>()
            .Property(closure => closure.Reason)
            .HasMaxLength(500);

        modelBuilder.Entity<SalonClosure>()
            .HasIndex(closure => closure.Date)
            .IsUnique();

        modelBuilder.Entity<Service>()
            .HasMany(service => service.Bookings)
            .WithOne(booking => booking.Service)
            .HasForeignKey(booking => booking.ServiceId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<Barber>()
            .HasMany(barber => barber.Bookings)
            .WithOne(booking => booking.Barber)
            .HasForeignKey(booking => booking.BarberId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<Booking>()
            .HasIndex(booking => booking.ReferenceCode)
            .IsUnique();

        modelBuilder.Entity<Barber>().HasData(
            new Barber { Id = 1, Name = "Ahmed", Title = "Master Barber", IsActive = true },
            new Barber { Id = 2, Name = "Bilal", Title = "Senior Stylist", IsActive = true },
            new Barber { Id = 3, Name = "Usman", Title = "Grooming Specialist", IsActive = true });

        modelBuilder.Entity<Service>().HasData(
            new Service { Id = 1, Name = "Haircut", DurationMinutes = 30, Price = 800m },
            new Service { Id = 2, Name = "Beard Trim", DurationMinutes = 20, Price = 400m },
            new Service { Id = 3, Name = "Haircut + Beard", DurationMinutes = 45, Price = 1100m },
            new Service { Id = 4, Name = "Facial", DurationMinutes = 60, Price = 2500m },
            new Service { Id = 5, Name = "Hair Color", DurationMinutes = 90, Price = 3000m },
            new Service { Id = 6, Name = "Head Massage", DurationMinutes = 20, Price = 600m });
        if (Database.IsNpgsql())
        {
            modelBuilder.Entity<Booking>(booking =>
            {
                booking.Property(b => b.StartTime).HasColumnType("timestamp without time zone");
                booking.Property(b => b.EndTime).HasColumnType("timestamp without time zone");
                booking.Property(b => b.CreatedAt).HasColumnType("timestamp without time zone");
            });

            modelBuilder.Entity<BarberTimeOff>()
                .Property(timeOff => timeOff.CreatedAt)
                .HasColumnType("timestamp without time zone");
        }

    }
}       
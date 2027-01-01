using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace BookingApi.Data;

public static class BarberLock
{
    public static async Task<bool> AcquireAsync(AppDbContext dbContext, int barberId)
    {
        if (dbContext.Database.IsSqlServer())
        {
            var lockResultParameter = new SqlParameter("@LockResult", SqlDbType.Int)
            {
                Direction = ParameterDirection.Output
            };
            var lockResourceParameter = new SqlParameter(
                "@ResourceName",
                $"BookingApi:Barber:{barberId}");

            await dbContext.Database.ExecuteSqlRawAsync(
                "EXEC @LockResult = sys.sp_getapplock @Resource = @ResourceName, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 15000",
                lockResultParameter,
                lockResourceParameter);

            return lockResultParameter.Value is int lockResult && lockResult >= 0;
        }

        if (dbContext.Database.IsNpgsql())
        {
            await dbContext.Database.ExecuteSqlInterpolatedAsync(
                $"SELECT pg_advisory_xact_lock({(long)barberId})");
            return true;
        }

        throw new InvalidOperationException(
            "The configured database provider does not support barber locks.");
    }
}

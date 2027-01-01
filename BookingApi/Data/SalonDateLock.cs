using System.Data;
using System.Globalization;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace BookingApi.Data;

public static class SalonDateLock
{
    public static async Task<bool> AcquireAsync(AppDbContext dbContext, DateOnly date)
    {
        var dateKey = date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        var resourceName = $"BookingApi:SalonDate:{dateKey}";

        if (dbContext.Database.IsSqlServer())
        {
            var lockResultParameter = new SqlParameter("@LockResult", SqlDbType.Int)
            {
                Direction = ParameterDirection.Output
            };
            var lockResourceParameter = new SqlParameter("@ResourceName", resourceName);

            await dbContext.Database.ExecuteSqlRawAsync(
                "EXEC @LockResult = sys.sp_getapplock @Resource = @ResourceName, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 15000",
                lockResultParameter,
                lockResourceParameter);

            return lockResultParameter.Value is int lockResult && lockResult >= 0;
        }

        if (dbContext.Database.IsNpgsql())
        {
            await dbContext.Database.ExecuteSqlInterpolatedAsync(
                $"SELECT pg_advisory_xact_lock(hashtext({resourceName})::bigint)");
            return true;
        }

        throw new InvalidOperationException(
            "The configured database provider does not support salon date locks.");
    }
}

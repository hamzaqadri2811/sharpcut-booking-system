using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace BookingApi.Migrations
{
    /// <inheritdoc />
    public partial class AddBarbersAndSeedData : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Barbers",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Name = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    Title = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    IsActive = table.Column<bool>(type: "bit", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Barbers", x => x.Id);
                });

            migrationBuilder.AddColumn<int>(
                name: "BarberId",
                table: "Bookings",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Notes",
                table: "Bookings",
                type: "nvarchar(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ReferenceCode",
                table: "Bookings",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.InsertData(
                table: "Barbers",
                columns: new[] { "Id", "IsActive", "Name", "Title" },
                values: new object[,]
                {
                    { 1, true, "Ahmed", "Master Barber" },
                    { 2, true, "Bilal", "Senior Stylist" },
                    { 3, true, "Usman", "Grooming Specialist" }
                });

            migrationBuilder.Sql(
                """
                UPDATE [Bookings]
                SET [BarberId] = 1,
                    [ReferenceCode] = CONCAT('SC-', RIGHT('000000' + CONVERT(varchar(20), [Id]), 6));

                ALTER TABLE [Bookings] ALTER COLUMN [BarberId] int NOT NULL;
                ALTER TABLE [Bookings] ALTER COLUMN [ReferenceCode] nvarchar(20) NOT NULL;
                """);

            migrationBuilder.Sql(
                """
                SET IDENTITY_INSERT [Services] ON;

                IF EXISTS (SELECT 1 FROM [Services] WHERE [Id] = 1)
                    UPDATE [Services] SET [Name] = N'Haircut', [DurationMinutes] = 30, [Price] = 800 WHERE [Id] = 1;
                ELSE
                    INSERT INTO [Services] ([Id], [Name], [DurationMinutes], [Price]) VALUES (1, N'Haircut', 30, 800);

                IF EXISTS (SELECT 1 FROM [Services] WHERE [Id] = 2)
                    UPDATE [Services] SET [Name] = N'Beard Trim', [DurationMinutes] = 20, [Price] = 400 WHERE [Id] = 2;
                ELSE
                    INSERT INTO [Services] ([Id], [Name], [DurationMinutes], [Price]) VALUES (2, N'Beard Trim', 20, 400);

                IF EXISTS (SELECT 1 FROM [Services] WHERE [Id] = 3)
                    UPDATE [Services] SET [Name] = N'Haircut + Beard', [DurationMinutes] = 45, [Price] = 1100 WHERE [Id] = 3;
                ELSE
                    INSERT INTO [Services] ([Id], [Name], [DurationMinutes], [Price]) VALUES (3, N'Haircut + Beard', 45, 1100);

                IF EXISTS (SELECT 1 FROM [Services] WHERE [Id] = 4)
                    UPDATE [Services] SET [Name] = N'Facial', [DurationMinutes] = 60, [Price] = 2500 WHERE [Id] = 4;
                ELSE
                    INSERT INTO [Services] ([Id], [Name], [DurationMinutes], [Price]) VALUES (4, N'Facial', 60, 2500);

                IF EXISTS (SELECT 1 FROM [Services] WHERE [Id] = 5)
                    UPDATE [Services] SET [Name] = N'Hair Color', [DurationMinutes] = 90, [Price] = 3000 WHERE [Id] = 5;
                ELSE
                    INSERT INTO [Services] ([Id], [Name], [DurationMinutes], [Price]) VALUES (5, N'Hair Color', 90, 3000);

                IF EXISTS (SELECT 1 FROM [Services] WHERE [Id] = 6)
                    UPDATE [Services] SET [Name] = N'Head Massage', [DurationMinutes] = 20, [Price] = 600 WHERE [Id] = 6;
                ELSE
                    INSERT INTO [Services] ([Id], [Name], [DurationMinutes], [Price]) VALUES (6, N'Head Massage', 20, 600);

                SET IDENTITY_INSERT [Services] OFF;
                """);

            migrationBuilder.CreateIndex(
                name: "IX_Bookings_BarberId",
                table: "Bookings",
                column: "BarberId");

            migrationBuilder.CreateIndex(
                name: "IX_Bookings_ReferenceCode",
                table: "Bookings",
                column: "ReferenceCode",
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_Bookings_Barbers_BarberId",
                table: "Bookings",
                column: "BarberId",
                principalTable: "Barbers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Bookings_Barbers_BarberId",
                table: "Bookings");

            migrationBuilder.DropTable(
                name: "Barbers");

            migrationBuilder.DropIndex(
                name: "IX_Bookings_BarberId",
                table: "Bookings");

            migrationBuilder.DropIndex(
                name: "IX_Bookings_ReferenceCode",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "BarberId",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "Notes",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "ReferenceCode",
                table: "Bookings");

            migrationBuilder.Sql(
                """
                UPDATE [Services] SET [Price] = 500 WHERE [Id] = 1;

                DELETE [Services]
                WHERE [Id] BETWEEN 2 AND 6
                  AND NOT EXISTS (
                      SELECT 1 FROM [Bookings] WHERE [Bookings].[ServiceId] = [Services].[Id]);
                """);
        }
    }
}

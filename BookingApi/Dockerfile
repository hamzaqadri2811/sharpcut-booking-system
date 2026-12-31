FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY ["BookingApi.csproj", "./"]
RUN dotnet restore "BookingApi.csproj"

COPY . .
RUN dotnet publish "BookingApi.csproj" --configuration Release --output /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /app/publish .

ENV PORT=5134
EXPOSE 5134
ENTRYPOINT ["dotnet", "BookingApi.dll"]

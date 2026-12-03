# Multi-stage build: React -> .NET publish -> small runtime image. Nothing is compiled on the host.
FROM node:22-alpine AS client
WORKDIR /src/baitaplon/ClientApp
COPY baitaplon/ClientApp/package*.json ./
RUN npm ci
COPY baitaplon/ClientApp/ ./
# vite.config.ts writes to ../wwwroot/app
RUN npm run build

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY baitaplon/baitaplon.csproj baitaplon/
RUN dotnet restore baitaplon/baitaplon.csproj
COPY baitaplon/ baitaplon/
COPY --from=client /src/baitaplon/wwwroot/app baitaplon/wwwroot/app
RUN dotnet publish baitaplon/baitaplon.csproj -c Release -o /out --no-restore -p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /out .
ENV ASPNETCORE_URLS=http://+:8080 \
    App__Upload__Dir=/data/uploads
VOLUME /data/uploads
EXPOSE 8080
ENTRYPOINT ["dotnet", "baitaplon.dll"]

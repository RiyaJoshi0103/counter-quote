using System.Text.Json;
using CounterQuote.Api.Data;
using CounterQuote.Api.Models;
using CounterQuote.Api.Services;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

string dataFolder = Path.GetFullPath(builder.Configuration["DataFolder"] ?? "data", builder.Environment.ContentRootPath);
Directory.CreateDirectory(dataFolder);
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlite($"Data Source={Path.Combine(dataFolder, "app.db")}"));

builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.PropertyNamingPolicy = JsonDefaults.Options.PropertyNamingPolicy;
        options.JsonSerializerOptions.PropertyNameCaseInsensitive = JsonDefaults.Options.PropertyNameCaseInsensitive;
        options.JsonSerializerOptions.Converters.Add(new SinkTypeJsonConverter());
        options.JsonSerializerOptions.Converters.Add(new System.Text.Json.Serialization.JsonStringEnumConverter());
    });
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    db.Database.Migrate();

    if (!db.Jobs.Any())
    {
        var kitchenLayout = new CounterLayout
        {
            Shape = ShapeType.LShape,
            Dimensions = new CounterDimensions { MainLength = 108.0, MainDepth = 25.5, ReturnLength = 72.0, ReturnDepth = 25.5 },
            EdgeProfile = "Eased",
            Cutouts = new CutoutConfig { SinkType = SinkType.Undermount, FaucetHoles = 2 }
        };
        var kitchenQuote = QuoteCalculator.Calculate(kitchenLayout, "Granite");

        var bathLayout = new CounterLayout
        {
            Shape = ShapeType.Rectangle,
            Dimensions = new CounterDimensions { Length = 60.0, Depth = 22.0 },
            EdgeProfile = "Bevel",
            Cutouts = new CutoutConfig { SinkType = SinkType.Undermount, FaucetHoles = 1 }
        };
        var bathQuote = QuoteCalculator.Calculate(bathLayout, "Quartz");

        db.Jobs.AddRange(
            new Job
            {
                CustomerName = "Sample: Kitchen",
                Material = "Granite",
                CreatedDate = DateTime.UtcNow,
                LayoutJson = JsonSerializer.Serialize(kitchenLayout, JsonDefaults.Options),
                QuoteTotal = kitchenQuote.Total,
                RatesUsedJson = JsonSerializer.Serialize(kitchenQuote.RatesUsed, JsonDefaults.Options)
            },
            new Job
            {
                CustomerName = "Sample: Bathroom",
                Material = "Quartz",
                CreatedDate = DateTime.UtcNow,
                LayoutJson = JsonSerializer.Serialize(bathLayout, JsonDefaults.Options),
                QuoteTotal = bathQuote.Total,
                RatesUsedJson = JsonSerializer.Serialize(bathQuote.RatesUsed, JsonDefaults.Options)
            });
        db.SaveChanges();
    }
}

app.UseSwagger();
app.UseSwaggerUI();
app.MapControllers();
app.Run();

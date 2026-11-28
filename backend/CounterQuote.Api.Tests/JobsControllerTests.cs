using System.Text.Json;
using CounterQuote.Api.Controllers;
using CounterQuote.Api.Data;
using CounterQuote.Api.Models;
using CounterQuote.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace CounterQuote.Api.Tests;

public class JobsControllerTests : IDisposable
{
    private readonly SqliteConnection _connection = new("Data Source=:memory:");

    public JobsControllerTests()
    {
        _connection.Open();
        using AppDbContext db = CreateDb();
        db.Database.Migrate();
    }

    public void Dispose() => _connection.Dispose();

    private AppDbContext CreateDb() => new(new DbContextOptionsBuilder<AppDbContext>().UseSqlite(_connection).Options);

    [Fact]
    public async Task Created_job_can_be_read_back()
    {
        using (AppDbContext db = CreateDb())
            await new JobsController(db).Create(new Job { CustomerName = "Rivera", Material = "Quartz" });

        using AppDbContext readDb = CreateDb();
        Job job = Assert.Single(await new JobsController(readDb).GetAll());
        Assert.Equal("Rivera", job.CustomerName);
        Assert.Equal("Quartz", job.Material);
        Assert.False(string.IsNullOrWhiteSpace(job.LayoutJson));
        Assert.True(job.QuoteTotal >= 650.00m);
    }

    [Fact]
    public async Task Updating_a_job_saves_the_changes_and_keeps_its_created_date()
    {
        using AppDbContext db = CreateDb();
        db.Jobs.Add(new Job { CustomerName = "Rivera", Material = "Quartz", CreatedDate = new DateTime(2026, 1, 2) });
        db.SaveChanges();
        int id = db.Jobs.Single().Id;

        await new JobsController(db).Update(id, new Job { CustomerName = "Rivera", Material = "Marble" });

        using AppDbContext readDb = CreateDb();
        Job job = readDb.Jobs.Single();
        Assert.Equal("Marble", job.Material);
        Assert.Equal(new DateTime(2026, 1, 2), job.CreatedDate);
    }

    [Fact]
    public async Task Server_Recalculates_Total_And_Ignores_Client_Forged_Total()
    {
        var layout = new CounterLayout
        {
            Shape = ShapeType.Rectangle,
            Dimensions = new CounterDimensions { Length = 84.0, Depth = 36.0 },
            EdgeProfile = "Bevel",
            Cutouts = new CutoutConfig { SinkType = "Undermount" },
            Edges = new List<EdgeConfig>
            {
                new() { Id = "rect-back", Type = EdgeType.Finished },
                new() { Id = "rect-right", Type = EdgeType.Finished },
                new() { Id = "rect-front", Type = EdgeType.Finished },
                new() { Id = "rect-left", Type = EdgeType.Finished }
            },
            Corners = new List<CornerConfig>
            {
                new() { Id = "corner-tl", Type = CornerType.Radius },
                new() { Id = "corner-tr", Type = CornerType.Radius },
                new() { Id = "corner-br", Type = CornerType.Radius },
                new() { Id = "corner-bl", Type = CornerType.Radius }
            }
        };

        // Client maliciously sends QuoteTotal = 1.00m
        var clientJob = new Job
        {
            CustomerName = "Smith",
            Material = "Quartz",
            LayoutJson = JsonSerializer.Serialize(layout),
            QuoteTotal = 1.00m
        };

        using (AppDbContext db = CreateDb())
            await new JobsController(db).Create(clientJob);

        using AppDbContext readDb = CreateDb();
        Job saved = readDb.Jobs.Single(j => j.CustomerName == "Smith");

        // Must equal 1880.00m, NOT 1.00m!
        Assert.Equal(1880.00m, saved.QuoteTotal);
    }

    [Fact]
    public void Preview_Endpoint_Returns_Valid_Quote()
    {
        using AppDbContext db = CreateDb();
        var controller = new JobsController(db);

        var layout = new CounterLayout
        {
            Shape = ShapeType.Rectangle,
            Dimensions = new CounterDimensions { Length = 72.0, Depth = 25.5 },
            EdgeProfile = "Eased"
        };

        var response = controller.Preview(new PreviewRequest
        {
            Material = "Granite",
            Layout = layout
        });

        var okResult = Assert.IsType<OkObjectResult>(response.Result);
        var quote = Assert.IsType<QuoteResult>(okResult.Value);
        Assert.True(quote.Total >= 650.00m);
        Assert.NotEmpty(quote.LineItems);
    }

    [Fact]
    public void Preview_With_Invalid_Dimensions_Returns_BadRequest()
    {
        using AppDbContext db = CreateDb();
        var controller = new JobsController(db);

        var layout = new CounterLayout
        {
            Shape = ShapeType.Rectangle,
            Dimensions = new CounterDimensions { Length = -10.0, Depth = 25.5 }
        };

        var response = controller.Preview(new PreviewRequest
        {
            Material = "Granite",
            Layout = layout
        });

        Assert.IsType<BadRequestObjectResult>(response.Result);
    }

    [Fact]
    public async Task Create_With_Invalid_Layout_Json_Returns_BadRequest()
    {
        using AppDbContext db = CreateDb();
        var controller = new JobsController(db);

        var badJob = new Job
        {
            CustomerName = "Doe",
            Material = "Granite",
            LayoutJson = "{ broken json: 123"
        };

        var response = await controller.Create(badJob);
        Assert.IsType<BadRequestObjectResult>(response.Result);
    }
}

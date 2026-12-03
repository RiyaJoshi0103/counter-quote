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
            Cutouts = new CutoutConfig { SinkType = SinkType.Undermount },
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
    public void Preview_With_Null_Edges_Returns_BadRequest()
    {
        using AppDbContext db = CreateDb();
        var controller = new JobsController(db);

        string json = """
        {
            "shape": "Rectangle",
            "dimensions": { "length": 60, "depth": 25.5 },
            "edges": null,
            "corners": []
        }
        """;

        var response = controller.Preview(new PreviewRequest
        {
            Material = "Granite",
            LayoutJson = json
        });

        Assert.IsType<BadRequestObjectResult>(response.Result);
    }

    [Fact]
    public void Preview_With_Null_Corners_Returns_BadRequest()
    {
        using AppDbContext db = CreateDb();
        var controller = new JobsController(db);

        string json = """
        {
            "shape": "Rectangle",
            "dimensions": { "length": 60, "depth": 25.5 },
            "edges": [],
            "corners": null
        }
        """;

        var response = controller.Preview(new PreviewRequest
        {
            Material = "Granite",
            LayoutJson = json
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

    [Fact]
    public async Task Bug1_Saved_L_Shape_Job_Must_Serialize_CamelCase_Shape_And_Dimensions()
    {
        using AppDbContext db = CreateDb();
        var controller = new JobsController(db);

        var layout = new CounterLayout
        {
            Shape = ShapeType.LShape,
            Dimensions = new CounterDimensions { MainLength = 108, MainDepth = 25.5, ReturnLength = 72, ReturnDepth = 25.5 }
        };

        var job = new Job
        {
            CustomerName = "Alice",
            Material = "Granite",
            LayoutJson = JsonSerializer.Serialize(layout)
        };

        var result = await controller.Create(job);
        var created = Assert.IsType<CreatedAtActionResult>(result.Result);
        var savedJob = Assert.IsType<Job>(created.Value);

        // Bug 1: Server previously saved PascalCase "Shape", which frontend JSON.parse read as undefined, defaulting to Rectangle!
        // We assert that LayoutJson contains camelCase "shape" and "dimensions"
        Assert.Contains("\"shape\":\"lShape\"", savedJob.LayoutJson, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("\"shape\":", savedJob.LayoutJson);
        Assert.DoesNotContain("\"Shape\":", savedJob.LayoutJson);
        Assert.Contains("\"dimensions\":", savedJob.LayoutJson);
        Assert.DoesNotContain("\"Dimensions\":", savedJob.LayoutJson);
    }

    [Fact]
    public async Task Bug2_Edge_And_Corner_Enums_Must_Serialize_As_Strings_Not_Numbers()
    {
        using AppDbContext db = CreateDb();
        var controller = new JobsController(db);

        var layout = new CounterLayout
        {
            Shape = ShapeType.Rectangle,
            Dimensions = new CounterDimensions { Length = 60, Depth = 25.5 },
            Edges = new List<EdgeConfig>
            {
                new() { Id = "rect-back", Type = EdgeType.Wall, HasBacksplash = true }
            },
            Corners = new List<CornerConfig>
            {
                new() { Id = "corner-tl", Type = CornerType.Radius }
            }
        };

        var job = new Job
        {
            CustomerName = "Bob",
            Material = "Quartz",
            LayoutJson = JsonSerializer.Serialize(layout)
        };

        var result = await controller.Create(job);
        var created = Assert.IsType<CreatedAtActionResult>(result.Result);
        var savedJob = Assert.IsType<Job>(created.Value);

        // Bug 2: Server previously serialized EdgeType.Wall as 1 (number) and CornerType.Radius as 1 (number)
        // Frontend expects "Wall" and "Radius" as strings.
        Assert.Contains("\"wall\"", savedJob.LayoutJson, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("\"radius\"", savedJob.LayoutJson, StringComparison.OrdinalIgnoreCase);
        // Verify it does NOT contain numeric enum serialization e.g. "type":1
        Assert.DoesNotContain("\"type\":1", savedJob.LayoutJson);
    }

    [Fact]
    public void Bug3_Preview_Accepts_CamelCase_String_Enum_JSON_And_Returns_Evaluated_Edges()
    {
        using AppDbContext db = CreateDb();
        var controller = new JobsController(db);

        // Client sends text JSON with camelCase and string enums, with empty edges (like a new job)
        string clientJson = """
        {
            "shape": "LShape",
            "dimensions": {
                "mainLength": 108.0,
                "mainDepth": 25.5,
                "returnLength": 72.0,
                "returnDepth": 25.5
            },
            "edgeProfile": "Eased",
            "edges": [],
            "corners": [],
            "cutouts": {
                "sinkType": "Undermount",
                "faucetHoles": 1,
                "hasCooktop": false
            }
        }
        """;

        var response = controller.Preview(new PreviewRequest
        {
            Material = "Granite",
            LayoutJson = clientJson
        });

        var okResult = Assert.IsType<OkObjectResult>(response.Result);
        var quote = Assert.IsType<QuoteResult>(okResult.Value);

        // Bug 3: Newly created jobs have empty layout.edges, but preview MUST return evaluated default edges
        Assert.NotEmpty(quote.Geometry.Edges);
        Assert.Contains(quote.Geometry.Edges, e => e.Id == "l-back" && e.Type == EdgeType.Wall);
    }

    [Fact]
    public async Task Save_And_Read_Back_LShape_And_UShape_Using_Text_Json()
    {
        using AppDbContext db = CreateDb();
        var controller = new JobsController(db);

        // 1. Save L-Shape
        string lShapeJson = """
        {
            "shape": "LShape",
            "dimensions": {
                "mainLength": 108.0,
                "mainDepth": 25.5,
                "returnLength": 72.0,
                "returnDepth": 25.5
            },
            "edgeProfile": "Eased",
            "edges": [
                { "id": "l-back", "type": "Wall" },
                { "id": "l-left-wall", "type": "Wall" }
            ],
            "corners": [],
            "cutouts": {
                "sinkType": "Undermount",
                "faucetHoles": 2,
                "hasCooktop": false
            }
        }
        """;

        var createL = await controller.Create(new Job
        {
            CustomerName = "L-Shape Customer",
            Material = "Granite",
            LayoutJson = lShapeJson
        });

        var createdLResult = Assert.IsType<CreatedAtActionResult>(createL.Result);
        var createdLJob = Assert.IsType<Job>(createdLResult.Value);
        Assert.Equal(1590.00m, createdLJob.QuoteTotal);

        // Read back L-Shape
        var readL = await controller.Get(createdLJob.Id);
        var readLJob = Assert.IsType<Job>(readL.Value);
        Assert.Equal("L-Shape Customer", readLJob.CustomerName);
        Assert.Contains("\"shape\":\"lShape\"", readLJob.LayoutJson, StringComparison.OrdinalIgnoreCase);

        // 2. Save U-Shape
        string uShapeJson = """
        {
            "shape": "UShape",
            "dimensions": {
                "leftLength": 96.0,
                "leftDepth": 25.0,
                "backLength": 120.0,
                "backDepth": 25.0,
                "rightLength": 84.0,
                "rightDepth": 36.0
            },
            "edgeProfile": "Ogee",
            "edges": [
                { "id": "u-back", "type": "Wall" },
                { "id": "u-left-outer", "type": "Wall" }
            ],
            "corners": [
                { "id": "u-corner-right-far", "type": "Radius" },
                { "id": "u-corner-right-near", "type": "Radius" }
            ],
            "cutouts": {
                "sinkType": "Undermount",
                "faucetHoles": 1,
                "hasCooktop": true
            }
        }
        """;

        var createU = await controller.Create(new Job
        {
            CustomerName = "U-Shape Customer",
            Material = "Marble",
            LayoutJson = uShapeJson
        });

        var createdUResult = Assert.IsType<CreatedAtActionResult>(createU.Result);
        var createdUJob = Assert.IsType<Job>(createdUResult.Value);
        Assert.Equal(5125.83m, createdUJob.QuoteTotal);

        // Read back U-Shape
        var readU = await controller.Get(createdUJob.Id);
        var readUJob = Assert.IsType<Job>(readU.Value);
        Assert.Equal("U-Shape Customer", readUJob.CustomerName);
        Assert.Contains("\"shape\":\"uShape\"", readUJob.LayoutJson, StringComparison.OrdinalIgnoreCase);
    }

    [Theory]
    [InlineData("Undermont")]
    [InlineData("Farmhouse")]
    [InlineData("")]
    public async Task Invalid_SinkType_Returns_BadRequest_On_Preview_And_Save(string invalidSinkType)
    {
        using AppDbContext db = CreateDb();
        var controller = new JobsController(db);

        string json = $$"""
        {
            "shape": "Rectangle",
            "dimensions": { "length": 72, "depth": 25.5 },
            "cutouts": {
                "sinkType": "{{invalidSinkType}}",
                "faucetHoles": 2,
                "hasCooktop": false
            }
        }
        """;

        var previewResponse = controller.Preview(new PreviewRequest
        {
            Material = "Granite",
            LayoutJson = json
        });
        var previewBad = Assert.IsType<BadRequestObjectResult>(previewResponse.Result);
        Assert.Contains("None, Undermount, DropIn", previewBad.Value?.ToString());

        var saveResponse = await controller.Create(new Job
        {
            CustomerName = "Invalid Sink Test",
            Material = "Granite",
            LayoutJson = json
        });
        var saveBad = Assert.IsType<BadRequestObjectResult>(saveResponse.Result);
        Assert.Contains("None, Undermount, DropIn", saveBad.Value?.ToString());
    }

    [Theory]
    [InlineData("none", "None", 0)]
    [InlineData("undermount", "Undermount", 175)]
    [InlineData("dropin", "DropIn", 90)]
    public async Task Valid_SinkTypes_CaseInsensitive_Work_On_Preview_And_Save(
        string inputSinkType,
        string expectedSerializedSinkType,
        decimal expectedSinkAmount)
    {
        using AppDbContext db = CreateDb();
        var controller = new JobsController(db);

        string json = $$"""
        {
            "shape": "Rectangle",
            "dimensions": { "length": 72, "depth": 25.5 },
            "cutouts": {
                "sinkType": "{{inputSinkType}}",
                "faucetHoles": 1,
                "hasCooktop": false
            }
        }
        """;

        var previewResponse = controller.Preview(new PreviewRequest
        {
            Material = "Granite",
            LayoutJson = json
        });
        var previewOk = Assert.IsType<OkObjectResult>(previewResponse.Result);
        var quote = Assert.IsType<QuoteResult>(previewOk.Value);

        if (expectedSinkAmount > 0)
        {
            Assert.Contains(quote.LineItems, li => li.Category == "Cutouts" && li.Amount == expectedSinkAmount);
        }
        else
        {
            Assert.DoesNotContain(quote.LineItems, li => li.Category == "Cutouts");
        }

        var createResponse = await controller.Create(new Job
        {
            CustomerName = "Valid Sink Test",
            Material = "Granite",
            LayoutJson = json
        });
        var created = Assert.IsType<CreatedAtActionResult>(createResponse.Result);
        var savedJob = Assert.IsType<Job>(created.Value);
        Assert.Contains($"\"sinkType\":\"{expectedSerializedSinkType}\"", savedJob.LayoutJson);
    }
}

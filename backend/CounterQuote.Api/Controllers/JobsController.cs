using System.Text.Json;
using CounterQuote.Api.Data;
using CounterQuote.Api.Models;
using CounterQuote.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CounterQuote.Api.Controllers;

public class PreviewRequest
{
    public string Material { get; set; } = "Granite";
    public CounterLayout? Layout { get; set; }
    public string? LayoutJson { get; set; }
}

[ApiController]
[Route("api/jobs")]
public class JobsController(AppDbContext db) : ControllerBase
{
    private static readonly JsonSerializerOptions JsonOptions = JsonDefaults.Options;

    [HttpGet]
    public async Task<List<Job>> GetAll() => await db.Jobs.AsNoTracking().OrderByDescending(j => j.Id).ToListAsync();

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Job>> Get(int id)
    {
        Job? job = await db.Jobs.FindAsync(id);
        return job is null ? NotFound() : job;
    }

    [HttpPost("preview")]
    public ActionResult<QuoteResult> Preview(PreviewRequest request)
    {
        try
        {
            CounterLayout layout;
            if (request.Layout != null)
            {
                layout = request.Layout;
            }
            else if (!string.IsNullOrWhiteSpace(request.LayoutJson))
            {
                layout = JsonSerializer.Deserialize<CounterLayout>(request.LayoutJson, JsonOptions)
                    ?? throw new ArgumentException("Could not deserialize layout JSON.");
            }
            else
            {
                layout = new CounterLayout();
            }

            var quote = QuoteCalculator.Calculate(layout, request.Material);
            return Ok(quote);
        }
        catch (JsonException ex)
        {
            return BadRequest(new { message = $"Invalid layout JSON: {ex.Message}" });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPost]
    public async Task<ActionResult<Job>> Create(Job job)
    {
        try
        {
            var (layout, quote) = ParseAndCalculate(job.LayoutJson, job.Material);
            job.LayoutJson = JsonSerializer.Serialize(layout, JsonOptions);
            job.QuoteTotal = quote.Total; // Server recalculates; never trust client total
            job.RatesUsedJson = JsonSerializer.Serialize(quote.RatesUsed, JsonOptions);
            job.Id = 0;
            job.CreatedDate = DateTime.UtcNow;

            db.Jobs.Add(job);
            await db.SaveChangesAsync();
            return CreatedAtAction(nameof(Get), new { id = job.Id }, job);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<Job>> Update(int id, Job changes)
    {
        Job? job = await db.Jobs.FindAsync(id);
        if (job is null)
            return NotFound();

        try
        {
            var (layout, quote) = ParseAndCalculate(changes.LayoutJson, changes.Material);
            changes.LayoutJson = JsonSerializer.Serialize(layout, JsonOptions);
            changes.QuoteTotal = quote.Total; // Server recalculates on save
            changes.RatesUsedJson = JsonSerializer.Serialize(quote.RatesUsed, JsonOptions);
            changes.Id = id;
            changes.CreatedDate = job.CreatedDate;

            db.Entry(job).CurrentValues.SetValues(changes);
            await db.SaveChangesAsync();
            return job;
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    private static (CounterLayout Layout, QuoteResult Quote) ParseAndCalculate(string? layoutJson, string material)
    {
        CounterLayout layout;
        if (string.IsNullOrWhiteSpace(layoutJson))
        {
            layout = new CounterLayout
            {
                Shape = ShapeType.Rectangle,
                Dimensions = new CounterDimensions { Length = 72.0, Depth = 25.5 },
                EdgeProfile = "Eased"
            };
        }
        else
        {
            try
            {
                layout = JsonSerializer.Deserialize<CounterLayout>(layoutJson, JsonOptions)
                    ?? throw new ArgumentException("Layout JSON could not be deserialized.");
            }
            catch (JsonException ex)
            {
                throw new ArgumentException($"Invalid layout JSON: {ex.Message}", ex);
            }
        }

        var quote = QuoteCalculator.Calculate(layout, material);
        return (layout, quote);
    }
}

namespace CounterQuote.Api.Services;

/// <summary>
/// Sample rates for quoting countertops.
/// All pricing values are SAMPLE rates and are not presented as industry standards.
/// </summary>
public class QuotePricingConfig
{
    // Sample material rates per square foot
    public Dictionary<string, decimal> MaterialRatesPerSqFt { get; set; } = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Granite"] = 50.00m,
        ["Quartz"] = 65.00m,
        ["Marble"] = 85.00m
    };

    // Sample edge profile rates per linear foot
    public Dictionary<string, decimal> EdgeProfileRatesPerLinearFoot { get; set; } = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Eased"] = 0.00m,
        ["Bevel"] = 12.00m,
        ["Bullnose"] = 16.00m,
        ["Ogee"] = 25.00m
    };

    // Sample outside corner rates
    public decimal RadiusCornerRate { get; set; } = 25.00m;

    // Sample cutouts
    public decimal UndermountSinkRate { get; set; } = 175.00m;
    public decimal DropInSinkRate { get; set; } = 90.00m;
    public decimal CooktopCutoutRate { get; set; } = 125.00m;
    public decimal AdditionalFaucetHoleRate { get; set; } = 15.00m;

    // Sample 4-inch backsplash rate per linear foot along wall edges
    public decimal BacksplashRatePerLinearFoot { get; set; } = 18.00m;

    // Sample minimum job total charge (applied last)
    public decimal MinimumJobCharge { get; set; } = 650.00m;

    // Standard slab size threshold for seam warnings (inches)
    public double SlabMaxLengthInches { get; set; } = 120.0;
    public double SlabMaxWidthInches { get; set; } = 55.0;
}

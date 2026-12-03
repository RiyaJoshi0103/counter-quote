namespace CounterQuote.Api.Services;

public class QuoteLineItem
{
    public string Category { get; set; } = "";
    public string Description { get; set; } = "";
    public decimal Quantity { get; set; }
    public string Unit { get; set; } = "";
    public decimal UnitRate { get; set; }
    public decimal Amount { get; set; }
}

public class QuoteResult
{
    public EvaluatedGeometry Geometry { get; set; } = new();
    public List<QuoteLineItem> LineItems { get; set; } = new();
    public decimal Subtotal { get; set; }
    public decimal MinimumAdjustment { get; set; }
    public decimal Total { get; set; }
    public List<string> Warnings { get; set; } = new();
    public Dictionary<string, string> RatesUsed { get; set; } = new();
}

public static class QuoteCalculator
{
    public static QuoteResult Calculate(CounterLayout layout, string material, QuotePricingConfig? config = null)
    {
        config ??= new QuotePricingConfig();
        var geometry = layout.Evaluate(config);
        var result = new QuoteResult
        {
            Geometry = geometry,
            Warnings = new List<string>(geometry.Warnings)
        };

        // 1. Material Line Item: sum sq in -> convert to sq ft -> round UP to whole sq ft
        if (!config.MaterialRatesPerSqFt.TryGetValue(material, out var materialRate))
        {
            throw new ArgumentException($"Unknown material '{material}'. Available materials: {string.Join(", ", config.MaterialRatesPerSqFt.Keys)}.");
        }
        decimal materialAmount = Math.Round((decimal)geometry.TotalSquareFeet * materialRate, 2, MidpointRounding.AwayFromZero);
        result.LineItems.Add(new QuoteLineItem
        {
            Category = "Material",
            Description = $"{material} Slab ({geometry.TotalSquareInches:0.##} sq in)",
            Quantity = geometry.TotalSquareFeet,
            Unit = "sq ft",
            UnitRate = materialRate,
            Amount = materialAmount
        });

        // 2. Edge Profile Line Items: Group finished edges by effective profile; do not round linear feet before multiplying
        string edgeProfileInput = string.IsNullOrWhiteSpace(layout.EdgeProfile) ? "Eased" : layout.EdgeProfile;
        var (edgeProfile, edgeRate) = ResolveEdgeProfile(edgeProfileInput, config);

        var finishedEdges = geometry.Edges.Where(e => e.Type == EdgeType.Finished).ToList();
        if (finishedEdges.Count == 0)
        {
            result.LineItems.Add(new QuoteLineItem
            {
                Category = "Edge",
                Description = $"{edgeProfile} Edge Profile (0 in)",
                Quantity = 0m,
                Unit = "ln ft",
                UnitRate = edgeRate,
                Amount = 0.00m
            });
        }
        else
        {
            foreach (var group in finishedEdges.GroupBy(
                e => ResolveEdgeProfile(string.IsNullOrWhiteSpace(e.EdgeProfile) ? edgeProfile : e.EdgeProfile, config).Profile,
                StringComparer.OrdinalIgnoreCase))
            {
                var (groupProfile, groupRate) = ResolveEdgeProfile(group.Key, config);
                double groupInches = group.Sum(e => e.LengthInches);
                decimal finishedLinearFeet = (decimal)(groupInches / 12.0);
                decimal edgeAmount = Math.Round(finishedLinearFeet * groupRate, 2, MidpointRounding.AwayFromZero);
                result.LineItems.Add(new QuoteLineItem
                {
                    Category = "Edge",
                    Description = $"{groupProfile} Edge Profile ({groupInches:0.#} in)",
                    Quantity = Math.Round(finishedLinearFeet, 2),
                    Unit = "ln ft",
                    UnitRate = groupRate,
                    Amount = edgeAmount
                });
            }
        }

        // 3. Backsplash (4-inch on wall edges with backsplash enabled)
        if (geometry.BacksplashInches > 0)
        {
            decimal backsplashLinearFeet = (decimal)(geometry.BacksplashInches / 12.0);
            decimal backsplashAmount = Math.Round(backsplashLinearFeet * config.BacksplashRatePerLinearFoot, 2, MidpointRounding.AwayFromZero);
            result.LineItems.Add(new QuoteLineItem
            {
                Category = "Backsplash",
                Description = $"4-inch Standard Backsplash ({geometry.BacksplashInches:0.#} in)",
                Quantity = Math.Round(backsplashLinearFeet, 2),
                Unit = "ln ft",
                UnitRate = config.BacksplashRatePerLinearFoot,
                Amount = backsplashAmount
            });
        }

        // 4. Outside Radius Corners
        if (geometry.RadiusCornerCount > 0)
        {
            decimal cornerAmount = Math.Round((decimal)geometry.RadiusCornerCount * config.RadiusCornerRate, 2, MidpointRounding.AwayFromZero);
            result.LineItems.Add(new QuoteLineItem
            {
                Category = "Corners",
                Description = geometry.RadiusCornerCount == 1 ? "Radius Outside Corner" : "Radius Outside Corners",
                Quantity = geometry.RadiusCornerCount,
                Unit = geometry.RadiusCornerCount == 1 ? "corner" : "corners",
                UnitRate = config.RadiusCornerRate,
                Amount = cornerAmount
            });
        }

        // 5. Cutouts: Sinks
        switch (layout.Cutouts.SinkType)
        {
            case SinkType.Undermount:
                result.LineItems.Add(new QuoteLineItem
                {
                    Category = "Cutouts",
                    Description = "Undermount Sink Cutout & Edge Polish",
                    Quantity = 1,
                    Unit = "cutout",
                    UnitRate = config.UndermountSinkRate,
                    Amount = config.UndermountSinkRate
                });
                break;
            case SinkType.DropIn:
                result.LineItems.Add(new QuoteLineItem
                {
                    Category = "Cutouts",
                    Description = "Drop-in Sink Cutout",
                    Quantity = 1,
                    Unit = "cutout",
                    UnitRate = config.DropInSinkRate,
                    Amount = config.DropInSinkRate
                });
                break;
            case SinkType.None:
                break;
            default:
                throw new ArgumentException($"Invalid sink type '{layout.Cutouts.SinkType}'. Valid options: None, Undermount, DropIn.");
        }

        // Faucet Holes: only charged when a sink is present (1st included free, additional holes charged)
        bool hasSink = layout.Cutouts.SinkType != SinkType.None;
        if (hasSink && layout.Cutouts.FaucetHoles > 1)
        {
            int extraHoles = layout.Cutouts.FaucetHoles - 1;
            decimal faucetAmount = Math.Round((decimal)extraHoles * config.AdditionalFaucetHoleRate, 2, MidpointRounding.AwayFromZero);
            result.LineItems.Add(new QuoteLineItem
            {
                Category = "Cutouts",
                Description = extraHoles == 1 ? "Additional Faucet Hole Core Drilling" : "Additional Faucet Holes Core Drilling",
                Quantity = extraHoles,
                Unit = extraHoles == 1 ? "hole" : "holes",
                UnitRate = config.AdditionalFaucetHoleRate,
                Amount = faucetAmount
            });
        }

        // Cooktop Cutout ($125 sample rate)
        if (layout.Cutouts.HasCooktop)
        {
            result.LineItems.Add(new QuoteLineItem
            {
                Category = "Cutouts",
                Description = "Cooktop Cutout",
                Quantity = 1,
                Unit = "cutout",
                UnitRate = config.CooktopCutoutRate,
                Amount = config.CooktopCutoutRate
            });
        }

        // 6. Subtotal = sum of line items
        result.Subtotal = result.LineItems.Sum(li => li.Amount);

        // 7. Minimum Charge (applied last, sample $650.00 floor)
        if (result.Subtotal < config.MinimumJobCharge)
        {
            result.MinimumAdjustment = config.MinimumJobCharge - result.Subtotal;
            result.Total = config.MinimumJobCharge;
        }
        else
        {
            result.MinimumAdjustment = 0.00m;
            result.Total = result.Subtotal;
        }

        // Snapshot rates used
        result.RatesUsed["MaterialRate"] = $"${materialRate:0.00}/sq ft";
        result.RatesUsed["EdgeProfileRate"] = $"${edgeRate:0.00}/ln ft ({edgeProfile})";
        result.RatesUsed["RadiusCornerRate"] = $"${config.RadiusCornerRate:0.00} each";
        result.RatesUsed["UndermountSinkRate"] = $"${config.UndermountSinkRate:0.00} each";
        result.RatesUsed["DropInSinkRate"] = $"${config.DropInSinkRate:0.00} each";
        result.RatesUsed["CooktopRate"] = $"${config.CooktopCutoutRate:0.00} each";
        result.RatesUsed["AdditionalFaucetRate"] = $"${config.AdditionalFaucetHoleRate:0.00} each";
        result.RatesUsed["BacksplashRate"] = $"${config.BacksplashRatePerLinearFoot:0.00}/ln ft";
        result.RatesUsed["MinimumJobCharge"] = $"${config.MinimumJobCharge:0.00}";

        return result;
    }

    private static (string Profile, decimal Rate) ResolveEdgeProfile(string profileName, QuotePricingConfig config)
    {
        foreach (var kvp in config.EdgeProfileRatesPerLinearFoot)
        {
            if (string.Equals(kvp.Key, profileName, StringComparison.OrdinalIgnoreCase))
                return (kvp.Key, kvp.Value);
        }

        throw new ArgumentException($"Unknown edge profile '{profileName}'. Available profiles: {string.Join(", ", config.EdgeProfileRatesPerLinearFoot.Keys)}.");
    }
}

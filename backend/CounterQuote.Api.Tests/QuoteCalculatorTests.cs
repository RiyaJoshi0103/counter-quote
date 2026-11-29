using CounterQuote.Api.Services;

namespace CounterQuote.Api.Tests;

public class QuoteCalculatorTests
{
    [Fact]
    public void Example1_Straight_Island_Subtotal_Matches_1880()
    {
        // Example 1: Rectangle Island 84" x 36", Quartz, Bevel edge, 4 radius corners, 1 undermount sink
        var layout = new CounterLayout
        {
            Shape = ShapeType.Rectangle,
            Dimensions = new CounterDimensions { Length = 84.0, Depth = 36.0 },
            EdgeProfile = "Bevel",
            Cutouts = new CutoutConfig { SinkType = "Undermount", FaucetHoles = 1, HasCooktop = false }
        };

        // All 4 edges are finished (island)
        layout.Edges = new List<EdgeConfig>
        {
            new() { Id = "rect-back", Type = EdgeType.Finished },
            new() { Id = "rect-right", Type = EdgeType.Finished },
            new() { Id = "rect-front", Type = EdgeType.Finished },
            new() { Id = "rect-left", Type = EdgeType.Finished }
        };

        // All 4 corners are radius
        layout.Corners = new List<CornerConfig>
        {
            new() { Id = "corner-tl", Type = CornerType.Radius },
            new() { Id = "corner-tr", Type = CornerType.Radius },
            new() { Id = "corner-br", Type = CornerType.Radius },
            new() { Id = "corner-bl", Type = CornerType.Radius }
        };

        var quote = QuoteCalculator.Calculate(layout, "Quartz");

        // Sq in: 84 * 36 = 3024. Sq ft: 3024 / 144 = 21.0 -> 21 sq ft.
        // Material: 21 * 65.00 = 1365.00
        // Edges: 240" / 12 = 20 ln ft * 12.00 = 240.00
        // Corners: 4 * 25.00 = 100.00
        // Sink: 175.00
        // Subtotal: 1365 + 240 + 100 + 175 = 1880.00
        Assert.Equal(21, quote.Geometry.TotalSquareFeet);
        Assert.Equal(1880.00m, quote.Subtotal);
        Assert.Equal(1880.00m, quote.Total);
    }

    [Fact]
    public void Example2_L_Shape_Subtotal_Matches_1590()
    {
        // Example 2: L-Shape 108" main back wall, 72" return left wall, 25.5" depths, Granite, Eased edge, 0 radius corners, 1 undermount sink, 2 faucet holes (1 extra)
        var layout = new CounterLayout
        {
            Shape = ShapeType.LShape,
            Dimensions = new CounterDimensions
            {
                MainLength = 108.0,
                MainDepth = 25.5,
                ReturnLength = 72.0,
                ReturnDepth = 25.5
            },
            EdgeProfile = "Eased",
            Cutouts = new CutoutConfig { SinkType = "Undermount", FaucetHoles = 2, HasCooktop = false }
        };

        // Edges: back and return back wall are Wall edges; others are Finished
        layout.Edges = new List<EdgeConfig>
        {
            new() { Id = "l-back", Type = EdgeType.Wall },
            new() { Id = "l-main-end", Type = EdgeType.Finished },
            new() { Id = "l-main-inside", Type = EdgeType.Finished },
            new() { Id = "l-return-inside", Type = EdgeType.Finished },
            new() { Id = "l-return-end", Type = EdgeType.Finished },
            new() { Id = "l-left-wall", Type = EdgeType.Wall }
        };

        var quote = QuoteCalculator.Calculate(layout, "Granite");

        // Sq in: 108 * 25.5 + (72 - 25.5) * 25.5 = 2754 + 1185.75 = 3939.75.
        // Sq ft: 3939.75 / 144 = 27.359... -> ceiling is 28 sq ft.
        // Material: 28 * 50.00 = 1400.00
        // Edges: 180" / 12 = 15 ln ft * 0.00 = 0.00
        // Corners: 0 radius = 0.00
        // Sink: 175.00 + 1 extra faucet hole 15.00 = 190.00
        // Subtotal: 1400 + 0 + 0 + 190 = 1590.00
        Assert.Equal(28, quote.Geometry.TotalSquareFeet);
        Assert.Equal(1590.00m, quote.Subtotal);
        Assert.Equal(1590.00m, quote.Total);
    }

    [Fact]
    public void Example3_U_Shape_Subtotal_Matches_5125_83()
    {
        // Example 3: U-Shape Left: 96" x 25", Back: 120" x 25", Right: 84" x 36", Marble, Ogee edge, 2 radius corners, 1 undermount sink, 1 cooktop
        var layout = new CounterLayout
        {
            Shape = ShapeType.UShape,
            Dimensions = new CounterDimensions
            {
                LeftLength = 96.0,
                LeftDepth = 25.0,
                BackLength = 120.0,
                BackDepth = 25.0,
                RightLength = 84.0,
                RightDepth = 36.0
            },
            EdgeProfile = "Ogee",
            Cutouts = new CutoutConfig { SinkType = "Undermount", FaucetHoles = 1, HasCooktop = true }
        };

        // Left outer (96") and Back outer (120") against walls; Right outer (84" peninsula) and all inside edges finished
        layout.Edges = new List<EdgeConfig>
        {
            new() { Id = "u-back", Type = EdgeType.Wall },
            new() { Id = "u-right-outer", Type = EdgeType.Finished },
            new() { Id = "u-right-end", Type = EdgeType.Finished },
            new() { Id = "u-right-inner", Type = EdgeType.Finished },
            new() { Id = "u-back-inner", Type = EdgeType.Finished },
            new() { Id = "u-left-inner", Type = EdgeType.Finished },
            new() { Id = "u-left-end", Type = EdgeType.Finished },
            new() { Id = "u-left-outer", Type = EdgeType.Wall }
        };

        // 2 outside corners on peninsula are radius
        layout.Corners = new List<CornerConfig>
        {
            new() { Id = "u-corner-right-far", Type = CornerType.Radius },
            new() { Id = "u-corner-right-near", Type = CornerType.Radius }
        };

        var quote = QuoteCalculator.Calculate(layout, "Marble");

        // Sq in: 120 * 25 + (96 - 25) * 25 + (84 - 25) * 36 = 3000 + 1775 + 2124 = 6899 sq in.
        // Sq ft: 6899 / 144 = 47.9097... -> ceiling is 48 sq ft.
        // Material: 48 * 85.00 = 4080.00
        // Edges: 334" / 12 = 27.8333... ln ft. Unrounded linear feet * 25 = 695.8333... -> 695.83
        // Corners: 2 * 25.00 = 50.00
        // Sink: 175.00
        // Cooktop: 125.00
        // Subtotal: 4080.00 + 695.83 + 50.00 + 300.00 = 5125.83
        Assert.Equal(48, quote.Geometry.TotalSquareFeet);
        Assert.Equal(5125.83m, quote.Subtotal);
        Assert.Equal(5125.83m, quote.Total);
    }

    [Fact]
    public void Minimum_Charge_Applies_When_Subtotal_Below_650()
    {
        // Small 24" x 24" granite counter with standard eased edge:
        // Area = 576 sq in / 144 = 4 sq ft * $50 = $200.00.
        // Subtotal $200.00 is below $650.00 minimum. Total must be $650.00.
        var layout = new CounterLayout
        {
            Shape = ShapeType.Rectangle,
            Dimensions = new CounterDimensions { Length = 24.0, Depth = 24.0 },
            EdgeProfile = "Eased"
        };

        var quote = QuoteCalculator.Calculate(layout, "Granite");

        Assert.Equal(200.00m, quote.Subtotal);
        Assert.Equal(450.00m, quote.MinimumAdjustment);
        Assert.Equal(650.00m, quote.Total);
    }

    [Theory]
    [InlineData(0, 25)]
    [InlineData(25, -5)]
    [InlineData(5, 5)] // Below 12" min
    public void Rectangle_Invalid_Dimensions_Throw_ArgumentException(double length, double depth)
    {
        var layout = new CounterLayout
        {
            Shape = ShapeType.Rectangle,
            Dimensions = new CounterDimensions { Length = length, Depth = depth }
        };

        Assert.Throws<ArgumentException>(() => QuoteCalculator.Calculate(layout, "Granite"));
    }

    [Fact]
    public void UShape_Impossible_Dimensions_Throw_ArgumentException()
    {
        // BackLength (50) is less than combined left depth (30) + right depth (30) = 60
        var layout = new CounterLayout
        {
            Shape = ShapeType.UShape,
            Dimensions = new CounterDimensions
            {
                BackLength = 50.0,
                LeftDepth = 30.0,
                RightDepth = 30.0,
                LeftLength = 60.0,
                RightLength = 60.0,
                BackDepth = 25.0
            }
        };

        Assert.Throws<ArgumentException>(() => QuoteCalculator.Calculate(layout, "Quartz"));
    }

    [Fact]
    public void Slab_Seam_Warning_Triggered_When_Piece_Exceeds_120x55()
    {
        var layout = new CounterLayout
        {
            Shape = ShapeType.Rectangle,
            Dimensions = new CounterDimensions { Length = 132.0, Depth = 36.0 }
        };

        var quote = QuoteCalculator.Calculate(layout, "Quartz");

        Assert.Contains(quote.Warnings, w => w.Contains("exceeds standard slab size (120\" x 55\")"));
    }

    [Fact]
    public void Backsplash_Adds_To_Subtotal_On_Wall_Edges()
    {
        var layout = new CounterLayout
        {
            Shape = ShapeType.Rectangle,
            Dimensions = new CounterDimensions { Length = 60.0, Depth = 25.0 },
            EdgeProfile = "Eased"
        };
        // Back edge (60") is Wall with Backsplash (60" = 5 ft @ $18 = $90.00)
        layout.Edges = new List<EdgeConfig>
        {
            new() { Id = "rect-back", Type = EdgeType.Wall, HasBacksplash = true }
        };

        var quote = QuoteCalculator.Calculate(layout, "Granite");
        var backsplashItem = Assert.Single(quote.LineItems, li => li.Category == "Backsplash");
        Assert.Equal(90.00m, backsplashItem.Amount);
    }

    [Fact]
    public void Unknown_Material_Throws_ArgumentException()
    {
        var layout = new CounterLayout
        {
            Shape = ShapeType.Rectangle,
            Dimensions = new CounterDimensions { Length = 60, Depth = 25 }
        };

        Assert.Throws<ArgumentException>(() => QuoteCalculator.Calculate(layout, "Obsidian"));
    }

    [Fact]
    public void Unknown_EdgeProfile_Throws_ArgumentException()
    {
        var layout = new CounterLayout
        {
            Shape = ShapeType.Rectangle,
            Dimensions = new CounterDimensions { Length = 60, Depth = 25 },
            EdgeProfile = "ChiseledEdge"
        };

        Assert.Throws<ArgumentException>(() => QuoteCalculator.Calculate(layout, "Granite"));
    }

    [Fact]
    public void Faucet_Holes_Are_Not_Charged_When_SinkType_Is_None()
    {
        var layout = new CounterLayout
        {
            Shape = ShapeType.Rectangle,
            Dimensions = new CounterDimensions { Length = 60, Depth = 25 },
            EdgeProfile = "Eased",
            Cutouts = new CutoutConfig { SinkType = "None", FaucetHoles = 4 }
        };

        var quote = QuoteCalculator.Calculate(layout, "Granite");

        // Faucet holes should not appear in LineItems when there is no sink
        Assert.DoesNotContain(quote.LineItems, li => li.Description.Contains("Faucet"));
    }

    [Theory]
    [InlineData(10, 25.5, 72, 25.5)]  // Main length below 24"
    [InlineData(72, 8, 72, 25.5)]   // Depth below 12"
    [InlineData(50, 25.5, 72, 48)]   // Main length (50) < Return depth (48) + 6
    public void LShape_Invalid_Dimensions_Throw_ArgumentException(double mainL, double mainD, double returnL, double returnD)
    {
        var layout = new CounterLayout
        {
            Shape = ShapeType.LShape,
            Dimensions = new CounterDimensions
            {
                MainLength = mainL,
                MainDepth = mainD,
                ReturnLength = returnL,
                ReturnDepth = returnD
            }
        };

        Assert.Throws<ArgumentException>(() => QuoteCalculator.Calculate(layout, "Quartz"));
    }
}

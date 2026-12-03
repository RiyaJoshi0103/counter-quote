using CounterQuote.Api.Services;

namespace CounterQuote.Api.Tests;

public class CounterGeometryTests
{
    [Fact]
    public void Exact_TotalSquareInches_For_Rectangle_LShape_And_UShape()
    {
        // Rectangle: 84" x 36"
        // Hand-calc: 84 * 36 = 3024 sq in (3024 / 144 = 21 sq ft)
        var rect = new CounterLayout
        {
            Shape = ShapeType.Rectangle,
            Dimensions = new CounterDimensions { Length = 84.0, Depth = 36.0 }
        };
        var rectEval = rect.Evaluate();
        Assert.Equal(3024.0, rectEval.TotalSquareInches);
        Assert.Equal(21, rectEval.TotalSquareFeet);

        // L-Shape: Main 100" x 25.5", Return 70" x 30"
        // Hand-calc:
        //   Main leg = 100 * 25.5 = 2550 sq in
        //   Return leg (excluding corner overlap) = (70 - 25.5) * 30 = 44.5 * 30 = 1335 sq in
        //   Total = 2550 + 1335 = 3885 sq in
        var lShape = new CounterLayout
        {
            Shape = ShapeType.LShape,
            Dimensions = new CounterDimensions
            {
                MainLength = 100.0,
                MainDepth = 25.5,
                ReturnLength = 70.0,
                ReturnDepth = 30.0
            }
        };
        var lEval = lShape.Evaluate();
        Assert.Equal(3885.0, lEval.TotalSquareInches);

        // U-Shape: Left 90" x 24", Back 110" x 26", Right 80" x 30"
        // Hand-calc:
        //   Back leg = 110 * 26 = 2860 sq in
        //   Left leg (excluding back corner) = (90 - 26) * 24 = 64 * 24 = 1536 sq in
        //   Right leg (excluding back corner) = (80 - 26) * 30 = 54 * 30 = 1620 sq in
        //   Total = 2860 + 1536 + 1620 = 6016 sq in
        var uShape = new CounterLayout
        {
            Shape = ShapeType.UShape,
            Dimensions = new CounterDimensions
            {
                LeftLength = 90.0,
                LeftDepth = 24.0,
                BackLength = 110.0,
                BackDepth = 26.0,
                RightLength = 80.0,
                RightDepth = 30.0
            }
        };
        var uEval = uShape.Evaluate();
        Assert.Equal(6016.0, uEval.TotalSquareInches);
    }

    [Fact]
    public void Corner_Counts_And_Inside_Corners_Are_Never_Priced_As_Radius()
    {
        // Rectangle: 4 outside, 0 inside
        var rectEval = new CounterLayout { Shape = ShapeType.Rectangle }.Evaluate();
        Assert.Equal(4, rectEval.Corners.Count(c => c.IsOutside));
        Assert.Equal(0, rectEval.Corners.Count(c => !c.IsOutside));

        // L-Shape: 5 outside, 1 inside — attempt to force inside corner to Radius
        var lLayout = new CounterLayout
        {
            Shape = ShapeType.LShape,
            Corners = new List<CornerConfig>
            {
                new() { Id = "l-corner-inside", Type = CornerType.Radius }
            }
        };
        var lQuote = QuoteCalculator.Calculate(lLayout, "Granite");
        Assert.Equal(5, lQuote.Geometry.Corners.Count(c => c.IsOutside));
        Assert.Equal(1, lQuote.Geometry.Corners.Count(c => !c.IsOutside));
        Assert.Equal(CornerType.Square, lQuote.Geometry.Corners.Single(c => !c.IsOutside).Type);
        Assert.Equal(0, lQuote.Geometry.RadiusCornerCount);
        Assert.DoesNotContain(lQuote.LineItems, li => li.Category == "Corners");

        // U-Shape: 6 outside, 2 inside — attempt to force both inside corners to Radius
        var uLayout = new CounterLayout
        {
            Shape = ShapeType.UShape,
            Corners = new List<CornerConfig>
            {
                new() { Id = "u-corner-inside-right", Type = CornerType.Radius },
                new() { Id = "u-corner-inside-left", Type = CornerType.Radius }
            }
        };
        var uQuote = QuoteCalculator.Calculate(uLayout, "Granite");
        Assert.Equal(6, uQuote.Geometry.Corners.Count(c => c.IsOutside));
        Assert.Equal(2, uQuote.Geometry.Corners.Count(c => !c.IsOutside));
        Assert.All(uQuote.Geometry.Corners.Where(c => !c.IsOutside), c => Assert.Equal(CornerType.Square, c.Type));
        Assert.Equal(0, uQuote.Geometry.RadiusCornerCount);
        Assert.DoesNotContain(uQuote.LineItems, li => li.Category == "Corners");
    }

    [Theory]
    [InlineData(108, 25.5, 72, 25.5)]
    [InlineData(60, 18, 48, 20)]
    [InlineData(36, 12, 30, 12)] // tight dimensions
    public void LShape_Cutouts_Stay_Inside_Polygon_And_Do_Not_Overlap(
        double mainL, double mainD, double returnL, double returnD)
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
            },
            Cutouts = new CutoutConfig { SinkType = SinkType.Undermount, FaucetHoles = 1, HasCooktop = true }
        };

        var eval = layout.Evaluate();
        Assert.NotNull(eval.SinkPlacement);
        Assert.NotNull(eval.CooktopPlacement);

        AssertRectInsidePolygon(eval.SinkPlacement!, eval.PolygonPoints);
        AssertRectInsidePolygon(eval.CooktopPlacement!, eval.PolygonPoints);
        AssertRectsDoNotOverlap(eval.SinkPlacement!, eval.CooktopPlacement!);
    }

    [Theory]
    [InlineData(96, 25, 120, 25, 84, 36)]
    [InlineData(72, 20, 80, 22, 60, 24)]
    [InlineData(42, 12, 48, 12, 36, 12)] // tight dimensions
    public void UShape_Cutouts_Stay_Inside_Polygon_And_Do_Not_Overlap(
        double leftL, double leftD, double backL, double backD, double rightL, double rightD)
    {
        var layout = new CounterLayout
        {
            Shape = ShapeType.UShape,
            Dimensions = new CounterDimensions
            {
                LeftLength = leftL,
                LeftDepth = leftD,
                BackLength = backL,
                BackDepth = backD,
                RightLength = rightL,
                RightDepth = rightD
            },
            Cutouts = new CutoutConfig { SinkType = SinkType.DropIn, FaucetHoles = 2, HasCooktop = true }
        };

        var eval = layout.Evaluate();
        Assert.NotNull(eval.SinkPlacement);
        Assert.NotNull(eval.CooktopPlacement);

        AssertRectInsidePolygon(eval.SinkPlacement!, eval.PolygonPoints);
        AssertRectInsidePolygon(eval.CooktopPlacement!, eval.PolygonPoints);
        AssertRectsDoNotOverlap(eval.SinkPlacement!, eval.CooktopPlacement!);
    }

    [Fact]
    public void Slab_Warnings_Trigger_Above_120x55_And_Not_At_Exact_Threshold()
    {
        // Exactly at 120" x 55" threshold -> no warning
        var exactRect = new CounterLayout
        {
            Shape = ShapeType.Rectangle,
            Dimensions = new CounterDimensions { Length = 120.0, Depth = 55.0 }
        };
        Assert.Empty(exactRect.Evaluate().Warnings);

        // Exceeding 120" length -> warning
        var overLength = new CounterLayout
        {
            Shape = ShapeType.Rectangle,
            Dimensions = new CounterDimensions { Length = 120.5, Depth = 55.0 }
        };
        Assert.Single(overLength.Evaluate().Warnings);

        // Exceeding 55" width/depth -> warning
        var overWidth = new CounterLayout
        {
            Shape = ShapeType.Rectangle,
            Dimensions = new CounterDimensions { Length = 120.0, Depth = 55.5 }
        };
        Assert.Single(overWidth.Evaluate().Warnings);

        // L-Shape where main leg is exactly 120" x 25.5" and return leg is (145.5 - 25.5) = 120" x 55" -> no warning
        var exactL = new CounterLayout
        {
            Shape = ShapeType.LShape,
            Dimensions = new CounterDimensions
            {
                MainLength = 120.0,
                MainDepth = 25.5,
                ReturnLength = 145.5,
                ReturnDepth = 55.0
            }
        };
        Assert.Empty(exactL.Evaluate().Warnings);

        // L-Shape return leg becomes 121" x 55" -> warning on Return Leg
        var overL = new CounterLayout
        {
            Shape = ShapeType.LShape,
            Dimensions = new CounterDimensions
            {
                MainLength = 120.0,
                MainDepth = 25.5,
                ReturnLength = 146.5,
                ReturnDepth = 55.0
            }
        };
        Assert.Contains(overL.Evaluate().Warnings, w => w.Contains("Return Leg"));
    }

    private static void AssertRectInsidePolygon(CutoutPlacement rect, List<Point2D> polygon)
    {
        double halfW = rect.W / 2.0;
        double halfH = rect.H / 2.0;
        var samplePoints = new[]
        {
            new Point2D(rect.X, rect.Y),
            new Point2D(rect.X - halfW, rect.Y - halfH),
            new Point2D(rect.X + halfW, rect.Y - halfH),
            new Point2D(rect.X + halfW, rect.Y + halfH),
            new Point2D(rect.X - halfW, rect.Y + halfH)
        };

        foreach (var pt in samplePoints)
        {
            Assert.True(IsPointStrictlyInsideOrthogonalPolygon(pt, polygon),
                $"Point ({pt.X:0.##}, {pt.Y:0.##}) is outside the counter polygon.");
        }
    }

    private static void AssertRectsDoNotOverlap(CutoutPlacement a, CutoutPlacement b)
    {
        bool separatedX = (a.X + a.W / 2.0) <= (b.X - b.W / 2.0) || (b.X + b.W / 2.0) <= (a.X - a.W / 2.0);
        bool separatedY = (a.Y + a.H / 2.0) <= (b.Y - b.H / 2.0) || (b.Y + b.H / 2.0) <= (a.Y - a.H / 2.0);
        Assert.True(separatedX || separatedY, "Sink and cooktop cutouts overlap.");
    }

    private static bool IsPointStrictlyInsideOrthogonalPolygon(Point2D p, List<Point2D> polygon)
    {
        bool inside = false;
        int n = polygon.Count;
        for (int i = 0, j = n - 1; i < n; j = i++)
        {
            var pi = polygon[i];
            var pj = polygon[j];

            // Check if on boundary (should be strictly inside, not touching edge)
            if (Math.Abs(pi.X - pj.X) < 1e-9 && Math.Abs(p.X - pi.X) < 1e-9 &&
                p.Y >= Math.Min(pi.Y, pj.Y) - 1e-9 && p.Y <= Math.Max(pi.Y, pj.Y) + 1e-9)
            {
                return false;
            }
            if (Math.Abs(pi.Y - pj.Y) < 1e-9 && Math.Abs(p.Y - pi.Y) < 1e-9 &&
                p.X >= Math.Min(pi.X, pj.X) - 1e-9 && p.X <= Math.Max(pi.X, pj.X) + 1e-9)
            {
                return false;
            }

            bool intersect = ((pi.Y > p.Y) != (pj.Y > p.Y)) &&
                             (p.X < (pj.X - pi.X) * (p.Y - pi.Y) / (pj.Y - pi.Y) + pi.X);
            if (intersect)
                inside = !inside;
        }
        return inside;
    }
}

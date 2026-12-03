using System.Text.Json;
using System.Text.Json.Serialization;

namespace CounterQuote.Api.Services;

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum ShapeType
{
    Rectangle,
    LShape,
    UShape
}

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum EdgeType
{
    Finished,
    Wall,
    Joined
}

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum CornerType
{
    Square,
    Radius
}

[JsonConverter(typeof(SinkTypeJsonConverter))]
public enum SinkType
{
    None,
    Undermount,
    DropIn
}

public class SinkTypeJsonConverter : JsonConverter<SinkType>
{
    public override SinkType Read(ref Utf8JsonReader reader, Type typeToConvert, System.Text.Json.JsonSerializerOptions options)
    {
        if (reader.TokenType != JsonTokenType.String)
        {
            throw new JsonException("Invalid sink type. Valid options: None, Undermount, DropIn.");
        }

        string? value = reader.GetString();
        if (Enum.TryParse<SinkType>(value, ignoreCase: true, out var parsed) && Enum.IsDefined(parsed))
        {
            return parsed;
        }

        throw new JsonException($"Invalid sink type '{value}'. Valid options: None, Undermount, DropIn.");
    }

    public override void Write(Utf8JsonWriter writer, SinkType value, System.Text.Json.JsonSerializerOptions options)
    {
        writer.WriteStringValue(value.ToString());
    }
}

public class EdgeConfig
{
    public string Id { get; set; } = "";
    public string Label { get; set; } = "";
    public double LengthInches { get; set; }
    public EdgeType Type { get; set; } = EdgeType.Finished;
    public bool HasBacksplash { get; set; }
    public string? EdgeProfile { get; set; }
}

public class CornerConfig
{
    public string Id { get; set; } = "";
    public string Label { get; set; } = "";
    public bool IsOutside { get; set; } = true;
    public CornerType Type { get; set; } = CornerType.Square;
}

public class Point2D
{
    public double X { get; set; }
    public double Y { get; set; }

    public Point2D() { }
    public Point2D(double x, double y)
    {
        X = x;
        Y = y;
    }
}

public class CutoutConfig
{
    public SinkType SinkType { get; set; } = SinkType.None;
    public int FaucetHoles { get; set; } = 1;
    public bool HasCooktop { get; set; }
}

public class CounterDimensions
{
    // Rectangle
    public double Length { get; set; } = 72.0;
    public double Depth { get; set; } = 25.5;

    // L-Shape
    public double MainLength { get; set; } = 108.0;   // Back wall run
    public double MainDepth { get; set; } = 25.5;
    public double ReturnLength { get; set; } = 72.0;  // Left wall run
    public double ReturnDepth { get; set; } = 25.5;

    // U-Shape (Left, Back, Right outside dimensions)
    public double LeftLength { get; set; } = 96.0;    // Left outside run
    public double LeftDepth { get; set; } = 25.0;
    public double BackLength { get; set; } = 120.0;   // Back outside run
    public double BackDepth { get; set; } = 25.0;
    public double RightLength { get; set; } = 84.0;   // Right outside run
    public double RightDepth { get; set; } = 36.0;
}

public class CounterLayout
{
    [JsonConverter(typeof(JsonStringEnumConverter))]
    public ShapeType Shape { get; set; } = ShapeType.Rectangle;

    public CounterDimensions Dimensions { get; set; } = new();

    public string EdgeProfile { get; set; } = "Eased";

    public List<EdgeConfig> Edges { get; set; } = new();

    public List<CornerConfig> Corners { get; set; } = new();

    public CutoutConfig Cutouts { get; set; } = new();

    /// <summary>
    /// Validates dimensions and populates or normalizes edges, corners, and vertices.
    /// </summary>
    public EvaluatedGeometry Evaluate(QuotePricingConfig? config = null)
    {
        config ??= new QuotePricingConfig();
        if (Dimensions == null)
            throw new ArgumentException("Dimensions cannot be null.");
        if (Cutouts == null)
            throw new ArgumentException("Cutouts configuration cannot be null.");
        if (Edges == null)
            throw new ArgumentException("Edges list cannot be null.");
        if (Corners == null)
            throw new ArgumentException("Corners list cannot be null.");
        if (Edges.Any(e => e == null))
            throw new ArgumentException("Edge items cannot be null.");
        if (Corners.Any(c => c == null))
            throw new ArgumentException("Corner items cannot be null.");
        if (Edges.Any(e => string.IsNullOrWhiteSpace(e.Id)))
            throw new ArgumentException("Edge Id cannot be null or empty.");
        if (Corners.Any(c => string.IsNullOrWhiteSpace(c.Id)))
            throw new ArgumentException("Corner Id cannot be null or empty.");

        // Validate Cutouts
        if (!Enum.IsDefined(Cutouts.SinkType))
        {
            throw new ArgumentException($"Invalid sink type '{Cutouts.SinkType}'. Valid options: None, Undermount, DropIn.");
        }

        if (Cutouts.FaucetHoles < 1 || Cutouts.FaucetHoles > 6)
        {
            throw new ArgumentException("Faucet holes must be between 1 and 6.");
        }

        var evaluated = new EvaluatedGeometry();

        switch (Shape)
        {
            case ShapeType.Rectangle:
                EvaluateRectangle(evaluated, config);
                break;
            case ShapeType.LShape:
                EvaluateLShape(evaluated, config);
                break;
            case ShapeType.UShape:
                EvaluateUShape(evaluated, config);
                break;
            default:
                throw new ArgumentOutOfRangeException(nameof(Shape), $"Unsupported shape type {Shape}");
        }

        return evaluated;
    }

    private void EvaluateRectangle(EvaluatedGeometry eval, QuotePricingConfig config)
    {
        double l = Dimensions.Length;
        double d = Dimensions.Depth;

        if (l <= 0 || d <= 0)
            throw new ArgumentException("Rectangle dimensions must be strictly positive.");
        if (l < 12.0 || d < 12.0)
            throw new ArgumentException("Minimum dimension is 12 inches.");
        if (l > 360.0 || d > 360.0)
            throw new ArgumentException("Maximum dimension is 360 inches.");

        eval.TotalSquareInches = l * d;
        eval.TotalSquareFeet = (int)Math.Ceiling(eval.TotalSquareInches / 144.0);

        // Check slab size on the single piece
        CheckSlabSize("Rectangle counter", l, d, config, eval.Warnings);

        // Standard polygon vertices clockwise: TL -> TR -> BR -> BL
        eval.PolygonPoints.Add(new Point2D(0, 0));
        eval.PolygonPoints.Add(new Point2D(l, 0));
        eval.PolygonPoints.Add(new Point2D(l, d));
        eval.PolygonPoints.Add(new Point2D(0, d));

        // Define or sync 4 edges
        var defaultEdges = new List<EdgeConfig>
        {
            new() { Id = "rect-back", Label = "Back", LengthInches = l, Type = EdgeType.Finished },
            new() { Id = "rect-right", Label = "Right", LengthInches = d, Type = EdgeType.Finished },
            new() { Id = "rect-front", Label = "Front", LengthInches = l, Type = EdgeType.Finished },
            new() { Id = "rect-left", Label = "Left", LengthInches = d, Type = EdgeType.Finished }
        };
        eval.Edges = SyncEdges(defaultEdges, Edges);

        // Define or sync 4 outside corners
        var defaultCorners = new List<CornerConfig>
        {
            new() { Id = "corner-tl", Label = "Top-Left", IsOutside = true, Type = CornerType.Square },
            new() { Id = "corner-tr", Label = "Top-Right", IsOutside = true, Type = CornerType.Square },
            new() { Id = "corner-br", Label = "Bottom-Right", IsOutside = true, Type = CornerType.Square },
            new() { Id = "corner-bl", Label = "Bottom-Left", IsOutside = true, Type = CornerType.Square }
        };
        eval.Corners = SyncCorners(defaultCorners, Corners);

        bool hasSink = Cutouts.SinkType != SinkType.None;
        if (hasSink && Cutouts.HasCooktop)
        {
            eval.SinkPlacement = new CutoutPlacement(l * 0.28, d / 2.0, Math.Min(22.0, l * 0.3), Math.Min(14.0, d - 6.0));
            eval.CooktopPlacement = new CutoutPlacement(l * 0.72, d / 2.0, Math.Min(22.0, l * 0.3), Math.Min(15.0, d - 6.0));
        }
        else if (hasSink)
        {
            eval.SinkPlacement = new CutoutPlacement(l / 2.0, d / 2.0, Math.Min(26.0, l * 0.5), Math.Min(15.0, d - 6.0));
        }
        else if (Cutouts.HasCooktop)
        {
            eval.CooktopPlacement = new CutoutPlacement(l / 2.0, d / 2.0, Math.Min(26.0, l * 0.5), Math.Min(15.0, d - 6.0));
        }
    }

    private void EvaluateLShape(EvaluatedGeometry eval, QuotePricingConfig config)
    {
        double mainL = Dimensions.MainLength;     // Back wall
        double mainD = Dimensions.MainDepth;      // Main run depth
        double returnL = Dimensions.ReturnLength; // Left wall
        double returnD = Dimensions.ReturnDepth;  // Return run depth

        if (mainL <= 0 || mainD <= 0 || returnL <= 0 || returnD <= 0)
            throw new ArgumentException("L-shape dimensions must be strictly positive.");
        if (mainL < 24.0 || returnL < 24.0)
            throw new ArgumentException("L-shape run lengths must be at least 24 inches.");
        if (mainD < 12.0 || returnD < 12.0)
            throw new ArgumentException("L-shape depths must be at least 12 inches.");
        if (mainL > 360.0 || returnL > 360.0 || mainD > 120.0 || returnD > 120.0)
            throw new ArgumentException("Maximum dimension is 360 inches for length and 120 inches for depth.");
        if (mainL < returnD + 6.0)
            throw new ArgumentException($"Main length ({mainL}\") must be at least 6\" greater than return depth ({returnD}\").");
        if (returnL < mainD + 6.0)
            throw new ArgumentException($"Return length ({returnL}\") must be at least 6\" greater than main depth ({mainD}\").");

        // Area: Main run + Return run (without corner overlap)
        double mainArea = mainL * mainD;
        double returnArea = (returnL - mainD) * returnD;
        eval.TotalSquareInches = mainArea + returnArea;
        eval.TotalSquareFeet = (int)Math.Ceiling(eval.TotalSquareInches / 144.0);

        // Pieces slab check: Main leg piece and Return leg piece
        CheckSlabSize("L-Shape Main Leg", mainL, mainD, config, eval.Warnings);
        CheckSlabSize("L-Shape Return Leg", returnL - mainD, returnD, config, eval.Warnings);

        // Polygon vertices clockwise:
        // C1 (0,0) -> C2 (mainL, 0) -> C3 (mainL, mainD) -> C_inside (returnD, mainD) -> C4 (returnD, returnL) -> C5 (0, returnL)
        eval.PolygonPoints.Add(new Point2D(0, 0));
        eval.PolygonPoints.Add(new Point2D(mainL, 0));
        eval.PolygonPoints.Add(new Point2D(mainL, mainD));
        eval.PolygonPoints.Add(new Point2D(returnD, mainD));
        eval.PolygonPoints.Add(new Point2D(returnD, returnL));
        eval.PolygonPoints.Add(new Point2D(0, returnL));

        // 6 edges
        var defaultEdges = new List<EdgeConfig>
        {
            new() { Id = "l-back", Label = "Main Back", LengthInches = mainL, Type = EdgeType.Wall },
            new() { Id = "l-main-end", Label = "Main End", LengthInches = mainD, Type = EdgeType.Finished },
            new() { Id = "l-main-inside", Label = "Main Inside Front", LengthInches = mainL - returnD, Type = EdgeType.Finished },
            new() { Id = "l-return-inside", Label = "Return Inside Front", LengthInches = returnL - mainD, Type = EdgeType.Finished },
            new() { Id = "l-return-end", Label = "Return End", LengthInches = returnD, Type = EdgeType.Finished },
            new() { Id = "l-left-wall", Label = "Return Back Wall", LengthInches = returnL, Type = EdgeType.Wall }
        };
        eval.Edges = SyncEdges(defaultEdges, Edges);

        // 5 outside corners + 1 inside corner
        var defaultCorners = new List<CornerConfig>
        {
            new() { Id = "l-corner-outer-corner", Label = "Back-Left Corner", IsOutside = true, Type = CornerType.Square },
            new() { Id = "l-corner-main-far", Label = "Main Far Corner", IsOutside = true, Type = CornerType.Square },
            new() { Id = "l-corner-main-end", Label = "Main End Corner", IsOutside = true, Type = CornerType.Square },
            new() { Id = "l-corner-inside", Label = "Inside Seam Corner", IsOutside = false, Type = CornerType.Square },
            new() { Id = "l-corner-return-end", Label = "Return End Corner", IsOutside = true, Type = CornerType.Square },
            new() { Id = "l-corner-return-far", Label = "Return Far Corner", IsOutside = true, Type = CornerType.Square }
        };
        eval.Corners = SyncCorners(defaultCorners, Corners);

        if (Cutouts.SinkType != SinkType.None)
        {
            double availMain = mainL - returnD;
            eval.SinkPlacement = new CutoutPlacement(
                returnD + availMain * 0.5,
                mainD / 2.0,
                Math.Min(22.0, availMain * 0.55),
                Math.Min(14.0, mainD - 6.0));
        }

        if (Cutouts.HasCooktop)
        {
            double availReturn = returnL - mainD;
            eval.CooktopPlacement = new CutoutPlacement(
                returnD / 2.0,
                mainD + availReturn * 0.5,
                Math.Min(14.0, returnD - 6.0),
                Math.Min(22.0, availReturn * 0.55));
        }
    }

    private void EvaluateUShape(EvaluatedGeometry eval, QuotePricingConfig config)
    {
        double leftL = Dimensions.LeftLength;   // Left outside run
        double leftD = Dimensions.LeftDepth;
        double backL = Dimensions.BackLength;   // Back outside run
        double backD = Dimensions.BackDepth;
        double rightL = Dimensions.RightLength; // Right outside run
        double rightD = Dimensions.RightDepth;

        if (leftL <= 0 || leftD <= 0 || backL <= 0 || backD <= 0 || rightL <= 0 || rightD <= 0)
            throw new ArgumentException("U-shape dimensions must be strictly positive.");
        if (leftL < 24.0 || backL < 24.0 || rightL < 24.0)
            throw new ArgumentException("U-shape outside run lengths must be at least 24 inches.");
        if (leftD < 12.0 || backD < 12.0 || rightD < 12.0)
            throw new ArgumentException("U-shape run depths must be at least 12 inches.");
        if (leftL > 360.0 || backL > 360.0 || rightL > 360.0 || leftD > 120.0 || backD > 120.0 || rightD > 120.0)
            throw new ArgumentException("Maximum dimension is 360 inches for length and 120 inches for depth.");
        if (leftL < backD + 6.0)
            throw new ArgumentException($"Left length ({leftL}\") must be at least 6\" greater than back depth ({backD}\").");
        if (rightL < backD + 6.0)
            throw new ArgumentException($"Right length ({rightL}\") must be at least 6\" greater than back depth ({backD}\").");
        if (backL < (leftD + rightD + 12.0))
            throw new ArgumentException($"Back length ({backL}\") must be at least 12\" wider than combined left depth ({leftD}\") and right depth ({rightD}\") to allow inner opening space.");

        // Area: Back run + Left run (without corner overlap) + Right run (without corner overlap)
        double backArea = backL * backD;
        double leftArea = (leftL - backD) * leftD;
        double rightArea = (rightL - backD) * rightD;
        eval.TotalSquareInches = backArea + leftArea + rightArea;
        eval.TotalSquareFeet = (int)Math.Ceiling(eval.TotalSquareInches / 144.0);

        // Pieces slab check: Left leg, Center back leg, Right leg
        CheckSlabSize("U-Shape Left Leg", leftL - backD, leftD, config, eval.Warnings);
        CheckSlabSize("U-Shape Back Leg", backL, backD, config, eval.Warnings);
        CheckSlabSize("U-Shape Right Leg", rightL - backD, rightD, config, eval.Warnings);

        // Polygon vertices clockwise:
        // C1 (0,0) -> C2 (backL, 0) -> C3 (backL, rightL) -> C4 (backL - rightD, rightL) ->
        // C_inside_right (backL - rightD, backD) -> C_inside_left (leftD, backD) ->
        // C5 (leftD, leftL) -> C6 (0, leftL)
        eval.PolygonPoints.Add(new Point2D(0, 0));
        eval.PolygonPoints.Add(new Point2D(backL, 0));
        eval.PolygonPoints.Add(new Point2D(backL, rightL));
        eval.PolygonPoints.Add(new Point2D(backL - rightD, rightL));
        eval.PolygonPoints.Add(new Point2D(backL - rightD, backD));
        eval.PolygonPoints.Add(new Point2D(leftD, backD));
        eval.PolygonPoints.Add(new Point2D(leftD, leftL));
        eval.PolygonPoints.Add(new Point2D(0, leftL));

        // 8 edges
        var defaultEdges = new List<EdgeConfig>
        {
            new() { Id = "u-back", Label = "Back Outer", LengthInches = backL, Type = EdgeType.Wall },
            new() { Id = "u-right-outer", Label = "Right Outer", LengthInches = rightL, Type = EdgeType.Finished },
            new() { Id = "u-right-end", Label = "Right End", LengthInches = rightD, Type = EdgeType.Finished },
            new() { Id = "u-right-inner", Label = "Right Inner", LengthInches = rightL - backD, Type = EdgeType.Finished },
            new() { Id = "u-back-inner", Label = "Back Center Inner", LengthInches = backL - leftD - rightD, Type = EdgeType.Finished },
            new() { Id = "u-left-inner", Label = "Left Inner", LengthInches = leftL - backD, Type = EdgeType.Finished },
            new() { Id = "u-left-end", Label = "Left End", LengthInches = leftD, Type = EdgeType.Finished },
            new() { Id = "u-left-outer", Label = "Left Outer", LengthInches = leftL, Type = EdgeType.Wall }
        };
        eval.Edges = SyncEdges(defaultEdges, Edges);

        // 6 outside corners + 2 inside corners
        var defaultCorners = new List<CornerConfig>
        {
            new() { Id = "u-corner-tl", Label = "Back-Left Outer", IsOutside = true, Type = CornerType.Square },
            new() { Id = "u-corner-tr", Label = "Back-Right Outer", IsOutside = true, Type = CornerType.Square },
            new() { Id = "u-corner-right-far", Label = "Right End Outer", IsOutside = true, Type = CornerType.Square },
            new() { Id = "u-corner-right-near", Label = "Right End Inner", IsOutside = true, Type = CornerType.Square },
            new() { Id = "u-corner-inside-right", Label = "Inside Right", IsOutside = false, Type = CornerType.Square },
            new() { Id = "u-corner-inside-left", Label = "Inside Left", IsOutside = false, Type = CornerType.Square },
            new() { Id = "u-corner-left-near", Label = "Left End Inner", IsOutside = true, Type = CornerType.Square },
            new() { Id = "u-corner-left-far", Label = "Left End Outer", IsOutside = true, Type = CornerType.Square }
        };
        eval.Corners = SyncCorners(defaultCorners, Corners);

        if (Cutouts.SinkType != SinkType.None)
        {
            double availCenter = backL - leftD - rightD;
            eval.SinkPlacement = new CutoutPlacement(
                backL / 2.0,
                backD / 2.0,
                Math.Min(22.0, Math.Max(14.0, availCenter * 0.55)),
                Math.Min(14.0, backD - 6.0));
        }

        if (Cutouts.HasCooktop)
        {
            double availLeft = leftL - backD;
            eval.CooktopPlacement = new CutoutPlacement(
                leftD / 2.0,
                backD + availLeft * 0.5,
                Math.Min(14.0, leftD - 7.0),
                Math.Min(22.0, availLeft * 0.55));
        }
    }

    private static void CheckSlabSize(string pieceName, double length, double width, QuotePricingConfig config, List<string> warnings)
    {
        double maxDim = Math.Max(length, width);
        double minDim = Math.Min(length, width);

        if (maxDim > config.SlabMaxLengthInches || minDim > config.SlabMaxWidthInches)
        {
            warnings.Add($"{pieceName} ({maxDim:0.#}\" x {minDim:0.#}\") exceeds standard slab size ({config.SlabMaxLengthInches}\" x {config.SlabMaxWidthInches}\"). A seam may be required.");
        }
    }

    private static List<EdgeConfig> SyncEdges(List<EdgeConfig> defaultEdges, List<EdgeConfig> userEdges)
    {
        var result = new List<EdgeConfig>();
        var userMap = userEdges.ToDictionary(e => e.Id, e => e);

        foreach (var def in defaultEdges)
        {
            if (userMap.TryGetValue(def.Id, out var existing))
            {
                // Preserve user choice of Type, HasBacksplash, and optional EdgeProfile override; keep computed length
                result.Add(new EdgeConfig
                {
                    Id = def.Id,
                    Label = def.Label,
                    LengthInches = def.LengthInches,
                    Type = existing.Type,
                    HasBacksplash = existing.Type == EdgeType.Wall && existing.HasBacksplash,
                    EdgeProfile = existing.Type == EdgeType.Finished && !string.IsNullOrWhiteSpace(existing.EdgeProfile)
                        ? existing.EdgeProfile
                        : null
                });
            }
            else
            {
                result.Add(def);
            }
        }
        return result;
    }

    private static List<CornerConfig> SyncCorners(List<CornerConfig> defaultCorners, List<CornerConfig> userCorners)
    {
        var result = new List<CornerConfig>();
        var userMap = userCorners.ToDictionary(c => c.Id, c => c);

        foreach (var def in defaultCorners)
        {
            if (userMap.TryGetValue(def.Id, out var existing))
            {
                // Inside corners cannot be outside radius
                var cornerType = def.IsOutside ? existing.Type : CornerType.Square;
                result.Add(new CornerConfig
                {
                    Id = def.Id,
                    Label = def.Label,
                    IsOutside = def.IsOutside,
                    Type = cornerType
                });
            }
            else
            {
                result.Add(def);
            }
        }
        return result;
    }
}

public class CutoutPlacement
{
    public double X { get; set; }
    public double Y { get; set; }
    public double W { get; set; }
    public double H { get; set; }

    public CutoutPlacement() { }
    public CutoutPlacement(double x, double y, double w, double h)
    {
        X = x;
        Y = y;
        W = w;
        H = h;
    }
}

public class EvaluatedGeometry
{
    public double TotalSquareInches { get; set; }
    public int TotalSquareFeet { get; set; } // Rounded UP to whole sq ft
    public List<Point2D> PolygonPoints { get; set; } = new();
    public List<EdgeConfig> Edges { get; set; } = new();
    public List<CornerConfig> Corners { get; set; } = new();
    public List<string> Warnings { get; set; } = new();
    public CutoutPlacement? SinkPlacement { get; set; }
    public CutoutPlacement? CooktopPlacement { get; set; }

    public double FinishedEdgeInches => Edges
        .Where(e => e.Type == EdgeType.Finished)
        .Sum(e => e.LengthInches);

    public double BacksplashInches => Edges
        .Where(e => e.Type == EdgeType.Wall && e.HasBacksplash)
        .Sum(e => e.LengthInches);

    public int RadiusCornerCount => Corners
        .Count(c => c.IsOutside && c.Type == CornerType.Radius);
}

# Answers

- **Name:** Riya Joshi
- **Email** (the one you applied with): riya1325@gmail.com
- **Phone** (optional): 6395060308

A few sentences each is plenty.

## 1. What did you need to research, and how did you do it?

I researched residential countertop fabrication conventions and standard kitchen clearances:
- **24" base cabinets & 25.5" depth**: Standard 24" cabinets need a 1.5" front overhang, so I set `25.5"` as the default depth for Rectangle and L-Shape counters.
- **120" × 55" slab handling limits**: Continuous runs exceeding 120" length or 55" depth typically require a seam, which drove the per-leg slab threshold check (`120" × 55"`) that displays a seam warning banner without blocking the quote.
- **Industry terminology**: Reviewed the Natural Stone Institute ([naturalstoneinstitute.org](https://www.naturalstoneinstitute.org)) and International Surface Fabricators Association ([isfanow.org](https://www.isfanow.org)) to separate `Finished`, `Wall`, and `Joined` edges, limit 4" backsplashes to wall edges, and keep inside corners square. I assumed undermount costs more because the cut edge is exposed and must be polished.
- **Sample pricing note**: The per-sq-ft material rates, edge/corner/cutout rates, and `$650` minimum in `QuotePricingConfig.cs` are my working sample assumptions to demonstrate the model, not real shop prices.

## 2. How did you decide what to charge for, and how?

These are the quoting decisions I chose and why (using configurable sample rates):
- **Material ($/sq ft) — net area rounded up**: Sum of polygon square inches ÷ 144, rounded **up** to the nearest whole square foot so material isn't under-quoted on fractional feet. I charged net area rather than full-slab yield for this tool's scope and flagged that trade-off for an industry expert in Q4.
- **Edge Profiling ($/ln ft) — unrounded finished runs**: Applied only to `Finished` edges (supporting optional per-edge profile overrides) using unrounded linear feet × rate so customers aren't overcharged by rounding linear footage up; `Wall` and `Joined` edges incur `$0` profiling.
- **Backsplash ($/ln ft)**: Optional 4" backsplash (`$18/ln ft` sample rate) restricted to `Wall` edges.
- **Outside Corners ($/each)**: Outside corners can be `Square` (`$0`) or `Radius` (`$25` sample rate). Inside corners are joints/seams and are forced to remain `Square` so they are never priced as radius work.
- **Cutouts & Faucet Logic**: Undermount sink (`$175`), Drop-in sink (`$90`), Cooktop (`$125`), with strict validation rejecting unrecognized sink types. Faucet holes include 1 with a sink and add `$15` per extra hole; selecting `None` for the sink forces faucet charges to `$0` so orphaned holes are never billed.
- **Minimum Applied Last ($650 sample floor)**: Applied after summing all line items rather than as a base fee, so small-job charges (edges, cutouts) don't unfairly stack on top of the floor.
- **Untrusted Client**: The server recalculates all totals in C# (`QuoteCalculator.cs`) and never trusts client-submitted totals.

## 3. How did you use AI? Where did it help, and how did you lead it?

- **Where AI helped**: Scaffolding coordinate math for 2D polygon vertices across Rectangle, L-Shape, and U-Shape contours, generating xUnit test suites, and setting up React Query caching.
- **How I led it**: Directed architectural fixes with strict constraints: unifying camelCase JSON with string enums globally, enforcing outward SVG normal vectors (`(dy / len, -dx / len)`) so dimension badges sit outside the counter, ensuring cutouts sit cleanly inside counter legs without overlap, using functional React state updates to preserve rapid user clicks, and keeping previous preview data while typing.
- **What I caught that AI got wrong and how I fixed it**:
  - *Dropped CSS & 390px overlap*: Caught stripped header/button/card styles and colliding U-shape inner labels at `390px`; restored base styles, stacked grids below `480px`, and staggered labels in `CounterCanvas.tsx`.
  - *L/U-Shape reopening as Rectangle*: Early PascalCase JSON and numeric enums caused saved L/U jobs to reopen as `Rectangle`; unified camelCase + `JsonStringEnumConverter` with `Bug1`–`Bug3` tests.
  - *Loose `SinkType` validation*: Typos like `"Undermont"` skipped sink charges while billing faucet holes; added a `SinkType` enum + `SinkTypeJsonConverter` ahead of `JsonStringEnumConverter` to return HTTP 400.

## 4. What would you ask an industry expert to check or improve this?

1. **Slab Yield vs Net Area**: Do fabricators charge customers for the full slab (including offcut remnants) or only net square footage?
2. **Seam Placement**: Where are seams preferred on L and U layouts (e.g. at the inside corner 45° miter, or centered on the sink cutout)?
3. **Overhang Support**: At what overhang depth (e.g. >10"-12" on bar tops) are steel corbels or sub-top plywood supports required and priced?
4. **Appliance Clearances**: What minimum bridge clearance is required between the front edge and the sink cutout, and between sink and cooktop?

## 5. What did you leave out, and what would you work on next?

**Left out for take-home scope:**
- Slab nesting & waste optimization (arranging cuts onto 120"x55" slabs).
- Seam fabrication & joining labor charges.
- Digital laser templating, delivery, and on-site installation labor.
- Sales tax calculation.
- Non-90° angles, diagonal clipped corners, and sink bumpouts.

**What I would work on next (ordered by business value):**
- Interactive seam placement and slab yield/nesting across runs exceeding the 120" × 55" slab thresholds (biggest impact on real material cost and quoting accuracy).
- Custom cutout positioning and dimensioning with front-edge/bridge clearance checks.
- PDF quote generation and export.

## How to run it

### Prerequisites
- [.NET 8.0 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- [Node.js 20.19+ or 22.12+](https://nodejs.org/)

### Quick Start (from a fresh unzip)
1. **Start the Backend API**:
   ```bash
   cd backend/CounterQuote.Api
   dotnet run
   ```
   *Runs at `http://localhost:5080`. SQLite database auto-creates and seeds at `data/app.db`.*

2. **Start the Frontend**:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   *Opens at `http://localhost:5173`.*

3. **Run Tests**:
   ```bash
   cd backend
   dotnet test
   ```
   *Runs 47 xUnit tests covering pricing formulas, target examples 1-3, sink-type validation, per-edge profiles, geometry bounds and slab warnings, camelCase JSON persistence, and null validation.*

## What we should know to evaluate it

1. **What to try first**:
   - Go to **"New job"** and choose **Corner Kitchen (L-Shape)** or **Surround / Peninsula (U-Shape)**.
   - Modify dimensions: notice real-time C# quote recalculation and outward dimension badges that never overlap the shape, corners, or cutouts.
   - Click an edge on the drawing (or choose it in **Edge & Backsplash Options**) to set Wall/Finished, 4" Backsplash, or a per-edge profile override; click corners on the drawing to toggle Square/Radius directly.
   - Add both Sink and Cooktop: observe that cutouts are positioned cleanly inside their respective legs without overlapping.
   - Save the quote: reopen it from the Jobs list to verify that all shapes, dimensions, cutouts, edges, and corners reopen unchanged.
2. **Key details**:
   - **Slab Seam Warning**: Enter runs > 120" or depths > 55" to see the slab warning banner.
   - **Saved vs Current Notice**: Shown only when there are no unsaved changes and the saved price differs from the current rates.
   - **No Faucet Charge Without Sink**: Selecting **"None"** for Sink Cutout incurs $0 faucet charge.
   - **Validation**: Entering invalid dimensions or null edges/corners returns HTTP 400 with a clear error message.

## Screenshots

- `screenshots/l-desktop.png`: L-Shape counter with sink on main leg, cooktop on return leg, backsplash, and radius corners on desktop.
- `screenshots/u-desktop.png`: U-Shape counter with sink on back leg, cooktop on left leg, outward labels in opening, and top Total/Save quote card.
- `screenshots/u-mobile.png`: U-Shape counter at 390px mobile viewport with non-overlapping staggered inner labels and hidden sink text.

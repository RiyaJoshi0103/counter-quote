# Answers

- **Name:**
- **Email** (the one you applied with):
- **Phone** (optional):

A few sentences each is plenty.

## 1. What did you need to research, and how did you do it?

I researched residential countertop fabrication conventions and standard kitchen clearances:
- Standard 24" base cabinets require 25.5" depth countertops (accounting for a 1.5" front overhang).
- Continuous runs exceeding 120" length or 55" depth exceed standard slab handling thresholds and typically require a seam.
- Reviewed the Natural Stone Institute ([naturalstoneinstitute.org](https://www.naturalstoneinstitute.org)) and International Surface Fabricators Association ([isfanow.org](https://www.isfanow.org)) for industry terminology regarding finished vs wall edges, backsplashes, and cutout handling.

## 2. How did you decide what to charge for, and how?

Pricing strictly follows the provided domain specifications and configurable sample rates:
- **Material ($/sq ft)**: Sum of polygon square inches divided by 144, rounded UP to the nearest whole square foot.
- **Edge Profiling ($/ln ft)**: Applied only to `Finished` edges based on unrounded linear feet × rate. Wall edges incur $0 edge profiling.
- **Backsplash ($/ln ft)**: 4" backsplash ($18/ln ft) applicable to `Wall` edges.
- **Outside Corners ($/each)**: Outside corners can be Square ($0) or Radius ($25 each). Inside corners are joints/seams and remain Square.
- **Cutouts**: Undermount sink ($175), Drop-in sink ($90), Cooktop ($125). Faucet holes include 1 with the sink; additional holes cost $15 each. If no sink is selected, faucet charges are $0.
- **Sample Minimum**: A $650 sample minimum floor is applied to the subtotal if the calculated sum is below that amount.
- **Untrusted Client**: The server recalculates all totals in C# (`QuoteCalculator.cs`) and never trusts client-submitted totals.

## 3. How did you use AI? Where did it help, and how did you lead it?

- **Where AI helped**: Scaffolding coordinate math for 2D polygon vertices across Rectangle, L-Shape, and U-Shape contours, generating xUnit test suites, and setting up React Query caching.
- **How I led it**: Directed architectural fixes with strict constraints: unifying camelCase JSON with string enums globally, enforcing outward SVG normal vectors (`(dy / len, -dx / len)`) so dimension badges sit outside the counter, ensuring cutouts sit cleanly inside counter legs without overlap, using functional React state updates to preserve rapid user clicks, and keeping previous preview data while typing.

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

**What I would work on next:**
- Interactive drag-and-drop seam placement along runs exceeding slab thresholds.
- Custom cutout positioning and dimensioning.
- PDF quote generation and export.

## How to run it

### Prerequisites
- [.NET 8.0 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- [Node.js 18+](https://nodejs.org/)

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
   *Runs 28 xUnit tests covering pricing formulas, target examples 1-3, camelCase JSON persistence, and null validation.*

## What we should know to evaluate it

1. **What to try first**:
   - Go to **"+ New Quote"** and choose an **L-Shape** or **U-Shape**.
   - Modify dimensions: notice real-time C# quote recalculation and outward dimension badges that never overlap the shape, corners, or cutouts.
   - Click edges to toggle Wall/Finished and add 4" Backsplash; click corners to toggle Square/Radius.
   - Add both Sink and Cooktop: observe that cutouts are positioned cleanly inside their respective legs without overlapping.
   - Save the quote: reopen it from the Jobs list to verify that all shapes, dimensions, cutouts, edges, and corners reopen unchanged.
2. **Key details**:
   - **Slab Seam Warning**: Enter runs > 120" or depths > 55" to see the slab warning banner.
   - **Saved vs Current Notice**: Shown only when there are no unsaved changes and the saved price differs from the current rates.
   - **No Faucet Charge Without Sink**: Selecting "No sink" incurs $0 faucet charge.
   - **Validation**: Entering invalid dimensions or null edges/corners returns HTTP 400 with a clear error message.

## Screenshots

- `screenshots/l-desktop.png`: L-Shape counter with sink on main leg, cooktop on return leg, backsplash, and radius corners on desktop.
- `screenshots/u-desktop.png`: U-Shape counter with sink on back leg, cooktop on left leg, outward labels in opening, and top Total/Save quote card.
- `screenshots/u-mobile.png`: U-Shape counter at 390px mobile viewport with non-overlapping staggered inner labels and hidden sink text.

# Answers

- **Name:** [Your Name]
- **Email** (the one you applied with): [Your Email]
- **Phone** (optional): [Your Phone]

---

## 1. What did you need to research, and how did you do it?

I researched standard countertop fabrication practices, architectural standards for residential kitchens, and slab dimension constraints:
- **Standard Dimensions & Overhangs**: Standard kitchen base cabinets are 24" deep, requiring countertops of 25.5" depth (allowing a 1.5" front overhang). Standard bar top overhangs range from 12" to 18".
- **Slab Limits & Seams**: Standard quartz and granite slabs measure approximately 120" $\times$ 55" (with jumbo slabs reaching 130" $\times$ 65"). Any continuous run exceeding 120" length or 55" depth inherently requires a mechanical seam.
- **Corner Profiles & Cutouts**: Inside corners on L and U counters must be machined with a slight radius or joined as seams to prevent stress riser cracks. Outside corners can be square or radiused (typically 1" to 3" radius for safety and aesthetics).

**Key Research Links:**
- [Natural Stone Institute - Countertop Installation Standards](https://www.naturalstoneinstitute.org/default/assets/File/consumers/countertops.pdf)
- [ISFA (International Surface Fabricators Association) Standards](https://www.isfanow.org/)
- [Caesarstone Quartz Fabrication & Handling Guidelines](https://www.caesarstoneus.com/resources/fabricator-guide/)

---

## 2. How did you decide what to charge for, and how?

Pricing follows commercial countertop fabrication trade formulas with exact domain rules:
- **Material ($/sq ft)**: Calculated by summing the exact polygon square inches, dividing by 144, and rounding **UP** to the nearest whole square foot (as stone cannot be purchased in fractional feet).
- **Edge Profiling ($/ln ft)**: Applied exclusively to `Finished` edges based on unrounded linear feet $\times$ profile rate (e.g., Eased: $0, Bevel: $12/ln ft, Bullnose: $14/ln ft, Ogee: $18/ln ft). Wall edges incur $0 edge profiling.
- **Backsplash ($/ln ft)**: Optional 4" backsplash ($18/ln ft) applicable to `Wall` edges.
- **Outside Corners ($/each)**: Square corners are standard ($0); Radius corners are precision-machined at $25.00 each.
- **Cutouts**: Undermount sink cutout ($175.00), Drop-in sink cutout ($90.00), Cooktop cutout ($125.00). Extra faucet holes ($15.00 each) are charged **only when a sink is present** (no faucet charge without a sink).
- **Minimum Job Floor**: A commercial minimum threshold ($650.00) is applied after all line items are rounded to cents and summed.
- **Untrusted Client Totals**: All pricing calculations are executed strictly server-side in C# (`QuoteCalculator.cs`). The server rejects client-submitted prices and recalculates every quote upon save.

---

## 3. How did you use AI? Where did it help, and how did you lead it?

- **Scaffolding & Coordinate Math**: AI assisted in generating the 2D polygon vertex coordinate math for L-Shape and U-Shape contours, as well as drafting unit tests for the pricing matrix.
- **Strategic Direction & Guardrails**: I led the AI by enforcing strict architecture and domain constraints:
  - Mandating unified JSON serialization (camelCase with string enums across EF Core SQLite, ASP.NET controllers, and frontend).
  - Designing outward normal vector math (`(nx, ny)`) for SVG dimension labels to eliminate overlapping text.
  - Positioning sink and cooktop cutouts within dedicated legs rather than arbitrary bounding box centers.
  - Enforcing zero-flicker UI updates using `@tanstack/react-query`'s `keepPreviousData` and last-valid-preview fallbacks.
  - Adding automated regression tests reproducing and verifying fixes for JSON casing, enum strings, and preview-evaluated edge handling.

---

## 4. What would you ask an industry expert to check or improve this?

1. **Yield & Nesting Waste**: In practice, does the shop charge customers by net square footage, or do you bill by full/half slabs if remnant pieces cannot be utilized for future jobs?
2. **Vein & Pattern Matching**: For heavily veined materials (e.g., Calacatta Marble), how do you calculate surcharges for bookmatching or grain continuity across mitered seams?
3. **Overhang Reinforcement**: When a bar top or island overhang exceeds 10"-12", do you require steel support brackets/corbels in the automated quote?
4. **Bridge Widths & Cutout Clearances**: What is your minimum required bridge distance between the front edge and the sink cutout (typically 3"-4"), and minimum spacing between a sink and cooktop?

---

## 5. What did you leave out, and what would you work on next?

**Left out for take-home scope:**
- **Material Waste / Slab Nesting**: Automated 2D bin-packing of counter pieces onto standard 120" $\times$ 55" slabs.
- **Seam Charges & Mitered Aprons**: Labor charges for cutting, epoxy-joining, and dressing seams, or 2"-3" laminated/mitered drop edges.
- **Delivery, Field Templating & Installation**: Laser digital templating visits and on-site crane/installation labor.
- **Sales Tax**: Multi-jurisdiction local sales tax calculations.
- **Complex Geometries**: Non-90° angles, clipped 45° corners, and sink bumpouts.

**Next Enhancements:**
1. Visual seam placement tool allowing users to drag and place seams along long runs.
2. PDF quotation export with customer sign-off and terms.
3. Interactive cutout positioning within the SVG canvas.

---

## How to run it

### Prerequisites
- [.NET 8.0 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- [Node.js 18+](https://nodejs.org/)

### Quick Start (from fresh unzip)
1. **Run the Backend API**:
   ```bash
   cd backend/CounterQuote.Api
   dotnet run
   ```
   *The API starts at `http://localhost:5080` and auto-creates/seeds the SQLite database at `data/app.db`.*

2. **Run the Frontend**:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   *The web app opens at `http://localhost:5173`.*

3. **Run Tests**:
   ```bash
   cd backend
   dotnet test
   ```
   *Executes all 26 xUnit unit and integration tests (tests cover pricing formulas, target examples 1-3, camelCase JSON persistence, and edge validation).*

---

## What we should know to evaluate it

1. **What to try first**:
   - Click **"+ New Quote"** $\to$ choose **"L-Shape"** or **"U-Shape"**.
   - Modify dimensions (e.g., Main Length 108, Return Length 72). Notice real-time C# quote recalculation and outward dimension labels that never overlap.
   - Click any counter edge (or use the edge dropdown) to toggle **Wall** vs **Finished** and add a **4" Backsplash**.
   - Click outer corners to toggle **Square** vs **Radius** ($25 each).
   - Save the quote with the single **Save Quote** button.
   - Reload or reopen the quote from the Jobs list: the shape badge displays "L-Shape" / "U-Shape", and all dimensions, edges, corners, and cutouts reopen unchanged.
2. **Features not to miss**:
   - **Slab Seam Warning**: Enter any dimension exceeding 120" length or 55" depth (e.g. Back Length = 126"); an amber warning banner highlights that the piece exceeds standard slab size and requires a seam.
   - **Saved vs Current Rate Comparison**: If prices change, reopening a saved job displays the saved total alongside the recalculated total with the exact rates applied.
   - **No Faucet Charge Without Sink**: Selecting "No sink" automatically zeros out faucet hole charges even if faucet hole count is set.
   - **Keyboard Navigation**: Shape selection cards support keyboard focus (`Tab`) and selection (`Enter` / `Space`).
   - **Unsaved Changes Warning**: Live warning banner and browser unload guard prevent accidental data loss.

---

## Screenshots

- `screenshots/l-shape.png`: L-Shape kitchen layout with outward labels, undermount sink, backsplash, and quote breakdown.
- `screenshots/u-shape.png`: U-Shape layout with cooktop cutout inside leg, radius corners, and slab seam warning banner.

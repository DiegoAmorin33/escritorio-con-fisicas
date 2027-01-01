using System.Collections.Generic;
using System.Drawing;
using System.Linq;

namespace PhysicsDesktop
{
    /// <summary>Calculates how much some rectangles cover.</summary>
    static class ScreenCoverage
    {
        const int Columns = 32;
        const int Rows = 18;
        const int FullPercentage = 97;

        /// <summary>Looks at a grid of points instead of adding up areas. That way two windows side by side also count as covering everything.</summary>
        public static CoverageLevel Measure(Rectangle desktop, List<Rectangle> windows)
        {
            if (windows.Count == 0)
            {
                return CoverageLevel.None;
            }
            int coveredPoints = 0;
            for (int column = 0; column < Columns; column++)
            {
                for (int row = 0; row < Rows; row++)
                {
                    var point = new Point(
                        desktop.X + (2 * column + 1) * desktop.Width / (2 * Columns),
                        desktop.Y + (2 * row + 1) * desktop.Height / (2 * Rows));
                    if (windows.Any(window => window.Contains(point)))
                    {
                        coveredPoints++;
                    }
                }
            }
            bool isFull = coveredPoints >= Columns * Rows * FullPercentage / 100;
            return isFull ? CoverageLevel.Full : CoverageLevel.Partial;
        }
    }
}

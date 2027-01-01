using System;
using System.Collections.Generic;
using System.Drawing;
using Xunit;

namespace PhysicsDesktop.Tests
{
    public class DesktopTests
    {
        static readonly Rectangle Screen = new Rectangle(0, 0, 1920, 1040);

        [Fact]
        public void Two_windows_side_by_side_cover_the_whole_desktop()
        {
            var left = new Rectangle(0, 0, 960, 1040);
            var right = new Rectangle(960, 0, 960, 1040);
            Assert.Equal(CoverageLevel.None, ScreenCoverage.Measure(Screen, new List<Rectangle>()));
            Assert.Equal(CoverageLevel.Partial, ScreenCoverage.Measure(Screen, new List<Rectangle> { left }));
            Assert.Equal(CoverageLevel.Full, ScreenCoverage.Measure(Screen, new List<Rectangle> { left, right }));
        }

        [Fact]
        public void Processor_usage_is_shared_among_all_the_processors()
        {
            var usage = new UsageStatistics();
            var start = new DateTime(2026, 1, 1);
            usage.Record(CpuSeconds(0), 0, start, false, 8);
            usage.Record(CpuSeconds(8), 0, start.AddSeconds(10), false, 8);
            Assert.Equal(10, usage.Cpu, 3);
        }

        [Fact]
        public void The_average_of_a_pause_does_not_count_the_interval_in_which_it_began()
        {
            var usage = new UsageStatistics();
            var start = new DateTime(2026, 1, 1);
            usage.Record(CpuSeconds(0), 0, start, false, 1);
            usage.Record(CpuSeconds(9), 0, start.AddSeconds(10), true, 1);
            usage.Record(CpuSeconds(10), 0, start.AddSeconds(20), true, 1);
            Assert.Equal(TimeSpan.FromSeconds(10), usage.PauseLength);
            Assert.Equal(10, usage.PauseCpu, 3);
        }

        [Fact]
        public void Only_addresses_of_the_page_are_accepted()
        {
            Assert.True(PageAddress.IsOurs(PageAddress.ForBuild("abc")));
            Assert.False(PageAddress.IsOurs("https://escritorio.example.com/abc/web/index.html"));
            Assert.False(PageAddress.IsOurs("http://escritorio.example/abc/web/index.html"));
        }

        [Fact]
        public void Each_build_has_its_own_path_in_the_same_site()
        {
            Assert.Equal("https://escritorio.example/abc/web/index.html", PageAddress.ForBuild("abc"));
        }

        static Dictionary<int, long> CpuSeconds(double seconds)
        {
            return new Dictionary<int, long> { [1] = (long)(seconds * TimeSpan.TicksPerSecond) };
        }
    }
}

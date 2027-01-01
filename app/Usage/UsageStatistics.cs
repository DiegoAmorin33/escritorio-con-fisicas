using System;
using System.Collections.Generic;
using System.Linq;

namespace PhysicsDesktop
{
    /// <summary>Turns processor times into percentages. Keeps apart the average of the last pause, to show how little it uses then.</summary>
    sealed class UsageStatistics
    {
        const double TicksPerMs = 10000.0;

        Dictionary<int, long> previousTimes = new Dictionary<int, long>();
        DateTime previousMoment;
        double pausedCpuMs;
        double pausedMs;

        /// <summary>Percentage of the whole processor in the last interval.</summary>
        public double Cpu { get; private set; }

        public long MemoryBytes { get; private set; }

        public bool IsPaused { get; private set; }

        /// <summary>How long the current pause has lasted, or the last one.</summary>
        public TimeSpan PauseLength { get; private set; }

        /// <summary>Average processor percentage of that pause.</summary>
        public double PauseCpu { get; private set; }

        /// <param name="cpuTimes">Total processor time used by each process, in units of 100 ns.</param>
        public void Record(Dictionary<int, long> cpuTimes, long memoryBytes, DateTime moment, bool isPaused, int processorCount)
        {
            double elapsedMs = (moment - previousMoment).TotalMilliseconds;
            double cpuMs = cpuTimes.Sum(UsedSincePrevious) / TicksPerMs;
            if (previousTimes.Count > 0 && elapsedMs > 100)
            {
                Cpu = cpuMs / elapsedMs / processorCount * 100;
                if (isPaused && IsPaused) // Only intervals that were paused from beginning to end count
                {
                    pausedCpuMs += cpuMs;
                    pausedMs += elapsedMs;
                    PauseCpu = pausedCpuMs / pausedMs / processorCount * 100;
                    PauseLength = TimeSpan.FromMilliseconds(pausedMs);
                }
            }
            if (isPaused && !IsPaused)
            {
                pausedCpuMs = 0;
                pausedMs = 0;
                PauseLength = TimeSpan.Zero;
            }
            previousTimes = cpuTimes;
            previousMoment = moment;
            MemoryBytes = memoryBytes;
            IsPaused = isPaused;
        }

        /// <summary>A process seen for the first time counts as zero: its time was spent before we looked.</summary>
        long UsedSincePrevious(KeyValuePair<int, long> process)
        {
            return previousTimes.TryGetValue(process.Key, out long previous) ? Math.Max(0, process.Value - previous) : 0;
        }
    }
}

using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;

namespace PhysicsDesktop
{
    /// <summary>Asks Windows how much processor and memory some processes use. It takes only a few calls, so it costs almost nothing.</summary>
    static class ProcessUsage
    {
        /// <summary>Measures the processes and records the result. Those that have already ended are ignored.</summary>
        public static void Measure(IEnumerable<int> processIds, bool isPaused, UsageStatistics statistics)
        {
            var cpuTimes = new Dictionary<int, long>();
            long memoryBytes = 0;
            var now = DateTime.UtcNow;
            foreach (var id in processIds)
            {
                var process = Kernel32.OpenProcess(Kernel32.ProcessQueryLimitedInformation, false, id);
                if (process == IntPtr.Zero)
                {
                    continue;
                }
                try
                {
                    if (Kernel32.GetProcessTimes(process, out _, out _, out long kernelTime, out long userTime))
                    {
                        cpuTimes[id] = kernelTime + userTime;
                    }
                    memoryBytes += PrivateMemoryOf(process);
                }
                finally
                {
                    Kernel32.CloseHandle(process);
                }
            }
            statistics.Record(cpuTimes, memoryBytes, now, isPaused, Environment.ProcessorCount);
        }

        static long PrivateMemoryOf(IntPtr process)
        {
            var size = (uint)Marshal.SizeOf(typeof(Kernel32.ProcessMemoryCounters));
            var counters = new Kernel32.ProcessMemoryCounters { Size = size };
            return Kernel32.GetProcessMemoryInfo(process, ref counters, size) ? (long)counters.PrivateUsage : 0;
        }
    }
}

using System;
using System.Runtime.InteropServices;
using Microsoft.Win32.SafeHandles;

namespace PhysicsDesktop
{
    /// <summary>Windows functions about files and processes.</summary>
    static class Kernel32
    {
        // OpenProcess
        public const uint ProcessQueryLimitedInformation = 0x1000;

        // CreateFile
        public const uint GenericRead = 0x80000000;
        public const uint GenericWrite = 0x40000000;
        public const uint ShareNothing = 0;
        public const uint ShareRead = 1;
        public const uint CreateAlways = 2;
        public const uint OpenExisting = 3;

        /// <summary>PROCESS_MEMORY_COUNTERS_EX in the Windows documentation.</summary>
        [StructLayout(LayoutKind.Sequential)]
        public struct ProcessMemoryCounters
        {
            public uint Size;
            public uint PageFaultCount;
            public UIntPtr PeakWorkingSetSize;
            public UIntPtr WorkingSetSize;
            public UIntPtr PeakPagedPoolUsage;
            public UIntPtr PagedPoolUsage;
            public UIntPtr PeakNonPagedPoolUsage;
            public UIntPtr NonPagedPoolUsage;
            public UIntPtr PagefileUsage;
            public UIntPtr PeakPagefileUsage;
            public UIntPtr PrivateUsage;
        }

        [DllImport("kernel32.dll")]
        public static extern IntPtr OpenProcess(uint access, bool inheritHandle, int processId);

        [DllImport("kernel32.dll")]
        public static extern bool CloseHandle(IntPtr handle);

        /// <summary>All the times are in units of 100 ns.</summary>
        [DllImport("kernel32.dll")]
        public static extern bool GetProcessTimes(IntPtr process, out long created, out long exited, out long kernelTime, out long userTime);

        [DllImport("kernel32.dll", EntryPoint = "K32GetProcessMemoryInfo")]
        public static extern bool GetProcessMemoryInfo(IntPtr process, ref ProcessMemoryCounters counters, uint size);

        [DllImport("kernel32.dll", CharSet = CharSet.Unicode)]
        public static extern SafeFileHandle CreateFile(string path, uint access, uint share, IntPtr security, uint creation, uint flags, IntPtr template);
    }
}

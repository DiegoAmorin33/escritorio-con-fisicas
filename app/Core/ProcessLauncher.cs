using System.Diagnostics;

namespace PhysicsDesktop
{
    /// <summary>Starts other programs without keeping any handle to them.</summary>
    static class ProcessLauncher
    {
        public static readonly int CurrentProcessId = Process.GetCurrentProcess().Id;

        /// <summary>Runs an .exe directly.</summary>
        public static void Start(string exePath, string arguments)
        {
            using (Process.Start(new ProcessStartInfo(exePath, arguments) { UseShellExecute = false }))
            {
            }
        }

        /// <summary>Opens a file, folder or address as Windows would on a double click.</summary>
        public static void OpenWithWindows(string target, string arguments, string workingFolder)
        {
            using (Process.Start(new ProcessStartInfo(target, arguments) { UseShellExecute = true, WorkingDirectory = workingFolder ?? "" }))
            {
            }
        }
    }
}

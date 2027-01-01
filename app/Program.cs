using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Threading;
using System.Windows.Forms;

namespace PhysicsDesktop
{
    /// <summary>
    /// Entry point. The same .exe plays several roles, chosen by its arguments:
    /// with none it is the launcher; with "--forma" it is the desktop itself.
    /// </summary>
    static class Program
    {
        const int PreviousVersionTimeoutMs = 15000;

        [STAThread]
        static void Main(string[] args)
        {
            AppDomain.CurrentDomain.AssemblyResolve += LoadExtractedAssembly;
            if (args.Contains("--probar"))
            {
                DiagnosticReport.Write();
                return;
            }
            if (TryGetNumber(args, "--vigilar", out int watchedProcessId))
            {
                RestoreIconsWhenProcessEnds(watchedProcessId);
                return;
            }
            SetUpWinForms();
            try
            {
                if (TryGetNumber(args, "--forma", out int startupMode))
                {
                    StartupMode.Current = startupMode;
                    RunDesktopAlone();
                    return;
                }
                if (TryGetNumber(args, "--relevo", out int previousProcessId))
                {
                    WaitForProcess(previousProcessId, PreviousVersionTimeoutMs);
                }
                if (PrepareFilesAlone())
                {
                    Application.Run(new LauncherForm());
                }
            }
            catch (Exception ex)
            {
                ErrorReporter.Report(ex);
            }
        }

        /// <summary>Finds the WebView2 library where EmbeddedFiles extracted it, because it is not next to the .exe.</summary>
        static Assembly LoadExtractedAssembly(object sender, ResolveEventArgs e)
        {
            var path = Path.Combine(AppPaths.ProgramFolder, new AssemblyName(e.Name).Name + ".dll");
            return File.Exists(path) ? Assembly.LoadFrom(path) : null;
        }

        /// <summary>Reads arguments of the form "--name number".</summary>
        static bool TryGetNumber(string[] args, string name, out int number)
        {
            number = 0;
            return args.Length == 2 && args[0] == name && int.TryParse(args[1], out number);
        }

        /// <summary>Role "--vigilar": if the desktop crashes, Windows gets its hidden icons back anyway.</summary>
        static void RestoreIconsWhenProcessEnds(int processId)
        {
            WaitForProcess(processId, Timeout.Infinite);
            WindowsIcons.Show(true);
            UserSettings.HasHiddenWindowsIcons = false;
        }

        static void WaitForProcess(int processId, int timeoutMs)
        {
            try
            {
                using (var process = Process.GetProcessById(processId))
                {
                    process.WaitForExit(timeoutMs);
                }
            }
            catch (ArgumentException)
            {
                // It had already ended
            }
        }

        static void SetUpWinForms()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
            Application.ThreadException += (s, e) => ErrorReporter.Report(e.Exception);
            AppDomain.CurrentDomain.UnhandledException += (s, e) => ErrorReporter.Report(e.ExceptionObject as Exception);
        }

        /// <summary>Extracts the embedded files while no other copy is running. False if the user prefers the other copy.</summary>
        static bool PrepareFilesAlone()
        {
            using (var mutex = new Mutex(true, SingleInstance.MutexName, out bool isFirst))
            {
                if (!isFirst && !SingleInstance.ReplaceRunningCopy(mutex))
                {
                    return false;
                }
                Log.Write("versión " + AppInfo.Version + ", " + Environment.OSVersion.VersionString + ", desde " + Application.ExecutablePath, startNew: true);
                EmbeddedFiles.Extract();
                Log.Write("archivos listos en " + AppPaths.ProgramFolder);
                mutex.ReleaseMutex();
            }
            return true;
        }

        /// <summary>Role "--forma": holds the mutex for as long as the desktop is open.</summary>
        static void RunDesktopAlone()
        {
            using (var mutex = new Mutex(false, SingleInstance.MutexName))
            {
                try
                {
                    if (!mutex.WaitOne(5000))
                    {
                        Log.Write("el programa anterior sigue abierto");
                        Environment.ExitCode = ExitCodes.StartFailed;
                        return;
                    }
                }
                catch (AbandonedMutexException)
                {
                    // The previous copy crashed: the mutex is ours all the same
                }
                try
                {
                    RunDesktopWindow();
                }
                catch (Exception ex)
                {
                    ErrorReporter.Report(ex);
                    Environment.ExitCode = ExitCodes.StartFailed;
                }
            }
        }

        /// <summary>Kept apart (and never inlined) so that everything above works even if the WebView2 library is missing.</summary>
        [MethodImpl(MethodImplOptions.NoInlining)]
        static void RunDesktopWindow()
        {
            Application.Run(new DesktopWindow());
        }
    }
}

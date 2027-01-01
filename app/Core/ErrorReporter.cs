using System;
using System.Linq;
using System.Windows.Forms;
using static PhysicsDesktop.Translations;

namespace PhysicsDesktop
{
    /// <summary>Handles unexpected errors: always logs them, and tells the user only once.</summary>
    static class ErrorReporter
    {
        static bool alreadyShown;

        /// <summary>True once the desktop is visible and working.</summary>
        public static bool DesktopIsRunning { get; set; }

        static bool IsDesktopStarting
        {
            get { return Environment.GetCommandLineArgs().Contains("--forma") && !DesktopIsRunning; }
        }

        public static void Report(Exception ex)
        {
            Log.Write("fallo: " + ex);
            if (alreadyShown)
            {
                return;
            }
            alreadyShown = true;
            if (IsDesktopStarting)
            {
                return; // The launcher tells the user, if no startup mode works
            }
            MessageBox.Show(
                T("Algo falló en el programa.\n\n{0}\n\nEl detalle está en:\n{1}", ex?.Message, AppPaths.LogFile),
                AppInfo.Title, MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
    }
}

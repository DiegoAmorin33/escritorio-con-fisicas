using System;
using System.Diagnostics;
using System.Linq;
using System.Threading;
using System.Windows.Forms;
using static PhysicsDesktop.Translations;

namespace PhysicsDesktop
{
    /// <summary>Makes sure only one copy of the program is open, whatever its version.</summary>
    static class SingleInstance
    {
        public const string MutexName = "EscritorioFisico-una-sola-vez";

        /// <summary>Asks the user and closes the copy that was open. True if this one can go on, already owning the mutex.</summary>
        public static bool ReplaceRunningCopy(Mutex mutex)
        {
            var answer = MessageBox.Show(
                T("Ya está abierto, quizá en otra versión.\n\n¿Quieres cerrarlo y abrir la versión {0}?", AppInfo.Version),
                AppInfo.Title, MessageBoxButtons.YesNo, MessageBoxIcon.Question,
                MessageBoxDefaultButton.Button1, MessageBoxOptions.DefaultDesktopOnly);
            if (answer != DialogResult.Yes)
            {
                return false;
            }
            if (CloseRunningCopy(mutex))
            {
                return true;
            }
            MessageBox.Show(T("No se pudo cerrar el que estaba abierto. Ciérralo desde su icono junto al reloj y vuelve a probar."), AppInfo.Title);
            return false;
        }

        /// <summary>First politely, then by force. Nothing is lost: the page saves itself every two seconds.</summary>
        static bool CloseRunningCopy(Mutex mutex)
        {
            var current = Process.GetCurrentProcess();
            AskToClose(current);
            return Acquire(mutex, 500) || KillOldestFirst(current, mutex);
        }

        static void AskToClose(Process current)
        {
            foreach (var process in Process.GetProcessesByName(current.ProcessName))
            {
                using (process)
                {
                    try
                    {
                        if (IsAnotherCopy(process, current) && process.MainWindowHandle != IntPtr.Zero && process.CloseMainWindow())
                        {
                            process.WaitForExit(4000);
                        }
                    }
                    catch (Exception)
                    {
                        // It has already closed
                    }
                }
            }
        }

        /// <summary>From oldest to newest, because the newest may be the watcher that gives Windows its icons back.</summary>
        static bool KillOldestFirst(Process current, Mutex mutex)
        {
            var copies = Process.GetProcessesByName(current.ProcessName)
                .Where(p => IsAnotherCopy(p, current))
                .OrderBy(StartTimeOf)
                .ToArray();
            foreach (var copy in copies)
            {
                try
                {
                    copy.Kill();
                }
                catch (Exception)
                {
                    // It has already closed
                }
                if (Acquire(mutex, 3000))
                {
                    Thread.Sleep(1500); // Lets the browser it was using finish closing
                    return true;
                }
            }
            return false;
        }

        static bool IsAnotherCopy(Process process, Process current)
        {
            return process.Id != current.Id && process.SessionId == current.SessionId;
        }

        static DateTime StartTimeOf(Process process)
        {
            try
            {
                return process.StartTime;
            }
            catch (Exception)
            {
                return DateTime.MaxValue;
            }
        }

        static bool Acquire(Mutex mutex, int timeoutMs)
        {
            try
            {
                return mutex.WaitOne(timeoutMs);
            }
            catch (AbandonedMutexException)
            {
                return true; // Its owner ended without releasing it: now it is ours
            }
        }
    }
}

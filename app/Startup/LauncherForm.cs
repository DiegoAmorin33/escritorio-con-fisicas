using System;
using System.Diagnostics;
using System.Drawing;
using System.Threading;
using System.Windows.Forms;
using static PhysicsDesktop.Translations;

namespace PhysicsDesktop
{
    /// <summary>
    /// "Opening…" window. It starts the desktop in another process and checks that it gets going.
    /// If it crashes or hangs, it tries a simpler startup mode, and remembers the one that worked.
    /// </summary>
    sealed class LauncherForm : Form
    {
        const int PatienceSeconds = 30;
        const string WebViewDownloadPage = "https://developer.microsoft.com/microsoft-edge/webview2/";

        readonly Label label = new Label
        {
            ForeColor = Color.White,
            Font = new Font("Segoe UI", 12f),
            TextAlign = ContentAlignment.MiddleCenter,
            Dock = DockStyle.Fill
        };
        readonly System.Windows.Forms.Timer checkTimer = new System.Windows.Forms.Timer { Interval = 150 };
        readonly EventWaitHandle runningSignal = StartupMode.CreateRunningSignal();
        readonly DateTime openedAt = DateTime.Now;

        Process desktop;
        DateTime launchedAt;
        DateTime retryAt;
        int mode;
        bool hasFailed;

        public LauncherForm()
        {
            FormBorderStyle = FormBorderStyle.None;
            ShowInTaskbar = false;
            TopMost = true;
            StartPosition = FormStartPosition.CenterScreen;
            AutoScaleMode = AutoScaleMode.None;
            BackColor = Color.FromArgb(32, 34, 40);
            Text = AppInfo.Title;
            Controls.Add(label);
            var longestText = OpeningText() + RetryText(4, 4);
            var textSize = TextRenderer.MeasureText(longestText, label.Font);
            ClientSize = new Size(textSize.Width + 2 * textSize.Height, 3 * textSize.Height);
            checkTimer.Tick += (s, e) => CheckDesktopSafely();
        }

        /// <summary>It does not take the focus from what the user is doing.</summary>
        protected override bool ShowWithoutActivation
        {
            get { return true; }
        }

        protected override void OnShown(EventArgs e)
        {
            base.OnShown(e);
            mode = RememberedMode();
            LaunchDesktop();
            checkTimer.Start();
        }

        static string OpeningText()
        {
            return T("Abriendo Escritorio con físicas {0}…", AppInfo.Version);
        }

        static string RetryText(int attempt, int total)
        {
            return T(" probando otra forma ({0} de {1})", attempt, total);
        }

        /// <summary>The mode that worked last time, only if it was with this same version.</summary>
        static int RememberedMode()
        {
            var parts = (UserSettings.StartupMode ?? "").Split('|');
            if (parts.Length != 2 || parts[0] != AppInfo.Version || !int.TryParse(parts[1], out int remembered))
            {
                return 0;
            }
            bool exists = remembered > 0 && remembered < StartupMode.Names.Length;
            return exists ? remembered : 0;
        }

        void LaunchDesktop()
        {
            label.Text = OpeningText() + (hasFailed ? RetryText(mode, StartupMode.Names.Length - 1) : "");
            label.Refresh();
            Log.Write("--- forma " + mode + ": " + StartupMode.Names[mode]);
            runningSignal.Reset();
            launchedAt = DateTime.UtcNow;
            retryAt = DateTime.MinValue;
            desktop = Process.Start(new ProcessStartInfo(Application.ExecutablePath, "--forma " + mode) { UseShellExecute = false });
        }

        void CheckDesktopSafely()
        {
            try
            {
                CheckDesktop();
            }
            catch (Exception ex)
            {
                checkTimer.Stop();
                Log.Write("lanzador: " + ex);
                ShowMessageAndClose(T("No pudo arrancar.\n\n{0}", ex.Message));
            }
        }

        void CheckDesktop()
        {
            if (desktop == null)
            {
                RetryWhenItIsTime();
                return;
            }
            if (runningSignal.WaitOne(0))
            {
                RememberModeAndClose();
                return;
            }
            bool isStuck = (DateTime.UtcNow - launchedAt).TotalSeconds > PatienceSeconds;
            if (!desktop.HasExited && !isStuck)
            {
                return;
            }
            if (!desktop.HasExited)
            {
                KillStuckDesktop();
            }
            else if (HandleExpectedExit(desktop.ExitCode))
            {
                return;
            }
            TryNextMode();
        }

        /// <summary>There is a pause between attempts so that the browser can finish closing.</summary>
        void RetryWhenItIsTime()
        {
            if (DateTime.UtcNow >= retryAt)
            {
                LaunchDesktop();
            }
        }

        void RememberModeAndClose()
        {
            checkTimer.Stop();
            Hide();
            UserSettings.StartupMode = AppInfo.Version + "|" + mode;
            if (hasFailed)
            {
                Log.Write("arrancó con la forma " + mode);
                WindowsEventLog.CopyCrashesToLog(openedAt);
            }
            Close();
        }

        /// <summary>True if another mode would not help: the user closed it, or WebView2 is not installed.</summary>
        bool HandleExpectedExit(int exitCode)
        {
            switch (exitCode)
            {
                case ExitCodes.ClosedByUser:
                    checkTimer.Stop();
                    Log.Write("se cerró a petición");
                    Close();
                    return true;
                case ExitCodes.WebViewMissing:
                    checkTimer.Stop();
                    ShowMessageAndClose(T("Falta el componente WebView2 de Microsoft, que normalmente ya viene con Windows 11.\n\nSe descarga gratis en:\n{0}", WebViewDownloadPage));
                    return true;
                default:
                    Log.Write("se cerró solo, código 0x" + exitCode.ToString("X8"));
                    return false;
            }
        }

        void KillStuckDesktop()
        {
            Log.Write("parado más de " + PatienceSeconds + " segundos");
            try
            {
                desktop.Kill();
                desktop.WaitForExit(3000);
            }
            catch (Exception)
            {
                // It closed just now
            }
        }

        void TryNextMode()
        {
            desktop.Dispose();
            desktop = null;
            hasFailed = true;
            mode++;
            if (mode < StartupMode.Names.Length)
            {
                retryAt = DateTime.UtcNow.AddSeconds(1.5);
                return;
            }
            checkTimer.Stop();
            Thread.Sleep(1500); // Windows takes a moment to write down the crash
            WindowsEventLog.CopyCrashesToLog(openedAt);
            UserSettings.StartupMode = null;
            ShowMessageAndClose(T("No pudo arrancar de ninguna de las formas que conoce.\n\nEl detalle está en el archivo registro.txt, en:\n{0}", AppPaths.DataFolder));
        }

        void ShowMessageAndClose(string text)
        {
            Hide();
            MessageBox.Show(text, AppInfo.Title, MessageBoxButtons.OK, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button1, MessageBoxOptions.DefaultDesktopOnly);
            Close();
        }
    }
}

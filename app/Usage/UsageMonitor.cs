using System;
using System.Linq;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

namespace PhysicsDesktop
{
    /// <summary>
    /// Measures from time to time what the program uses, browser included. It is shown when the mouse is over
    /// the icon next to the clock and, if the user wants, in an overlay that is always visible.
    /// </summary>
    sealed class UsageMonitor
    {
        const int NormalIntervalMs = 10000;
        const int OverlayIntervalMs = 2000;
        const int MeasuresPerProcessList = 6; // The list of browser processes changes little

        readonly PageLink page;
        readonly TrayIcon tray;
        readonly UsageStatistics statistics = new UsageStatistics();
        readonly Timer timer = new Timer { Interval = NormalIntervalMs };
        UsageOverlay overlay;
        int[] processIds;
        int measureCount;

        public UsageMonitor(PageLink page, TrayIcon tray)
        {
            this.page = page;
            this.tray = tray;
            timer.Tick += (s, e) => Measure();
        }

        /// <summary>Set when the browser exists. Until then nothing is measured.</summary>
        public CoreWebView2Environment BrowserEnvironment { get; set; }

        /// <summary>The page says whether its animation is stopped.</summary>
        public bool IsPagePaused { get; set; }

        public bool IsOverlayVisible
        {
            get { return overlay != null; }
        }

        /// <summary>Starts measuring a page that has just loaded.</summary>
        public void Start()
        {
            processIds = null;
            timer.Start();
            Measure();
            if (UserSettings.ShowsUsageOverlay)
            {
                ShowOverlay();
            }
        }

        public void Stop()
        {
            timer.Stop();
            overlay?.Close();
        }

        public void Measure()
        {
            if (BrowserEnvironment == null || page.IsClosing)
            {
                return;
            }
            try
            {
                if (processIds == null || measureCount++ % MeasuresPerProcessList == 0)
                {
                    processIds = FindProcessIds();
                }
                ProcessUsage.Measure(processIds, IsPagePaused, statistics);
                tray.Tooltip = UsageText.ForTooltip(statistics);
                overlay?.SetText(UsageText.ForOverlay(statistics));
            }
            catch (Exception ex)
            {
                timer.Stop();
                Log.Write("consumo: " + ex.Message);
            }
        }

        /// <summary>Shows or hides the overlay, and remembers it for next time.</summary>
        public void ToggleOverlay()
        {
            bool show = !IsOverlayVisible;
            UserSettings.ShowsUsageOverlay = show;
            if (show)
            {
                ShowOverlay();
            }
            else
            {
                CloseOverlay();
            }
        }

        int[] FindProcessIds()
        {
            return BrowserEnvironment.GetProcessInfos()
                .Select(process => (int)process.ProcessId)
                .Concat(new[] { ProcessLauncher.CurrentProcessId })
                .Distinct()
                .ToArray();
        }

        void ShowOverlay()
        {
            if (IsOverlayVisible)
            {
                return;
            }
            overlay = new UsageOverlay(UserSettings.UsageOverlayLocation);
            overlay.Moved += location => UserSettings.UsageOverlayLocation = location;
            overlay.HideRequested += () => page.RunOnWindow(HideOverlay);
            overlay.Show();
            timer.Interval = OverlayIntervalMs;
            Measure();
        }

        /// <summary>Our window has just been placed above everything, and the overlay must stay above it.</summary>
        public void KeepOverlayOnTop()
        {
            if (IsOverlayVisible)
            {
                User32.SetWindowPos(overlay.Handle, User32.TopMost, 0, 0, 0, 0, User32.NoSizeMoveOrActivate);
            }
        }

        void HideOverlay()
        {
            UserSettings.ShowsUsageOverlay = false;
            CloseOverlay();
        }

        void CloseOverlay()
        {
            overlay?.Close();
            overlay = null;
            timer.Interval = NormalIntervalMs;
        }
    }
}

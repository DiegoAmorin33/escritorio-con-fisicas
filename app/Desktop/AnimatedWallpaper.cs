using System;
using System.Diagnostics;
using System.Windows.Forms;

namespace PhysicsDesktop
{
    /// <summary>
    /// Lets the animated wallpaper of another program show through our transparent window.
    /// The real icons of Windows would show through too, so they are hidden meanwhile.
    /// </summary>
    sealed class AnimatedWallpaper
    {
        static readonly string[] WallpaperEngineProcesses = { "wallpaper64", "wallpaper32" };

        readonly Form window;
        readonly PageLink page;
        readonly Timer checkTimer = new Timer { Interval = 15000 };
        bool haveWeHiddenIcons;
        bool isWatcherRunning;

        /// <param name="coverage">With the desktop fully covered there is no need to check.</param>
        public AnimatedWallpaper(Form window, PageLink page, CoverageMonitor coverage)
        {
            this.window = window;
            this.page = page;
            IsActive = Detect();
            // Left hidden by a previous start that could not give them back
            haveWeHiddenIcons = UserSettings.HasHiddenWindowsIcons && !WindowsIcons.AreVisible;
            if (!haveWeHiddenIcons && UserSettings.HasHiddenWindowsIcons)
            {
                UserSettings.HasHiddenWindowsIcons = false;
            }
            checkTimer.Tick += (s, e) =>
            {
                if (coverage.Level != CoverageLevel.Full)
                {
                    SetActive(Detect());
                }
            };
            checkTimer.Start();
        }

        /// <summary>True if the page must leave its background transparent.</summary>
        public bool IsActive { get; private set; }

        public event Action Changed;

        /// <summary>Changes the option of the menu, and remembers it.</summary>
        public void Toggle()
        {
            UserSettings.AnimatedWallpaper = !IsActive;
            SetActive(!IsActive);
        }

        /// <summary>Hides or gives back the Windows icons, as needed at this moment.</summary>
        public void UpdateWindowsIcons()
        {
            bool hide = IsActive && page.IsReady && window.Visible && !page.IsClosing;
            if (!haveWeHiddenIcons && (!hide || !WindowsIcons.AreVisible))
            {
                return; // Nothing to give back, or already hidden, maybe because the user wants them so
            }
            if (hide && !isWatcherRunning)
            {
                StartWatcher();
            }
            UserSettings.HasHiddenWindowsIcons = hide;
            WindowsIcons.Show(!hide);
            haveWeHiddenIcons = hide;
        }

        /// <summary>Explorer has restarted, so its icons are visible again.</summary>
        public void OnExplorerRestarted()
        {
            haveWeHiddenIcons = false;
            UserSettings.HasHiddenWindowsIcons = false;
            checkTimer.Stop();
            checkTimer.Start();
        }

        /// <summary>What the user chose or, if they never did, whether Wallpaper Engine is open.</summary>
        static bool Detect()
        {
            return !StartupMode.UsesSimpleWindow && (UserSettings.AnimatedWallpaper ?? IsWallpaperEngineOpen());
        }

        static bool IsWallpaperEngineOpen()
        {
            foreach (var name in WallpaperEngineProcesses)
            {
                var processes = Process.GetProcessesByName(name);
                foreach (var process in processes)
                {
                    process.Dispose();
                }
                if (processes.Length > 0)
                {
                    return true;
                }
            }
            return false;
        }

        void SetActive(bool active)
        {
            active = active && !StartupMode.UsesSimpleWindow;
            if (active == IsActive || !page.IsReady)
            {
                return;
            }
            IsActive = active;
            UpdateWindowsIcons();
            Changed?.Invoke();
        }

        /// <summary>Another process gives the icons back if this one crashes.</summary>
        void StartWatcher()
        {
            try
            {
                ProcessLauncher.Start(Application.ExecutablePath, "--vigilar " + ProcessLauncher.CurrentProcessId);
                isWatcherRunning = true;
            }
            catch (Exception)
            {
                // Without it, closing the program or restarting Windows also gives them back
            }
        }
    }
}

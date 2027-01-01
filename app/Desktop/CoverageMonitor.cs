using System;
using System.Collections.Generic;
using System.Drawing;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Win32;

namespace PhysicsDesktop
{
    /// <summary>Tells the page when other windows cover it, so that it can pause. After a good while covered, it also gives memory back to Windows.</summary>
    sealed class CoverageMonitor
    {
        const int SecondsToSettle = 10;
        const int SecondsToSaveMemory = 30;

        /// <summary>Smaller overlaps do not count.</summary>
        const int SmallestWidth = 80;
        const int SmallestHeight = 60;

        const int IgnoredStyles = User32.ExStyleTransparent | User32.ExStyleToolWindow | User32.ExStyleNoActivate;

        static readonly HashSet<string> WindowsOwnClasses = new HashSet<string>
        {
            "Shell_TrayWnd", "Shell_SecondaryTrayWnd", "WorkerW", "Progman", "Windows.UI.Core.CoreWindow"
        };

        readonly Form window;
        readonly PageLink page;
        bool isSessionLocked;
        bool isSavingMemory;
        DateTime lastSeen;

        public CoverageMonitor(Form window, PageLink page)
        {
            this.window = window;
            this.page = page;
        }

        public CoverageLevel Level { get; private set; }

        /// <summary>The page has loaded again and believes that nothing covers it.</summary>
        public void Reset()
        {
            Level = CoverageLevel.None;
        }

        public void OnSessionSwitch(SessionSwitchReason reason)
        {
            if (reason != SessionSwitchReason.SessionLock && reason != SessionSwitchReason.SessionUnlock)
            {
                return;
            }
            isSessionLocked = reason == SessionSwitchReason.SessionLock;
            Update();
        }

        public void Update()
        {
            if (!page.IsReady || page.IsClosing)
            {
                return;
            }
            var now = DateTime.UtcNow;
            // Just after opening it is left alone for a moment, so that everything falls into place
            bool isSettling = !isSessionLocked && (now - page.ReadySince).TotalSeconds < SecondsToSettle;
            var newLevel = isSettling ? CoverageLevel.None : Measure();
            if (newLevel != Level)
            {
                Level = newLevel;
                page.Send(new { t = "encima", n = (int)newLevel });
            }
            if (newLevel != CoverageLevel.Full)
            {
                lastSeen = now;
            }
            SaveMemory((now - lastSeen).TotalSeconds > SecondsToSaveMemory);
        }

        void SaveMemory(bool save)
        {
            if (save == isSavingMemory)
            {
                return;
            }
            isSavingMemory = save;
            try
            {
                page.Browser.MemoryUsageTargetLevel = save ? CoreWebView2MemoryUsageTargetLevel.Low : CoreWebView2MemoryUsageTargetLevel.Normal;
            }
            catch (Exception)
            {
                // An old WebView2 does not have this option
            }
        }

        CoverageLevel Measure()
        {
            if (isSessionLocked)
            {
                return CoverageLevel.Full;
            }
            if (!window.Visible || IsOurs(User32.GetForegroundWindow()))
            {
                return CoverageLevel.None;
            }
            var desktop = window.Bounds;
            var overlaps = new List<Rectangle>();
            foreach (var other in WindowOrder.WindowsAbove(window.Handle))
            {
                if (!CanCover(other) || !User32.GetWindowRect(other, out var rect))
                {
                    continue;
                }
                var overlap = Rectangle.Intersect(desktop, Rectangle.FromLTRB(rect.Left, rect.Top, rect.Right, rect.Bottom));
                if (overlap.Width >= SmallestWidth && overlap.Height >= SmallestHeight)
                {
                    overlaps.Add(overlap);
                }
            }
            return ScreenCoverage.Measure(desktop, overlaps);
        }

        static bool CanCover(IntPtr other)
        {
            return User32.IsWindowVisible(other)
                && !User32.IsIconic(other)
                && (User32.GetWindowLong(other, User32.ExStyleIndex) & IgnoredStyles) == 0 // Notices, floating panels and click-through layers
                && !IsOurs(other)
                && !IsCloaked(other)
                && !IsInvisibleLayer(other)
                && !WindowsOwnClasses.Contains(User32.ClassNameOf(other));
        }

        static bool IsOurs(IntPtr other)
        {
            User32.GetWindowThreadProcessId(other, out uint processId);
            return processId == (uint)ProcessLauncher.CurrentProcessId;
        }

        /// <summary>On another virtual desktop, or an app that Windows has suspended.</summary>
        static bool IsCloaked(IntPtr other)
        {
            return DwmApi.DwmGetWindowAttribute(other, DwmApi.CloakedAttribute, out int cloaked, sizeof(int)) == 0 && cloaked != 0;
        }

        static bool IsInvisibleLayer(IntPtr other)
        {
            return User32.GetLayeredWindowAttributes(other, out _, out byte alpha, out uint flags)
                && (flags & User32.LayeredByAlpha) != 0
                && alpha == 0;
        }
    }
}

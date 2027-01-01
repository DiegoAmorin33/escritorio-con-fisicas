using System;
using System.Drawing;
using System.Windows.Forms;

namespace PhysicsDesktop
{
    /// <summary>The icon next to the clock.</summary>
    sealed class TrayIcon
    {
        const int BalloonMs = 6000;

        readonly NotifyIcon icon = new NotifyIcon();

        public TrayIcon()
        {
            icon.DoubleClick += (s, e) => DoubleClicked?.Invoke();
            icon.BalloonTipClicked += (s, e) => BalloonClicked?.Invoke();
        }

        public event Action DoubleClicked;

        public event Action BalloonClicked;

        /// <summary>Windows accepts up to 63 characters.</summary>
        public string Tooltip
        {
            set { icon.Text = value; }
        }

        /// <summary>Shows the icon with this menu, replacing the previous one if the language has changed.</summary>
        public void Show(ContextMenuStrip menu)
        {
            icon.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            icon.Text = AppInfo.Title;
            var previousMenu = icon.ContextMenuStrip;
            icon.ContextMenuStrip = menu;
            previousMenu?.Dispose();
            icon.Visible = true;
        }

        public void ShowBalloon(string text)
        {
            icon.ShowBalloonTip(BalloonMs, AppInfo.Title, text, ToolTipIcon.Info);
        }

        public void Remove()
        {
            icon.Visible = false;
            icon.Dispose();
        }
    }
}

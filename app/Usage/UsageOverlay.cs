using System;
using System.Drawing;
using System.Linq;
using System.Windows.Forms;
using static PhysicsDesktop.Translations;

namespace PhysicsDesktop
{
    /// <summary>Small box that is always visible. It can be dragged, never takes the focus, and a right click hides it.</summary>
    sealed class UsageOverlay : Form
    {
        readonly Font textFont = new Font("Segoe UI", 9.5f);
        string text = "";
        Point grabOffset;

        /// <param name="savedLocation">Ignored if that place is no longer on any screen.</param>
        public UsageOverlay(Point? savedLocation)
        {
            FormBorderStyle = FormBorderStyle.None;
            ShowInTaskbar = false;
            TopMost = true;
            StartPosition = FormStartPosition.Manual;
            BackColor = Color.FromArgb(16, 34, 42);
            Opacity = .88;
            DoubleBuffered = true;
            AutoScaleMode = AutoScaleMode.None;
            Text = "Consumo del escritorio";
            SetText(T("Midiendo…"));
            Location = savedLocation.HasValue && IsOnScreen(savedLocation.Value) ? savedLocation.Value : DefaultLocation();
            MouseDown += StartDragging;
            MouseMove += Drag;
            MouseUp += FinishClick;
        }

        /// <summary>The user has dragged it to a new place.</summary>
        public event Action<Point> Moved;

        public event Action HideRequested;

        protected override bool ShowWithoutActivation
        {
            get { return true; }
        }

        protected override CreateParams CreateParams
        {
            get
            {
                var parameters = base.CreateParams;
                parameters.ExStyle |= User32.ExStyleNoActivate | User32.ExStyleToolWindow | User32.ExStyleTopMost;
                return parameters;
            }
        }

        public void SetText(string newText)
        {
            if (text == newText)
            {
                return;
            }
            text = newText;
            var size = TextRenderer.MeasureText(newText, textFont);
            ClientSize = new Size(size.Width + 20, size.Height + 14);
            Invalidate();
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            base.OnPaint(e);
            TextRenderer.DrawText(e.Graphics, text, textFont, new Point(10, 7), Color.White);
        }

        static bool IsOnScreen(Point location)
        {
            var corner = new Rectangle(location, new Size(40, 20));
            return Screen.AllScreens.Any(screen => screen.WorkingArea.Contains(corner));
        }

        static Point DefaultLocation()
        {
            var area = Screen.PrimaryScreen.WorkingArea;
            return new Point(area.Left + 16, area.Top + 16);
        }

        void StartDragging(object sender, MouseEventArgs e)
        {
            if (e.Button == MouseButtons.Left)
            {
                grabOffset = new Point(MousePosition.X - Left, MousePosition.Y - Top);
            }
        }

        void Drag(object sender, MouseEventArgs e)
        {
            if (e.Button == MouseButtons.Left)
            {
                Location = new Point(MousePosition.X - grabOffset.X, MousePosition.Y - grabOffset.Y);
            }
        }

        void FinishClick(object sender, MouseEventArgs e)
        {
            if (e.Button == MouseButtons.Left)
            {
                Moved?.Invoke(Location);
            }
            else if (e.Button == MouseButtons.Right)
            {
                HideRequested?.Invoke();
            }
        }
    }
}

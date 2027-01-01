using System.Drawing;
using System.Windows.Forms;

namespace PhysicsDesktop
{
    /// <summary>Our window is always behind the others, so its dialogs would be too. They hang from this invisible one, which is in front.</summary>
    static class DialogOwner
    {
        public static Form Show()
        {
            var owner = new Form
            {
                TopMost = true,
                ShowInTaskbar = false,
                FormBorderStyle = FormBorderStyle.None,
                StartPosition = FormStartPosition.CenterScreen,
                Size = new Size(1, 1),
                Opacity = 0
            };
            owner.Show();
            return owner;
        }
    }
}
